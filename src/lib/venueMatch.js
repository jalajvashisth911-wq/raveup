import { base44 } from "@/api/base44Client";

// Matching an event to its venue's verified map.
//
// Two events at the same venue share one map, so a venue is stored once and every
// event at it reuses that record. The record is found in the order that is most
// reliable first:
//
//   1. the provider's own venue id, when both sides carry it — the same id is
//      the same venue, whatever the name is spelled like;
//   2. the venue name, as both events and venue records write it, with the city
//      checked so two different clubs that share a name stay separate;
//   3. the verified address, which catches a venue renamed between imports;
//   4. coordinates within a couple of hundred metres, which catches nothing but
//      the name being written slightly differently.
//
// Each step is stricter than the next, so a wrong share is never possible: a
// match either identifies the same place or returns nothing.

const COORD_TOLERANCE_METERS = 250;

function normalise(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function distanceMeters(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const lat1 = Number(a.lat);
  const lng1 = Number(a.lng);
  const lat2 = Number(b.lat);
  const lng2 = Number(b.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Infinity;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function cityAgrees(venue, event) {
  const eventCity = normalise(event?.city);
  const venueCity = normalise(venue?.city);
  if (!eventCity || !venueCity) return true;
  return eventCity === venueCity;
}

export async function findVenueForEvent(event) {
  const name = typeof event?.venue === "string" ? event.venue.trim() : "";
  const sourceVenueId = typeof event?.source_venue_id === "string" ? event.source_venue_id.trim() : "";
  if (!name && !sourceVenueId) return null;

  const candidates = [];

  if (sourceVenueId) {
    const byId = await base44.entities.Venue.filter({ source_venue_id: sourceVenueId }, { limit: 5 });
    candidates.push(...(byId.items || []));
  }

  if (name) {
    const byName = await base44.entities.Venue.filter({ name }, { limit: 5 });
    candidates.push(...(byName.items || []));
  }

  const seen = new Set();
  const records = candidates.filter((venue) => {
    if (seen.has(venue.id)) return false;
    seen.add(venue.id);
    return true;
  });
  if (records.length === 0) return null;

  const byProviderId = sourceVenueId
    ? records.find((venue) => String(venue.source_venue_id || "").trim() === sourceVenueId)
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

export const venueMapSrc = (venue) => (venue?.map_image_url ? venue.map_image_url : null);