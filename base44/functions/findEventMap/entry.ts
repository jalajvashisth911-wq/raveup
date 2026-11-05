import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  absoluteUrl,
  extractMapImageCandidates,
  fetchHtml,
  hostName,
  probeImage,
} from '../../shared/webScrape.ts';
import { secrets } from 'base44:runtime';
import { lookupProviderVenue } from '../../shared/providerVenueData.ts';
import { findVenueRecord, saveVenueMap } from '../../shared/venueLibrary.ts';

// Brings each event's own official map into the app.
//
// The venue's or organiser's published map is found by web research, then
// confirmed for real: the page is fetched and every candidate image is checked
// for actual image bytes before anything is stored. Nothing is invented — an
// event with no published map is marked not_found and the app shows its
// interactive street map instead.
//
// Called two ways: by an admin for one event, or with no event_id by the
// automatic sweep, which works through upcoming events that have no map yet.

const BATCH_DEFAULT = 5;
const BATCH_MAX = 8;
const PAGE_SCAN_LIMIT = 3;
const MIN_MAP_BYTES = 8000; // smaller than this is an icon, not a map
// A capacity chart, a poster or the venue's logo sits beside the real map on the
// same page and is often the larger image, so it is never accepted as a map: what
// gets stored has to be the layout itself, published by the venue or the organiser.
const NOT_A_MAP_ASSET = /(capacity|poster|flyer|hero|banner|photo|logo|ticket|schedule)/i;
const RECHECK_DAYS = 7;
const STALE_SAMPLE = 10; // stored maps re-checked against their venue each run

// A venue with no published map today is only worth searching again later —
// venues and promoters do publish maps after the fact.
function isFreshMiss(event: any): boolean {
  if (event.map_status !== 'not_found' || !event.map_updated_date) return false;
  const checkedAt = Date.parse(event.map_updated_date);
  if (Number.isNaN(checkedAt)) return false;
  return Date.now() - checkedAt < RECHECK_DAYS * 24 * 60 * 60 * 1000;
}

// The venue, address and coordinates a stored map was verified against. When any
// of them changes — an admin correcting a venue, or the importer refreshing an
// event that has moved — the key stops matching and the map is looked up again.
function venueKey(event: any): string {
  return [event?.venue, event?.address, event?.lat, event?.lng]
    .map((value) => (value === null || value === undefined ? '' : String(value).trim().toLowerCase()))
    .join('|');
}

function httpUrls(...values: any[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const url = value.trim();
    if (url.startsWith('http') && !out.includes(url)) out.push(url);
  }
  return out;
}

// Confirms a researched image URL really is an image map, and falls back to
// scanning the pages that are allowed to carry the map.
async function findMapImage(event: any, research: any, mapKind: string, officialVenuePages: string[] = []) {
  // The venue's own official page — the one the ticketing provider publishes for
  // the venue — is scanned alongside the pages research returned, because that is
  // where a venue most often publishes its own layout.
  const pages = httpUrls(
    research?.map_page_url,
    ...officialVenuePages,
    event.event_url,
    event.ticket_url
  ).slice(0, PAGE_SCAN_LIMIT);

  // 1. A direct image URL from research, confirmed by fetching it.
  const direct = httpUrls(research?.map_image_url).filter((url) => !NOT_A_MAP_ASSET.test(url))[0];
  if (direct) {
    const probe = await probeImage(direct);
    const bigEnough = probe.size === 0 || probe.size >= MIN_MAP_BYTES;
    if (probe.valid && bigEnough) {
      return { image: direct, pageUrl: pages[0] || '', kind: mapKind };
    }
  }

  // 2. Otherwise scan the official pages for a map image.
  const fetched = await Promise.allSettled(pages.map((page) => fetchHtml(page)));
  let best: { url: string; page: string; size: number } | null = null;

  for (let index = 0; index < fetched.length; index += 1) {
    const result = fetched[index];
    if (result.status !== 'fulfilled' || !result.value) continue;
    const pageUrl = pages[index];
    for (const raw of extractMapImageCandidates(result.value)) {
      const abs = absoluteUrl(pageUrl, raw);
      if (!abs) continue;
      // The same rule as above: a capacity chart or a poster on the page is not the
      // map, however large it is.
      if (NOT_A_MAP_ASSET.test(abs)) continue;
      const probe = await probeImage(abs);
      if (!probe.valid) continue;
      if (probe.size > 0 && probe.size < MIN_MAP_BYTES) continue;
      if (!best || probe.size > best.size) best = { url: abs, page: pageUrl, size: probe.size };
    }
  }

  return best ? { image: best.url, pageUrl: best.page, kind: mapKind, size: best.size } : null;
}

