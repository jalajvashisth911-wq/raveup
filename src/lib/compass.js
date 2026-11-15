// The eight compass points, and the small formatting helpers the full-screen
// compass reads. Plain arithmetic on the heading the device reports — nothing
// here is simulated or fetched.

export const CARDINALS = [
  { short: "N", name: "NORTH", deg: 0 },
  { short: "NE", name: "NORTHEAST", deg: 45 },
  { short: "E", name: "EAST", deg: 90 },
  { short: "SE", name: "SOUTHEAST", deg: 135 },
  { short: "S", name: "SOUTH", deg: 180 },
  { short: "SW", name: "SOUTHWEST", deg: 225 },
  { short: "W", name: "WEST", deg: 270 },
  { short: "NW", name: "NORTHWEST", deg: 315 },
];

const normalize = (degrees) => ((degrees % 360) + 360) % 360;

// Which of the eight points the phone is pointing at (22.5° either side of each).
export function directionOf(heading) {
  if (!Number.isFinite(heading)) return null;
  return CARDINALS[Math.round(normalize(heading) / 45) % 8];
}

export function formatHeading(heading) {
  if (!Number.isFinite(heading)) return "—";
  return `${Math.round(normalize(heading)) % 360}°`;
}

export function formatAccuracy(meters) {
  if (!Number.isFinite(meters)) return null;
  return `${Math.round(meters)} m`;
}

export function formatCoord(value, axis) {
  if (!Number.isFinite(value)) return "—";
  const side = axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "E" : "W";
  return `${Math.abs(value).toFixed(5)}° ${side}`;
}