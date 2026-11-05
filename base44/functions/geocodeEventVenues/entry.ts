import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  evaluateEventEligibility,
  isInsideToronto,
  postalCodeOf,
} from '../../shared/torontoEligibility.ts';
import { geocodeAddress, geocodeQueryFor, postalFsa } from '../../shared/geocode.ts';

// Resolves the venue coordinates of events whose source did not supply any, so
// that a verified Toronto venue is never left with no map.
//
// Nothing is trusted blindly: a match is stored only when it lands inside the
// City of Toronto and — when the stored address carries a postal code — the
// geocoded postal code shares its first three characters. A match that fails
// either check is never stored, the event is marked failed and keeps its
// address for an admin to correct, which is what keeps a wrong pin off the map.
//
// Coordinates are cached on the event itself, so an address is never geocoded
// twice. Called by an admin for one event, or with no event_id by the automatic
// map sweep.

const BATCH_DEFAULT = 5;
const BATCH_MAX = 10;
const RETRY_DAYS = 30;
const THROTTLE_MS = 1100; // the geocoder allows one request per second

function isFreshFailure(event: any): boolean {
  if (event.geocode_status !== 'failed' || !event.geocoded_at) return false;
  const at = Date.parse(event.geocoded_at);
  if (Number.isNaN(at)) return false;
  return Date.now() - at < RETRY_DAYS * 24 * 60 * 60 * 1000;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function resolveCoordinates(base44: any, event: any, nowIso: string) {
  const base = { event_id: event.id, title: event.title, venue: event.venue || '' };
  const query = geocodeQueryFor(event);

  if (!query) {
    await base44.asServiceRole.entities.Event.update(event.id, {
      geocode_status: 'failed',
      geocoded_at: nowIso,
    });
    return { ...base, status: 'failed', reason: 'No venue address on file' };
  }

  const match = await geocodeAddress(query);
  const postal = postalCodeOf(event.address);
  const postalMatches = !postal || !match?.postcode || postalFsa(match.postcode) === postalFsa(postal);
  const insideRegion = match ? isInsideToronto(match.lat, match.lng) : false;

  if (!match || !insideRegion || !postalMatches) {
    const reason = !match
      ? 'The venue address could not be geocoded'
      : !insideRegion
      ? 'The geocoded location falls outside the City of Toronto'
      : 'The geocoded postal code does not match the stored address';
    await base44.asServiceRole.entities.Event.update(event.id, {
      geocode_status: 'failed',
      geocoded_at: nowIso,
    });
    return { ...base, status: 'failed', reason, query };
  }

  // With verified coordinates the event is judged by the same publication gate
  // as every other event, so nothing goes live on the strength of a geocode
  // alone.
  const verdict = evaluateEventEligibility(
    { ...event, lat: match.lat, lng: match.lng, publication_status: 'published' },
    nowIso
  );

  await base44.asServiceRole.entities.Event.update(event.id, {
    lat: match.lat,
    lng: match.lng,
    geocode_status: 'geocoded',
    geocoded_at: nowIso,
    publication_status: verdict.eligible ? 'published' : event.publication_status,
  });

  return {
    ...base,
    status: 'geocoded',
    lat: match.lat,
    lng: match.lng,
    matched: match.label,
    published: verdict.eligible,
    reasons: verdict.reasons,
  };
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    // Two legitimate callers: an admin, or the automatic map sweep, which resolves
    // to an admin identity like the other scheduled jobs. A request with no
    // identified user is refused before any geocoding or write happens — the old
    // check only rejected signed-in non-admins, leaving anonymous callers able to
    // spend geocoder quota and rewrite event coordinates.
    const authed = await base44.auth.isAuthenticated().catch(() => false);
    if (!authed) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const user: any = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') {
      return Response.json({ error: 'Admin only' }, { status: 403 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const eventId = String(body?.event_id || '').trim();
    const force = !!body?.force;
    const limit = Math.min(Math.max(Number(body?.limit) || BATCH_DEFAULT, 1), BATCH_MAX);
    const nowIso = new Date().toISOString();

    let events: any[] = [];
    if (eventId) {
      const event = await base44.asServiceRole.entities.Event.get(eventId).catch(() => null);
      if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });
      events = [event];
    } else {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const page = await base44.asServiceRole.entities.Event.filter(
        {
          status: 'upcoming',
          date: { $gte: cutoff },
          // No coordinates on file: the case geocoding exists for. A record can
          // carry either a missing field or an explicit null.
          $or: [{ lat: { $exists: false } }, { lat: null }],
        },
        // Over-read: addresses that failed recently are skipped below and would
        // otherwise sit at the front of the queue and starve every event behind
        // them.
        { sort: 'date', limit: Math.min(limit * 10, 60) }
      );
      events = (page?.items || [])
        .filter((event) => force || !isFreshFailure(event))
        .slice(0, limit);
    }

    const results: any[] = [];
    for (let index = 0; index < events.length; index += 1) {
      if (index > 0) await sleep(THROTTLE_MS);
      try {
        results.push(await resolveCoordinates(base44, events[index], nowIso));
      } catch (error) {
        results.push({
          event_id: events[index].id,
          title: events[index].title,
          status: 'error',
          error: error.message,
        });
      }
    }

    return Response.json({
      checked: events.length,
      geocoded: results.filter((result) => result.status === 'geocoded').length,
      failed: results.filter((result) => result.status === 'failed').length,
      results,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}