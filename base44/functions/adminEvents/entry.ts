import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { evaluateEventEligibility } from '../../shared/torontoEligibility.ts';
import { geocodeAddress, geocodeQueryFor, postalFsa } from '../../shared/geocode.ts';
import { DEFAULT_EVENT_DURATION_HOURS, eventEndInstant } from '../../shared/eventSchedule.ts';

// The RaveUp Event Manager, server side.
//
// Admins add, edit, publish and unpublish events after the app is live. Nothing
// here is trusted from the browser: every action re-checks that the caller is an
// admin, and publishing runs the same publication gate the public feed uses, so a
// new event reaches FIND without an app update. Crews, chats and memberships are
// never touched — this function only writes Event fields and flips the event's
// publication status, so an existing event keeps every crew attached to it.

const TEXT_FIELDS = [
  'title',
  'subtitle',
  'description',
  'venue',
  'address',
  'organizer',
  'organizer_contact',
  'age_restriction',
  'genre',
  'ticket_url',
  'event_url',
  'image_url',
  'floor_plan_image_url',
  'map_type',
  'timezone',
];

function str(value: any): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function postalCodeOf(value: string): string {
  const match = String(value || '').match(/[A-Za-z]\d[A-Za-z][\s-]?\d[A-Za-z]\d/);
  return match ? match[0].toUpperCase() : '';
}

