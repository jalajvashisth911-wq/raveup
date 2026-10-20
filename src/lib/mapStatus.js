// What kind of map an event really has, in the four states the app promises.
//
//   Map Verified          — a map approved for this event, or the venue's verified
//                           floor plan / site map.
//   Venue Map Available   — a published map exists but no admin has confirmed it yet.
//   Awaiting Organizer Map— nothing detailed yet; the street map of the verified
//                           address is what attendees see.
//   Outdoor Map Only      — the search ran and the venue publishes no detailed map,
//                           so only the outdoor street map is available.
//
// Nothing here upgrades a map on its own: "verified" is only ever true when an admin
// or the venue library says so.

const STATUSES = {
  verified: {
    key: "verified",
    label: "Map Verified",
    tone: "bg-emerald-500/15 text-emerald-300",
  },
  venue: {
    key: "venue",
    label: "Venue Map Available",
    tone: "bg-sky-500/15 text-sky-300",
  },
  awaiting: {
    key: "awaiting",
    label: "Awaiting Organizer Map",
    tone: "bg-amber-500/15 text-amber-300",
  },
  outdoor: {
    key: "outdoor",
    label: "Outdoor Map Only",
    tone: "bg-secondary text-muted-foreground",
  },
};

const kindLabel = (type) => (type === "site_map" ? "site map" : "floor plan");

export function deriveMapStatus(event, venue) {
  if (!event) return { ...STATUSES.awaiting, detail: "" };

  const venueMap = venue?.map_image_url ? venue : null;

  if (event.floor_plan_image_url && event.map_verified) {
    return {
      ...STATUSES.verified,
      detail: `Approved for this event · ${event.map_source || kindLabel(event.map_type)}`,
    };
  }

  if (venueMap && venueMap.verification_status === "verified") {
    return {
      ...STATUSES.verified,
      detail: `Verified ${kindLabel(venueMap.map_type)} for ${venueMap.name}`,
    };
  }

  if (event.floor_plan_image_url) {
    return {
      ...STATUSES.venue,
      detail: `Published ${kindLabel(event.map_type)} found · awaiting admin review`,
    };
  }

  if (venueMap) {
    return {
      ...STATUSES.venue,
      detail: `${venueMap.name} has a map on file · awaiting admin review`,
    };
  }

  if (event.map_status === "not_found") {
    return {
      ...STATUSES.outdoor,
      detail: "No published venue map found · verified street map only",
    };
  }

  return {
    ...STATUSES.awaiting,
    detail: "No detailed map yet · the venue's verified street map is shown",
  };
}

// The venue, address and coordinates a stored map was verified against — the same
// key the map sweep uses, so an approved map is not re-searched on the next pass.
export function mapVenueKey(event) {
  return [event?.venue, event?.address, event?.lat, event?.lng]
    .map((value) => (value === null || value === undefined ? "" : String(value).trim().toLowerCase()))
    .join("|");
}