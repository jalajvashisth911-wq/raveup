// Real distance and direction between two coordinates.
//
// Everything here is plain geometry on GPS fixes — nothing is simulated. The
// bearing is the geographical direction from one point to another (0° = north,
// clockwise); it is NOT the direction the phone is facing, which comes from the
// device's compass sensor in the compass view.

const EARTH_RADIUS_M = 6371000;
const toRad = (deg) => (deg * Math.PI) / 180;

function point(value) {
  const lat = Number(value?.lat ?? value?.latitude);
  const lng = Number(value?.lng ?? value?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

// Straight-line ("as the crow flies") distance in metres over the earth's surface.
export function distanceMeters(from, to) {
  const a = point(from);
  const b = point(to);
  if (!a || !b) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Geographical bearing from `from` to `to`, in degrees, 0 = north, clockwise.
export function bearingDegrees(from, to) {
  const a = point(from);
  const b = point(to);
  if (!a || !b) return null;
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function compassPoint(degrees) {
  if (!Number.isFinite(degrees)) return "";
  return POINTS[Math.round(((degrees % 360) + 360) % 360 / 45) % 8];
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return "";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

// A buddy counts as live while their position arrived in the last two minutes;
// after that the app shows it as last known instead of pretending it is current.
export const STALE_AFTER_MS = 2 * 60 * 1000;

export function ageMs(updatedIso, now = Date.now()) {
  const time = updatedIso ? new Date(updatedIso).getTime() : NaN;
  if (!Number.isFinite(time)) return null;
  return Math.max(0, now - time);
}

export function formatAge(updatedIso, now = Date.now()) {
  const ms = ageMs(updatedIso, now);
  if (ms === null) return "unknown";
  if (ms < 45000) return "just now";
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  return `${hours} h ago`;
}

export function locationStatus(location, now = Date.now()) {
  const ms = ageMs(location?.updated_date, now);
  if (ms === null) return "last_known";
  return ms <= STALE_AFTER_MS ? "live" : "last_known";
}