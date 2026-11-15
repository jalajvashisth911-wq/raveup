// The last position each crew member shared, kept on this device so the compass
// still has something real to point at when the signal dies — clearly labelled
// as last known rather than live.
//
// These entries describe where real people were, so they only live for one
// night and are wiped as soon as the crew ends or someone is removed or blocked.

const KEY = "raveup:last-known-positions";
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

function readAll() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || "{}");
    return all && typeof all === "object" ? all : {};
  } catch {
    return {};
  }
}

function writeAll(all) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage blocked: the compass simply needs a connection next time */
  }
}

function fresh(list) {
  const cutoff = Date.now() - MAX_AGE_MS;
  return (Array.isArray(list) ? list : []).filter((loc) => {
    const time = loc && loc.updated_date ? new Date(loc.updated_date).getTime() : NaN;
    return Number.isFinite(time) && time >= cutoff;
  });
}

export function saveLastKnown(crewId, locations) {
  if (!crewId || !Array.isArray(locations) || locations.length === 0) return;
  const all = readAll();
  // Every write also prunes older crews, so nothing piles up across nights.
  for (const id of Object.keys(all)) {
    const kept = fresh(all[id]);
    if (kept.length) all[id] = kept;
    else delete all[id];
  }
  all[crewId] = fresh(
    locations.map((loc) => ({
      user_id: loc.user_id || loc.created_by_id,
      user_name: loc.user_name,
      avatar: loc.avatar,
      lat: loc.lat,
      lng: loc.lng,
      updated_date: loc.updated_date,
    }))
  );
  writeAll(all);
}

export function loadLastKnown(crewId) {
  if (!crewId) return [];
  return fresh(readAll()[crewId]);
}

// Leaving, ending or disbanding a crew means no cached position for it is kept.
export function clearLastKnown(crewId) {
  if (!crewId) return;
  const all = readAll();
  delete all[crewId];
  writeAll(all);
}

// Someone removed from the crew or blocked by you should not stay on the map
// through the cached copy either.
export function clearLastKnownMember(crewId, userId) {
  if (!crewId || !userId) return;
  const all = readAll();
  if (!Array.isArray(all[crewId])) return;
  all[crewId] = all[crewId].filter((loc) => loc.user_id !== userId);
  writeAll(all);
}