async function resolveMap(base44: any, event: any, force: boolean) {
  const checkedAt = new Date().toISOString();

  // An event that already has a map keeps it as it is. Its venue may still be
  // missing from the library, so the map is copied there on the way past and every
  // other event at that venue reuses it instead of searching for one again.
  if (!force && event.map_status === 'found' && event.floor_plan_image_url) {
    await saveVenueMap(base44, {
      event,
      map: {
        image: event.floor_plan_image_url,
        pageUrl: event.venue_map_url || '',
        kind: event.map_type || 'floor_plan',
        attribution: event.map_attribution || '',
      },
    });
    return { event_id: event.id, title: event.title, status: 'skipped', map_image_url: event.floor_plan_image_url };
  }

  // The venue library is consulted next, from what the event itself already
  // carries, so a venue's map is reused by every event held there without spending
  // a search per event. One club's floor plan serves its whole calendar.
  const libraryVenue = await findVenueRecord(base44, event).catch(() => null);
  if (!force && libraryVenue?.map_image_url) {
    const kind = libraryVenue.map_type === 'site_map' ? 'site_map' : 'floor_plan';
    const shared: any = {
      map_status: 'found',
      floor_plan_image_url: libraryVenue.map_image_url,
      venue_map_url: libraryVenue.map_source_url || event.venue_map_url || '',
      map_type: kind,
      map_attribution: libraryVenue.map_attribution || '',
      map_source: `Venue ${kind === 'site_map' ? 'site map' : 'floor plan'} · shared by ${
        libraryVenue.name || event.venue
      }`,
      map_updated_date: checkedAt,
      map_checked_at: checkedAt,
      map_venue_key: venueKey(event),
    };
    if (libraryVenue.source_venue_id && !event.source_venue_id) {
      shared.source_venue_id = libraryVenue.source_venue_id;
    }
    await base44.asServiceRole.entities.Event.update(event.id, shared);
    return {
      event_id: event.id,
      title: event.title,
      status: 'reused',
      venue: libraryVenue.name || event.venue,
      kind,
      map_image_url: libraryVenue.map_image_url,
      source: shared.map_source,
    };
  }

  // What the provider itself publishes about this venue is checked first: its
  // stable venue id, its verified address and coordinates, and the venue's own
  // official page. The provider publishes no floor plans of its own, so this is
  // what identifies the venue and supplies the official page worth scanning.
  const providerVenue = await lookupProviderVenue({
    apiKey: secrets.get('TICKETMASTER_API_KEY'),
    name: event.venue,
    city: event.city,
    country: event.country,
  }).catch(() => null);

  const prompt = `You are a research assistant for a Canadian electronic music events app.
Find the official map that this venue or event has published: a club floor plan, a festival grounds map, a venue site map or an indoor layout plan.

Event: "${event.title}"
Venue: ${event.venue || 'unknown'}
Address: ${event.address || `${event.city || ''} ${event.province || ''} Canada`}
Official event page: ${event.event_url || 'unknown'}

Search the venue's official website, the organiser's official website and the event's own official page. Return a JSON object with exactly these fields:
- map_kind: "floor_plan" for an indoor layout, "site_map" for outdoor grounds, "none" when no map is published.
- map_page_url: the official page where that map is published (string, empty when none).
- map_image_url: the direct URL of the map IMAGE file when the map is published as an image you can actually see (string, empty when none).
- confidence: "high", "medium" or "low".

Hard rules:
- Use official venue or organiser sources only.
- A pin on a normal street map, a street address, a seating chart on a ticket reseller, a crowd photo or the event poster is NOT a venue map.
- Never invent a URL. If no map is published, return "none" with empty strings.`;

  const research = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt,
    add_context_from_internet: true,
    model: 'gemini_3_8_flash',
    response_json_schema: {
      type: 'object',
      properties: {
        map_kind: { type: 'string' },
        map_page_url: { type: 'string' },
        map_image_url: { type: 'string' },
        confidence: { type: 'string' },
      },
    },
  });

  const kind = String(research?.map_kind || 'none').toLowerCase();
  const found =
    kind === 'none'
      ? null
      : await findMapImage(event, research, kind, providerVenue?.url ? [providerVenue.url] : []);

  const updates: any = {
    map_status: found?.image ? 'found' : 'not_found',
    map_updated_date: checkedAt,
    map_checked_at: checkedAt,
    map_venue_key: venueKey(event),
  };

  // The provider's venue id is written onto the event so every event held at this
  // venue resolves to one record in the map library.
  if (providerVenue?.id && !event.source_venue_id) updates.source_venue_id = providerVenue.id;

  if (found?.image) {
    const host = hostName(found.pageUrl || found.image);
    updates.floor_plan_image_url = found.image;
    updates.venue_map_url = found.pageUrl || event.venue_map_url || '';
    updates.map_type = kind;
    updates.map_attribution = host ? `Map via ${host}` : '';
    updates.map_source = `${kind === 'site_map' ? 'Official site map' : 'Official floor plan'}${host ? ` · ${host}` : ''}`;
  }

  await base44.asServiceRole.entities.Event.update(event.id, updates);

  // A confirmed map is stored once for the venue, not once per event: the next
  // event held here reuses it, and an admin only has to review it a single time.
  if (found?.image) {
    await saveVenueMap(base44, {
      event: { ...event, source_venue_id: updates.source_venue_id || event.source_venue_id },
      providerVenue,
      map: {
        image: found.image,
        pageUrl: found.pageUrl || updates.venue_map_url,
        kind,
        attribution: updates.map_attribution,
      },
      existing: libraryVenue,
    });
  }

  return {
    event_id: event.id,
    title: event.title,
    status: found?.image ? 'found' : 'not_found',
    kind,
    map_image_url: found?.image || '',
    venue_map_url: updates.venue_map_url || '',
    source: updates.map_source || '',
  };
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    // Two legitimate callers: an admin, or the automatic map sweep, which resolves
    // to an admin identity like the other scheduled jobs. A request with no
    // identified user is refused before any research or write happens — the old
    // check only rejected signed-in non-admins, leaving anonymous callers able to
    // spend LLM credits and rewrite event map data.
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

    const force = !!body?.force;
    const eventId = String(body?.event_id || '').trim();
    const limit = Math.min(Math.max(Number(body?.limit) || BATCH_DEFAULT, 1), BATCH_MAX);

    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const byId = new Map<string, any>();
    const mustResolve = new Set<string>();

    if (eventId) {
      const event = await base44.asServiceRole.entities.Event.get(eventId).catch(() => null);
      if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });
      byId.set(event.id, event);
      if (force) mustResolve.add(event.id);
    } else {
      // Only events that are actually due are read: one never searched, or one whose
      // venue published nothing when it was last looked at. The rest are being left
      // alone by design for a week, and reading them here would spend the run's
      // slots on them while the events behind them were never reached at all.
      const freshMissCutoff = new Date(Date.now() - RECHECK_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const page = await base44.asServiceRole.entities.Event.filter(
        {
          publication_status: 'published',
          status: 'upcoming',
          date: { $gte: cutoff },
          $or: [
            { map_status: { $nin: ['found', 'not_found'] } },
            { map_status: 'not_found', map_updated_date: { $lt: freshMissCutoff } },
          ],
        },
        { sort: 'date', limit: Math.min(limit * 10, 60) }
      );
      for (const event of (page?.items || []).filter((item) => !isFreshMiss(item)).slice(0, limit)) {
        byId.set(event.id, event);
      }

      // A map that was already found can still go stale: an admin can correct a
      // venue, or the importer can refresh an event that has moved. Each run
      // re-checks the maps that have gone longest without a check, so a map is
      // never kept for a venue it no longer describes.
      const stale = await base44.asServiceRole.entities.Event.filter(
        {
          publication_status: 'published',
          status: 'upcoming',
          date: { $gte: cutoff },
          map_status: { $in: ['found', 'not_found'] },
        },
        { sort: 'map_checked_at', limit: STALE_SAMPLE }
      );

      const unchanged = [];
      for (const candidate of stale?.items || []) {
        const keyMatches = candidate.map_venue_key && venueKey(candidate) === candidate.map_venue_key;
        // Nothing stored and never searched under the current scheme: the queue
        // above decides when to search it.
        const neverSearched = !candidate.map_venue_key && !candidate.floor_plan_image_url;
        if (keyMatches || neverSearched) {
          unchanged.push({ id: candidate.id, map_checked_at: new Date().toISOString() });
          continue;
        }

        // The venue, address or coordinates changed, so whatever was stored no
        // longer describes this event, including a map an admin had approved.
        await base44.asServiceRole.entities.Event.update(candidate.id, {
          map_status: 'pending',
          map_verified: false,
          floor_plan_image_url: '',
          venue_map_url: '',
          map_source: '',
          map_type: '',
          map_attribution: '',
        });
        byId.set(candidate.id, { ...candidate, map_status: 'pending', floor_plan_image_url: '' });
        mustResolve.add(candidate.id);
      }
      if (unchanged.length) await base44.asServiceRole.entities.Event.bulkUpdate(unchanged);
    }

    const events = [...byId.values()];
    const results: any[] = [];
    for (const event of events) {
      try {
        results.push(await resolveMap(base44, event, force || mustResolve.has(event.id)));
      } catch (error) {
        results.push({ event_id: event.id, title: event.title, status: 'error', error: error.message });
      }
    }

    return Response.json({
      checked: events.length,
      found: results.filter((r) => r.status === 'found').length,
      reusedFromVenueLibrary: results.filter((r) => r.status === 'reused').length,
      alreadyStored: results.filter((r) => r.status === 'skipped').length,
      notFound: results.filter((r) => r.status === 'not_found').length,
      results,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}