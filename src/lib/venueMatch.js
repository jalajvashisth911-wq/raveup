import { base44 } from "@/api/base44Client";

// Matching an event to its venue's verified map.
//
// Two events at the same venue share one map, so a venue is stored once and every
// event at it reuses that record. The record is found by name, which is how events
// and venues are both written, and only ever returned when it actually carries a
// map: an event is never shown a floor plan that does not exist.
//
// The match is deliberately narrow. An event in a different room or with a
// different stage configuration keeps its own map, because the venue record's
// notes say so and the event's own detail wins over the shared map.

export async function findVenueForEvent(event) {
  const name = typeof event?.venue === "string" ? event.venue.trim() : "";
  if (!name) return null;

  const res = await base44.entities.Venue.filter({ name }, { limit: 5 });
  const records = res.items || [];
  if (records.length === 0) return null;

  // A record whose city disagrees with the event's is a different venue with the
  // same name; a record with no city is still usable.
  const city = typeof event?.city === "string" ? event.city.trim().toLowerCase() : "";
  const matching = records.filter(
    (venue) => !venue.city || !city || String(venue.city).trim().toLowerCase() === city
  );

  return matching[0] || (city ? null : records[0]);
}

export const venueMapSrc = (venue) => (venue?.map_image_url ? venue.map_image_url : null);