function isoOrNull(value: any): string | null {
  const raw = str(value);
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// Fields the admin form owns. Anything not listed is left exactly as it is on the
// record, which is what keeps the import, map and artwork data intact.
function cleanFields(input: any): any {
  const out: any = {};
  for (const field of TEXT_FIELDS) {
    if (input?.[field] === undefined) continue;
    out[field] = str(input[field]);
  }

  if (input?.date !== undefined) out.date = isoOrNull(input.date);
  if (input?.end_date !== undefined) out.end_date = isoOrNull(input.end_date);
  if (input?.lineup !== undefined) {
    const lineup = Array.isArray(input.lineup)
      ? input.lineup.map((name: any) => str(name)).filter(Boolean)
      : str(input.lineup)
          .split(',')
          .map((name) => name.trim())
          .filter(Boolean);
    out.lineup = lineup;
  }
  return out;
}

// The poster, the venue location and the official ticket page are what the public
// feed needs; the address is geocoded here so a new event lands on the app's map.
async function resolveLocation(record: any): Promise<{ lat?: number; lng?: number; status: string; reasons: string[] }> {
  const query = geocodeQueryFor(record);
  if (!query) return { status: 'failed', reasons: ['The venue address is missing'] };

  const match = await geocodeAddress(query);
  if (!match) return { status: 'failed', reasons: ['The venue address could not be located'] };

  const storedPostal = postalCodeOf(record.address || '');
  if (storedPostal && match.postcode && postalFsa(match.postcode) !== postalFsa(storedPostal)) {
    return { status: 'failed', reasons: ['The located address does not match the postal code on file'] };
  }

  return { lat: match.lat, lng: match.lng, status: 'geocoded', reasons: [] };
}

function validationIssues(record: any): string[] {
  const issues: string[] = [];
  if (!str(record.title)) issues.push('Event title is required');
  if (!record.date) issues.push('Event date and time is required');
  if (!str(record.venue)) issues.push('Venue name is required');
  if (!str(record.address)) issues.push('Venue address is required');
  if (!str(record.genre)) issues.push('Genre is required');
  if (!str(record.ticket_url)) issues.push('Ticket link is required');
  else if (!isHttpUrl(str(record.ticket_url))) issues.push('Ticket link must be a full web address');
  if (str(record.event_url) && !isHttpUrl(str(record.event_url))) issues.push('Official event page must be a full web address');
  if (str(record.image_url) && !isHttpUrl(str(record.image_url))) issues.push('Poster image must be a full web address');
  if (str(record.floor_plan_image_url) && !isHttpUrl(str(record.floor_plan_image_url))) {
    issues.push('Event map must be a full web address');
  }
  if (record.date && record.end_date && new Date(record.end_date) < new Date(record.date)) {
    issues.push('End time is before the start time');
  }
  return issues;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    let body = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const action = str(body?.action) || 'list';

    if (action === 'list') {
      const [res, crewCounts] = await Promise.all([
        base44.asServiceRole.entities.Event.list({ sort: '-date', limit: 300 }),
        base44.asServiceRole.entities.Crew.aggregate({ groupBy: 'event_id' }),
      ]);
      const crews = Object.fromEntries(
        (crewCounts.rows || []).map((row: any) => [row.event_id, row.count])
      );
      const now = new Date().toISOString();
      return Response.json({
        events: (res.items || []).map((event: any) => ({
          event,
          crewCount: crews[event.id] || 0,
          reasons: evaluateEventEligibility(event, now).reasons,
        })),
      });
    }

    if (action === 'save') {
      const id = str(body?.id);
      const existing = id ? await base44.asServiceRole.entities.Event.get(id) : null;
      if (id && !existing) return Response.json({ error: 'Event not found' }, { status: 404 });

      const fields = cleanFields(body?.fields || {});
      const draft = { ...(existing || {}), ...fields };

      // Every event needs an end point for automatic expiry. When the admin leaves
      // the end time empty it gets the app's configured default duration, so a
      // forgotten field can never leave an event live forever.
      if (!draft.end_date && draft.date) {
        const start = new Date(draft.date).getTime();
        if (Number.isFinite(start)) {
          fields.end_date = new Date(start + DEFAULT_EVENT_DURATION_HOURS * 3600000).toISOString();
          draft.end_date = fields.end_date;
        }
      }

      const issues = validationIssues(draft);

      // The address is only geocoded again when the venue actually moved, so
      // editing a description never nudges a venue pin that is already correct.
      const moved =
        !existing ||
        str(existing.venue) !== str(draft.venue) ||
        str(existing.address) !== str(draft.address) ||
        typeof existing.lat !== 'number' ||
        typeof existing.lng !== 'number';

      const location = issues.length || !moved ? null : await resolveLocation(draft);
      if (location?.lat !== undefined) {
        fields.lat = location.lat;
        fields.lng = location.lng;
        fields.geocode_status = 'geocoded';
        fields.geocoded_at = new Date().toISOString();
      } else if (location) {
        fields.geocode_status = 'failed';
        fields.geocoded_at = new Date().toISOString();
      }

      // An admin uploading the poster and the map is the verification for their
      // own artwork, so the record carries it instead of waiting on a second pass.
      if (fields.image_url) {
        fields.image_status = 'found';
        fields.artwork_verified = true;
      }
      if (fields.floor_plan_image_url) {
        fields.map_type = fields.map_type === 'site_map' ? 'site_map' : 'floor_plan';
        fields.map_status = 'found';
        fields.map_verified = true;
        fields.map_verified_at = new Date().toISOString();
        fields.map_updated_date = new Date().toISOString();
      }
      if (!fields.timezone) delete fields.timezone;

      const base = {
        country: 'Canada',
        province: 'ON',
        city: existing?.city || 'Toronto',
        municipality: existing?.municipality || 'Toronto',
        currency: 'CAD',
        timezone: existing?.timezone || 'America/Toronto',
        // Once an admin has written an event, the record is admin-managed: the
        // provider import recognises these and leaves their details alone.
        source_name: 'RaveUp admin',
        status:
          existing?.status === 'cancelled' || existing?.status === 'postponed' || existing?.status === 'expired'
            ? existing.status
            : 'upcoming',
        ...fields,
      };
      if (!existing) base.publication_status = 'draft';

      const saved = id
        ? await base44.asServiceRole.entities.Event.update(id, { ...base, source_verified_at: new Date().toISOString() })
        : await base44.asServiceRole.entities.Event.create({ ...base, publication_status: 'draft' });

      // People who showed interest in this event hear about a change that matters:
      // a cancellation, a postponement, or a moved date or venue. The recipients
      // come from their own interest records, never from the request body.
      const cancelled = saved.status === 'cancelled' && existing?.status !== 'cancelled';
      const postponed = saved.status === 'postponed' && existing?.status !== 'postponed';
      const detailsChanged =
        !!existing &&
        saved.publication_status === 'published' &&
        (str(existing.date) !== str(saved.date) || str(existing.venue) !== str(saved.venue));

      if (cancelled || postponed || detailsChanged) {
        const interested = await base44.asServiceRole.entities.EventInterest.filter(
          { event_id: saved.id },
          { limit: 500 }
        );
        const recipients = [
          ...new Set((interested.items || []).map((row: any) => row.user_id).filter(Boolean)),
        ] as string[];
        if (recipients.length) {
          const type = cancelled ? 'event_cancelled' : postponed ? 'event_postponed' : 'event_update';
          await notifyUsers(base44, {
            recipients,
            type,
            title: cancelled
              ? `${saved.title} is cancelled`
              : postponed
              ? `${saved.title} is postponed`
              : `${saved.title} has changed`,
            body:
              detailsChanged && !cancelled && !postponed
                ? `Now ${saved.venue || 'the same venue'} · ${
                    saved.date ? new Date(saved.date).toDateString() : 'date to come'
                  }`
                : 'An event you were interested in',
            link: `/events/${saved.id}`,
            event_id: saved.id,
            actor: { id: user.id, name: user.display_name || user.full_name || 'RAVEUP' },
            dedupe_key: `event-change:${saved.id}:${type}:${str(saved.date)}`,
          });
        }
      }

      const verdict = evaluateEventEligibility(saved, new Date().toISOString());
      return Response.json({
        event: saved,
        issues: [...issues, ...(location?.reasons || [])],
        reasons: verdict.reasons,
        eligible: verdict.eligible,
      });
    }

    if (action === 'publish' || action === 'unpublish') {
      const id = str(body?.id);
      if (!id) return Response.json({ error: 'Event id is required' }, { status: 400 });
      const event = await base44.asServiceRole.entities.Event.get(id);
      if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });

      if (action === 'unpublish') {
        const saved = await base44.asServiceRole.entities.Event.update(id, { publication_status: 'draft' });
        return Response.json({ event: saved, published: false });
      }

      // Coordinates may have been missing when the event was saved; a publish
      // attempt is the last chance to place it before the gate judges it.
      let record = event;
      const issues = validationIssues(event);
      if (!issues.length && (typeof event.lat !== 'number' || typeof event.lng !== 'number')) {
        const location = await resolveLocation(event);
        if (location.lat !== undefined) {
          record = await base44.asServiceRole.entities.Event.update(id, {
            lat: location.lat,
            lng: location.lng,
            geocode_status: 'geocoded',
            geocoded_at: new Date().toISOString(),
          });
        }
      }

      // A finished event is history: it is never brought back by a stale browser
      // tab, a repeated click or a provider import.
      const finishedAt = eventEndInstant(record);
      if (record.status === 'expired' || (finishedAt !== null && finishedAt <= Date.now())) {
        const expired = record.status === 'expired'
          ? record
          : await base44.asServiceRole.entities.Event.update(id, {
              status: 'expired',
              expired_at: new Date().toISOString(),
            });
        return Response.json({
          published: false,
          reasons: ['This event has finished, so it can no longer be published (its record stays available in the Expired tab)'],
          event: expired,
        });
      }

      const verdict = evaluateEventEligibility({ ...record, publication_status: 'published' }, new Date().toISOString());
      if (!verdict.eligible) {
        return Response.json({ published: false, reasons: verdict.reasons, issues, event: record });
      }

      const saved = await base44.asServiceRole.entities.Event.update(id, {
        publication_status: 'published',
        status: 'upcoming',
        source_verified_at: new Date().toISOString(),
      });
      return Response.json({ event: saved, published: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}