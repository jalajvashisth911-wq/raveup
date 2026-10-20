import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { secrets } from 'base44:runtime';
import {
  ACTIVE_REGION,
  checkTorontoLocation,
  evaluateEventEligibility,
  torontoLocalToIso,
} from '../../shared/torontoEligibility.ts';

// Imports real, verified Toronto events from the Ticketmaster Discovery API.
//
// Ticketmaster is the source of truth for these records: name, venue, address,
// coordinates, official artwork and the official ticket URL all come straight
// from the ticketing provider's own event record, which is what lets us set
// artwork_verified without a human guess.
//
// The same publication gate the public feed uses decides what goes live: a
// record is auto-published only when it passes every requirement, otherwise it
// is stored as pending_review for an admin. Records whose venue is not inside
// the City of Toronto are never stored at all.

const TM_ENDPOINT = 'https://app.ticketmaster.com/discovery/v2/events.json';
const PAGE_SIZE = 100;
const MAX_PAGES = 5;
const UPSERT_BATCH = 200;

// Ticketmaster genre/sub-genre names → the app's genre enum.
const GENRE_MAP: Record<string, string> = {
  techno: 'Techno',
  house: 'House',
  trance: 'Trance',
  'drum and bass': 'Drum & Bass',
  'drum & bass': 'Drum & Bass',
  dnb: 'Drum & Bass',
  dubstep: 'Dubstep',
  hardstyle: 'Hardstyle',
  'hard dance': 'Hardstyle',
  hardcore: 'Hardstyle',
  psytrance: 'Psytrance',
  'psy-trance': 'Psytrance',
  underground: 'Underground',
  'club/dance': 'House',
  edm: 'EDM',
  electronic: 'EDM',
  'dance/electronic': 'EDM',
};

const TICKET_STATUS_MAP: Record<string, string> = {
  onsale: 'on_sale',
  offsale: 'unavailable',
  cancelled: 'unavailable',
  canceled: 'unavailable',
  postponed: 'unavailable',
  rescheduled: 'on_sale',
  movedonline: 'unavailable',
};

function imageUrls(images: any): string[] {
  if (!Array.isArray(images)) return [];
  return images
    .map((image) => (image && typeof image.url === 'string' ? image.url : ''))
    .filter(Boolean);
}

// Every image URL carried by one event record: the event's own artwork plus the
// artwork of its attractions (the performers), which is what its page shows.
function itemImageUrls(item: any): string[] {
  const attractions = Array.isArray(item?._embedded?.attractions) ? item._embedded.attractions : [];
  const attractionUrls = attractions.flatMap((attraction: any) => imageUrls(attraction?.images));
  return [...imageUrls(item?.images), ...attractionUrls];
}

// Ticketmaster reuses a single generic placeholder asset for every event that has
// no artwork of its own, and that asset is larger than most real posters, so a
// plain "biggest 16:9" pick selects it. Those assets arrive as `generic` and are
// never used as an event's cover.
function pickImage(images: any, generic: Set<string>): string {
  if (!Array.isArray(images)) return '';
  const usable = images.filter(
    (image) => image && typeof image.url === 'string' && image.url && !generic.has(image.url)
  );
  if (!usable.length) return '';
  const wide = usable.filter((image) => image.ratio === '16_9');
  const pool = wide.length ? wide : usable;
  return pool.sort((a, b) => (Number(b.width) || 0) - (Number(a.width) || 0))[0].url;
}

// Entry notices arrive as plain text with simple HTML; the app renders plain
// text, so tags and entities are stripped before the value is stored.
function cleanText(value: any): string {
  if (typeof value !== 'string' || !value.trim()) return '';
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    // Some notices carry markdown-style links; keep the label, drop the syntax.
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, ' $1 ($2)')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function pickGenre(classifications: any): string {
  const names: string[] = [];
  for (const entry of Array.isArray(classifications) ? classifications : []) {
    for (const value of [entry?.subGenre?.name, entry?.genre?.name, entry?.segment?.name]) {
      if (value) names.push(String(value).trim().toLowerCase());
    }
  }
  for (const name of names) {
    if (GENRE_MAP[name]) return GENRE_MAP[name];
  }
  return 'Mixed';
}

