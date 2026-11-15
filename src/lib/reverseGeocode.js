// Optional area name for a GPS fix.
//
// Called only while the device is online, and the answer is cached on the device
// so the compass still names the area with no connection. The coordinates go to
// OpenStreetMap for this one lookup and are never sent to RAVEUP.
const CACHE_KEY = "raveup.compass.area";
const ENDPOINT = "https://nominatim.openstreetmap.org/reverse";

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
  } catch {
    return null;
  }
}

export async function lookupAreaName(lat, lng) {
  const key = `${lat.toFixed(2)}:${lng.toFixed(2)}`;
  const cached = readCache();
  if (cached?.key === key && cached.name) return cached.name;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("offline");
  }

  const res = await fetch(`${ENDPOINT}?format=jsonv2&zoom=14&lat=${lat}&lng=${lng}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error("lookup failed");

  const data = await res.json();
  const a = data.address || {};
  const area = a.suburb || a.neighbourhood || a.city_district || a.quarter || a.village || a.town || a.city;
  const city = a.city || a.town || a.municipality || a.county;
  const parts = [area, city && city !== area ? city : null].filter(Boolean);
  const name = parts.length ? parts.join(", ") : data.name || data.display_name?.split(",")[0] || null;
  if (!name) return null;

  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ key, name }));
  } catch {
    /* storage full or blocked: the name just won't be cached */
  }
  return name;
}