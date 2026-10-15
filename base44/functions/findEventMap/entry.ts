import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  absoluteUrl,
  extractMapImageCandidates,
  fetchHtml,
  hostName,
  probeImage,
} from '../../shared/webScrape.ts';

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
const RECHECK_DAYS = 7;

// A venue with no published map today is only worth searching again later —
// venues and promoters do publish maps after the fact.
function isFreshMiss(event: any): boolean {
  if (event.map_status !== 'not_found' || !event.map_updated_date) return false;
  const checkedAt = Date.parse(event.map_updated_date);
  if (Number.isNaN(checkedAt)) return false;
  return Date.now() - checkedAt < RECHECK_DAYS * 24 * 60 * 60 * 1000;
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
async function findMapImage(event: any, research: any, mapKind: string) {
  const pages = httpUrls(research?.map_page_url, event.event_url, event.ticket_url).slice(0, PAGE_SCAN_LIMIT);

  // 1. A direct image URL from research, confirmed by fetching it.
  const direct = httpUrls(research?.map_image_url)[0];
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
      const probe = await probeImage(abs);
      if (!probe.valid) continue;
      if (probe.size > 0 && probe.size < MIN_MAP_BYTES) continue;
      if (!best || probe.size > best.size) best = { url: abs, page: pageUrl, size: probe.size };
    }
  }

  return best ? { image: best.url, pageUrl: best.page, kind: mapKind, size: best.size } : null;
}

async function resolveMap(base44: any, event: any, force: boolean) {
  if (!force && event.map_status === 'found' && event.floor_plan_image_url) {
    return { event_id: event.id, title: event.title, status: 'skipped', map_image_url: event.floor_plan_image_url };
  }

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
  const found = kind === 'none' ? null : await findMapImage(event, research, kind);

  const updates: any = {
    map_status: found?.image ? 'found' : 'not_found',
    map_updated_date: new Date().toISOString(),
  };

  if (found?.image) {
    const host = hostName(found.pageUrl || found.image);
    updates.floor_plan_image_url = found.image;
    updates.venue_map_url = found.pageUrl || event.venue_map_url || '';
    updates.map_source = `${kind === 'site_map' ? 'Official site map' : 'Official floor plan'}${host ? ` · ${host}` : ''}`;
  }

  await base44.asServiceRole.entities.Event.update(event.id, updates);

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
    // Two callers: an admin, or the automatic map sweep (no user token).
    let user: any = null;
    try {
      user = await base44.auth.me();
    } catch {
      user = null;
    }
    if (user && user.role !== 'admin') {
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

    let events: any[] = [];
    if (eventId) {
      const event = await base44.asServiceRole.entities.Event.get(eventId).catch(() => null);
      if (!event) return Response.json({ error: 'Event not found' }, { status: 404 });
      events = [event];
    } else {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const page = await base44.asServiceRole.entities.Event.filter(
        {
          publication_status: 'published',
          status: 'upcoming',
          map_status: { $ne: 'found' },
          date: { $gte: cutoff },
        },
        // Over-read, then skip the ones already checked recently and found to
        // have no published map, so no search credits are spent twice on them.
        { sort: 'date', limit: limit * 3 }
      );
      events = (page?.items || []).filter((event) => !isFreshMiss(event)).slice(0, limit);
    }

    const results: any[] = [];
    for (const event of events) {
      try {
        results.push(await resolveMap(base44, event, force));
      } catch (error) {
        results.push({ event_id: event.id, title: event.title, status: 'error', error: error.message });
      }
    }

    return Response.json({
      checked: events.length,
      found: results.filter((r) => r.status === 'found').length,
      notFound: results.filter((r) => r.status === 'not_found').length,
      results,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}