// Maps one Ticketmaster event onto the app's Event schema.
function toEventRecord(item: any, nowIso: string, genericImages: Set<string>) {
  const venue = item?._embedded?.venues?.[0] || {};
  const street = [venue?.address?.line1, venue?.address?.line2].filter(Boolean).join(' ');
  const start = item?.dates?.start || {};
  const salesCode = String(item?.dates?.status?.code || 'onsale').toLowerCase();
  const priceRange = Array.isArray(item?.priceRanges) ? item.priceRanges[0] : null;
  const image =
    pickImage(item?.images, genericImages) ||
    pickImage(item?._embedded?.attractions?.[0]?.images, genericImages);
  const lat = Number(venue?.location?.latitude);
  const lng = Number(venue?.location?.longitude);
  const city = venue?.city?.name || ACTIVE_REGION.city;
  const province = venue?.state?.stateCode || ACTIVE_REGION.province;
  const postalCode = venue?.postalCode || '';
  const url = typeof item?.url === 'string' ? item.url : '';
  // Entry terms come from the provider's own notice for this event, falling back
  // to the venue's published house rules.
  const entryTerms = (cleanText(item?.pleaseNote) || cleanText(venue?.generalInfo?.generalRule)).slice(
    0,
    1200
  );

  return {
    title: String(item?.name || '').trim().slice(0, 200),
    subtitle: item?.classifications?.[0]?.subGenre?.name || '',
    date: start.dateTime || torontoLocalToIso(start.localDate, start.localTime),
    timezone: venue?.timezone || 'America/Toronto',
    venue: String(venue?.name || '').trim(),
    address: [street, city, province, postalCode].filter(Boolean).join(', '),
    city,
    municipality: city,
    province,
    country: ACTIVE_REGION.country,
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
    genre: pickGenre(item?.classifications),
    lineup: (item?._embedded?.attractions || [])
      .map((attraction: any) => attraction?.name)
      .filter(Boolean)
      .slice(0, 12),
    organizer: item?.promoter?.name || '',
    event_url: url,
    ticket_url: url,
    ticket_provider: 'Ticketmaster',
    ticket_status: TICKET_STATUS_MAP[salesCode] || 'unknown',
    price_min: priceRange && Number.isFinite(Number(priceRange.min)) ? Number(priceRange.min) : undefined,
    price_max: priceRange && Number.isFinite(Number(priceRange.max)) ? Number(priceRange.max) : undefined,
    currency: priceRange?.currency || 'CAD',
    image_url: image,
    image_source_url: url,
    image_attribution: image ? 'Artwork via Ticketmaster' : '',
    image_status: image ? 'found' : 'not_found',
    // The image comes from the ticketing provider's official record for this
    // event, so it is genuine event artwork rather than a guess.
    artwork_verified: Boolean(image),
    // The provider's entry notice is shown under Entry terms, not duplicated here.
    description: String(item?.info || item?.description || '').slice(0, 1200),
    // Only set when the source supplies it, so entry terms typed in by hand on an
    // existing event survive a refresh where the source has none.
    ...(entryTerms ? { entry_terms: entryTerms } : {}),
    status:
      salesCode === 'cancelled' || salesCode === 'canceled'
        ? 'cancelled'
        : salesCode === 'postponed'
        ? 'postponed'
        : 'upcoming',
    source_id: String(item?.id || ''),
    // The provider's own venue id: every event at one venue carries the same id,
    // which is what lets the venue map library match them reliably.
    source_venue_id: String(venue?.id || ''),
    source_name: 'Ticketmaster',
    source_verified_at: nowIso,
    last_refreshed_at: nowIso,
  };
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const apiKey = secrets.get('TICKETMASTER_API_KEY');
    if (!apiKey) {
      return Response.json({ error: 'TICKETMASTER_API_KEY is not configured' }, { status: 400 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const maxPages = Math.min(Math.max(Number(body?.pages) || 3, 1), MAX_PAGES);

    const now = new Date();
    const nowIso = now.toISOString();
    // Ticketmaster wants an ISO instant without milliseconds.
    const startDateTime = `${nowIso.split('.')[0]}Z`;

    const fetched: any[] = [];
    for (let page = 0; page < maxPages; page += 1) {
      const params = new URLSearchParams({
        apikey: apiKey,
        city: ACTIVE_REGION.city,
        stateCode: ACTIVE_REGION.province,
        countryCode: 'CA',
        classificationName: 'Electronic',
        size: String(PAGE_SIZE),
        page: String(page),
        sort: 'date,asc',
        startDateTime,
        includeTest: 'no',
      });

      const response = await fetch(`${TM_ENDPOINT}?${params.toString()}`, {
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const detail = data?.fault?.detail || {};
        const code = detail.errorcode || '';
        const error =
          response.status === 401
            ? 'Ticketmaster rejected the API key. Set the TICKETMASTER_API_KEY secret to a valid Consumer Key from developer.ticketmaster.com.'
            : code === 'rate.limit.exceeded'
            ? 'Ticketmaster rate limit reached. Try again in a minute.'
            : `Ticketmaster request failed (${response.status}${code ? ` ${code}` : ''}).`;
        return Response.json({ error, status: response.status, code }, { status: 502 });
      }

      const items = data?._embedded?.events || [];
      fetched.push(...items);
      const totalPages = Number(data?.page?.totalPages) || 0;
      if (items.length < PAGE_SIZE || (totalPages && page + 1 >= totalPages)) break;
    }

    // An image Ticketmaster serves for events with different titles is a generic
    // placeholder rather than artwork, so it is never stored as a cover.
    const titlesByImage = new Map<string, Set<string>>();
    for (const item of fetched) {
      const title = String(item?.name || '').trim().toLowerCase();
      for (const url of itemImageUrls(item)) {
        if (!titlesByImage.has(url)) titlesByImage.set(url, new Set());
        titlesByImage.get(url)!.add(title);
      }
    }
    const genericImages = new Set(
      [...titlesByImage.entries()].filter(([, titles]) => titles.size > 1).map(([url]) => url)
    );

    const skipped: { title: string; reason: string }[] = [];
    const bySourceId = new Map<string, any>();

    for (const item of fetched) {
      const record = toEventRecord(item, nowIso, genericImages);
      const title = record.title || 'Untitled event';

      if (!record.source_id || !record.title || !record.venue) {
        skipped.push({ title, reason: 'Incomplete event data from Ticketmaster' });
        continue;
      }
      if (!record.date || Number.isNaN(new Date(record.date).getTime())) {
        skipped.push({ title, reason: 'No valid event date' });
        continue;
      }

      // Geography first: an event outside the City of Toronto is never stored.
      const location = checkTorontoLocation(record);
      const coordsMissing = location.reason === 'Venue coordinates are missing';
      if (!location.ok && !coordsMissing) {
        skipped.push({ title, reason: location.reason });
        continue;
      }

      // Publish only when every real requirement passes; otherwise leave it for
      // an admin, with the reasons, in the review queue.
      record.publication_status = 'published';
      const verdict = evaluateEventEligibility(record, nowIso);
      record.publication_status = verdict.eligible ? 'published' : 'pending_review';
      bySourceId.set(record.source_id, { record, reasons: verdict.reasons });
    }

    // A manually managed RaveUp event owns its details. Importing the provider's
    // copy of the same night would put a duplicate on FIND and overwrite what an
    // admin wrote, so those imports are skipped.
    const adminManaged = await base44.asServiceRole.entities.Event.filter(
      { source_name: 'RaveUp admin' },
      { limit: 300, sort: '-date' }
    );
    const adminRecords = adminManaged.items || [];
    const clashesWithAdmin = (record: any) =>
      adminRecords.some((manual: any) => {
        const sameTitle =
          String(manual.title || '').trim().toLowerCase() === String(record.title || '').trim().toLowerCase();
        if (!sameTitle) return false;
        const a = Date.parse(String(manual.date || ''));
        const b = Date.parse(String(record.date || ''));
        return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 18 * 3600 * 1000;
      });

    const manualDuplicates: string[] = [];
    const candidates = [...bySourceId.values()].filter((entry) => {
      if (!clashesWithAdmin(entry.record)) return true;
      manualDuplicates.push(entry.record.title);
      return false;
    });
    const publishedSamples: string[] = [];
    const pendingSamples: { title: string; reasons: string[] }[] = [];
    let published = 0;
    let pendingReview = 0;

    for (const entry of candidates) {
      if (entry.record.publication_status === 'published') {
        published += 1;
        if (publishedSamples.length < 8) publishedSamples.push(entry.record.title);
      } else {
        pendingReview += 1;
        if (pendingSamples.length < 8) {
          pendingSamples.push({ title: entry.record.title, reasons: entry.reasons });
        }
      }
    }

    let created = 0;
    let updated = 0;
    for (let index = 0; index < candidates.length; index += UPSERT_BATCH) {
      const batch = candidates.slice(index, index + UPSERT_BATCH).map((entry) => entry.record);
      const result = await base44.asServiceRole.entities.Event.upsert(batch, { key: 'source_id' });
      created += result?.created || 0;
      updated += result?.updated || 0;
    }

    return Response.json({
      fetched: fetched.length,
      stored: candidates.length,
      created,
      updated,
      published,
      pendingReview,
      skippedOutsideRegion: skipped.length,
      skippedSamples: skipped.slice(0, 8),
      skippedAdminManaged: manualDuplicates.length,
      adminManagedSamples: manualDuplicates.slice(0, 8),
      publishedSamples,
      pendingSamples,
      syncedAt: nowIso,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}