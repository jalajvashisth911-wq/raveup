// The venue map library.
//
// One record per venue holds that venue's published map, and every event held
// there reuses it, so a club with twenty-six events is mapped once instead of
// twenty-six times. The same record is what an admin attaches a map to by hand.
//
// A venue is identified the same way on the server as in the app: the provider's
// own venue id first, then the venue name with its city, then the verified
// address, then coordinates within a couple of hundred metres. Each step is
// stricter than the next, so two events at one venue always resolve to the same
// record and two different clubs that share a name never do.
//
// Nothing here invents a map: a map is only ever copied from an asset the app
// already confirmed (a real image published by the venue or the organiser), and
// a record that already carries a map is never overwritten, so an admin's work
// is safe.

const COORD_TOLERANCE_METERS = 250;

function normalise(value: any): string {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function distanceMeters(a: any, b: any): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1 = Number(a?.lat);
  const lng1 = Number(a?.lng);
  const lat2 = Number(b?.lat);
  const lng2 = Number(b?.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Infinity;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function cityAgrees(venue: any, event: any): boolean {
  const eventCity = normalise(event?.city);
  const venueCity = normalise(venue?.city);
  if (!eventCity || !venueCity) return true;
  return eventCity === venueCity;
}

// The venue record an event belongs to, or null when the library has none yet.
export async function findVenueRecord(base44: any, event: any, providerVenue: any = null) {
  const name = String(event?.venue || providerVenue?.name || '').trim();
  const sourceVenueId = String(event?.source_venue_id || providerVenue?.id || '').trim();
  if (!name && !sourceVenueId) return null;

  const found: any[] = [];
  if (sourceVenueId) {
    const byId = await base44.asServiceRole.entities.Venue.filter(
      { source_venue_id: sourceVenueId },
      { limit: 5 }
    ).catch(() => null);
    found.push(...(byId?.items || []));
  }
  if (name) {
    const byName = await base44.asServiceRole.entities.Venue.filter({ name }, { limit: 5 }).catch(() => null);
    found.push(...(byName?.items || []));
  }

  const seen = new Set<string>();
  const records = found.filter((venue) => {
    if (!venue?.id || seen.has(venue.id)) return false;
    seen.add(venue.id);
    return true;
  });
  if (records.length === 0) return null;

  const byProviderId = sourceVenueId
    ? records.find((venue) => String(venue.source_venue_id || '').trim() === sourceVenueId)
    : null;
  if (byProviderId) return byProviderId;

  const byName = records.find(
    (venue) => normalise(venue.name) === normalise(name) && cityAgrees(venue, event)
  );
  if (byName) return byName;

  const address = normalise(event?.address);
  if (address) {
    const byAddress = records.find(
      (venue) => normalise(venue.address) && normalise(venue.address) === address
    );
    if (byAddress) return byAddress;
  }

  const near = records
    .filter((venue) => cityAgrees(venue, event))
    .map((venue) => ({ venue, distance: distanceMeters(venue, event) }))
    .filter((candidate) => candidate.distance <= COORD_TOLERANCE_METERS)
    .sort((a, b) => a.distance - b.distance)[0];

  return near ? near.venue : null;
}

// What a venue record should say about the venue itself, from the event it was
// reached through and the provider's own record when that was fetched.
function venueIdentity(event: any, providerVenue: any = null) {
  return {
    name: String(event?.venue || providerVenue?.name || '').trim(),
    address: event?.address || providerVenue?.address || '',
    city: event?.city || providerVenue?.city || '',
    province: event?.province || providerVenue?.province || '',
    lat: typeof event?.lat === 'number' ? event.lat : providerVenue?.lat,
    lng: typeof event?.lng === 'number' ? event.lng : providerVenue?.lng,
    source_venue_id: String(event?.source_venue_id || providerVenue?.id || '').trim(),
  };
}

// Copies a confirmed map into the venue library so every other event at that
// venue reuses it. A venue that already has a map keeps it exactly as it is —
// only its check date moves — so an admin's map is never replaced, and an
// already-verified record is never downgraded.
export async function saveVenueMap(
  base44: any,
  { event, map, providerVenue = null, existing = null }: any
) {
  const identity = venueIdentity(event, providerVenue);
  if (!identity.name || !map?.image) return existing || null;

  const now = new Date().toISOString();
  const record = existing || (await findVenueRecord(base44, event, providerVenue));
  const mapFields = {
    map_type: map.kind === 'site_map' ? 'site_map' : 'floor_plan',
    map_image_url: map.image,
    map_source_url: map.pageUrl || '',
    map_attribution: map.attribution || '',
    last_checked_at: now,
  };

  try {
    if (!record?.id) {
      return await base44.asServiceRole.entities.Venue.create({
        ...identity,
        ...mapFields,
        verification_status: 'unverified',
        floor_plan_needed: false,
        notes: 'Map published by the venue or the organiser; awaiting an admin review.',
      });
    }

    if (!record.map_image_url) {
      return await base44.asServiceRole.entities.Venue.update(record.id, {
        ...identity,
        ...mapFields,
        verification_status: record.verification_status === 'verified' ? 'verified' : 'unverified',
        floor_plan_needed: false,
      });
    }

    // This venue already has a map: it is left untouched.
    return await base44.asServiceRole.entities.Venue.update(record.id, { last_checked_at: now });
  } catch {
    return record || null;
  }
}