// The last position each crew member shared, kept on this device so the compass
// still has something real to point at when the signal dies — clearly labelled
// as last known rather than live.

const KEY = "raveup:last-known-positions";

export function saveLastKnown(crewId, locations) {
  if (!crewId || !Array.isArray(locations) || locations.length === 0) return;
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || "{}");
    all[crewId] = locations.map((loc) => ({
      user_id: loc.user_id || loc.created_by_id,
      user_name: loc.user_name,
      avatar: loc.avatar,
      lat: loc.lat,
      lng: loc.lng,
      updated_date: loc.updated_date,
    }));
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage blocked: the compass simply needs a connection next time */
  }
}

export function loadLastKnown(crewId) {
  if (!crewId) return [];
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || "{}");
    const list = all[crewId];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}