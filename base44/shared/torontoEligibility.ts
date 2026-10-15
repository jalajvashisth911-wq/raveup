// Toronto-only event eligibility.
//
// Single source of truth used by every server-side event query (getTorontoEvents,
// reviewEvents). An event is only eligible for the public feed when its venue is
// verified to be physically inside the City of Toronto, its date is still active,
// its artwork has been confirmed as genuine event artwork, and an official event
// or ticket page is on file.
//
// The active region is deliberately kept in one constant so the app can expand to
// other cities later without touching the feed code.

export const ACTIVE_REGION = {
  city: "Toronto",
  municipality: "Toronto",
  province: "ON",
  country: "Canada",
};

export const TORONTO_CENTER = { lat: 43.73, lng: -79.45, zoom: 11 };

// Loose bounding box used to pre-filter at the database layer. The precise test is
// the polygon below, which is applied in code.
export const TORONTO_QUERY_BOUNDS = {
  lat: { $gte: 43.55, $lte: 43.9 },
  lng: { $gte: -79.7, $lte: -79.05 },
};

// Simplified outline of the City of Toronto municipal boundary (clockwise, from
// the north-west corner). Deliberately conservative: it must exclude Mississauga,
// Brampton, Vaughan, Markham, Richmond Hill, Hamilton and Oshawa.
const TORONTO_POLYGON = [
  [43.783, -79.63],
  [43.787, -79.56],
  [43.79, -79.5],
  [43.792, -79.44],
  [43.796, -79.38],
  [43.802, -79.32],
  [43.81, -79.26],
  [43.82, -79.2],
  [43.825, -79.14],
  [43.81, -79.115],
  [43.79, -79.11],
  [43.77, -79.12],
  [43.75, -79.145],
  [43.73, -79.18],
  [43.71, -79.21],
  [43.69, -79.235],
  [43.67, -79.26],
  [43.65, -79.29],
  [43.63, -79.325],
  [43.61, -79.36],
  [43.595, -79.39],
  [43.585, -79.42],
  [43.58, -79.47],
  [43.585, -79.51],
  [43.59, -79.545],
  [43.605, -79.56],
  [43.625, -79.57],
  [43.645, -79.575],
  [43.665, -79.58],
  [43.69, -79.59],
  [43.715, -79.6],
  [43.74, -79.62],
  [43.765, -79.64],
];

// Toronto includes the former boroughs, which people still use as their address.
const TORONTO_MUNICIPALITIES = [
  "toronto",
  "city of toronto",
  "north york",
  "scarborough",
  "etobicoke",
  "york",
  "east york",
];

const INACTIVE_STATUSES = ["cancelled", "postponed", "expired", "past", "archived"];

function pointInPolygon(lat: number, lng: number, polygon: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    const intersects = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function isInsideToronto(lat: number, lng: number): boolean {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  return pointInPolygon(lat, lng, TORONTO_POLYGON);
}

export function postalCodeOf(address: string): string {
  const match = String(address || "").match(/[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d/);
  return match ? match[0].replace(/\s/g, "").toUpperCase() : "";
}

// Converts a Toronto wall-clock date and time (as Ticketmaster supplies for
// events that have no UTC timestamp) into a real ISO instant.
export function torontoLocalToIso(localDate?: string, localTime?: string): string {
  if (!localDate) return "";
  const [year, month, day] = String(localDate).split("-").map(Number);
  const [hour, minute] = String(localTime || "00:00").split(":").map(Number);
  if (!year || !month || !day) return "";
  const guess = Date.UTC(year, month - 1, day, hour || 0, minute || 0);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .formatToParts(new Date(guess))
    .reduce((acc: Record<string, string>, part) => {
      acc[part.type] = part.value;
      return acc;
    }, {});
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute)
  );
  return new Date(guess - (asUtc - guess)).toISOString();
}

export function isValidExternalUrl(url: string): boolean {
  if (typeof url !== "string" || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

// Verifies the venue itself (not the title, not the organiser) is in Toronto.
export function checkTorontoLocation(event: any): { ok: boolean; reason: string } {
  const label = String(event?.municipality || event?.city || "").trim();
  const normalised = label.toLowerCase();

  if (normalised && !TORONTO_MUNICIPALITIES.includes(normalised)) {
    return { ok: false, reason: `Venue municipality is ${label}, outside the City of Toronto` };
  }

  const postal = postalCodeOf(event?.address);
  if (postal && !postal.startsWith("M")) {
    return { ok: false, reason: `Postal code ${postal} is outside Toronto` };
  }

  if (typeof event?.lat !== "number" || typeof event?.lng !== "number") {
    return { ok: false, reason: "Venue coordinates are missing" };
  }

  if (!isInsideToronto(event.lat, event.lng)) {
    return { ok: false, reason: "Venue coordinates fall outside the City of Toronto" };
  }

  return { ok: true, reason: "" };
}

export type EventVerdict = {
  eligible: boolean;
  outsideToronto: boolean;
  reasons: string[];
};

// Full publication gate. Every condition here is mandatory before an event may
// appear in the public feed.
export function evaluateEventEligibility(event: any, nowIso?: string): EventVerdict {
  const reasons: string[] = [];
  const now = nowIso ? new Date(nowIso) : new Date();

  // --- Lifecycle -----------------------------------------------------------
  const status = event?.status || "upcoming";
  if (status === "cancelled") reasons.push("Event is cancelled");
  else if (status === "postponed") reasons.push("Event is postponed until a verified new date");
  else if (status === "expired" || status === "past") reasons.push("Event has already taken place");
  else if (status === "archived") reasons.push("Event is archived");

  if (event?.publication_status !== "published") {
    reasons.push("Not published yet");
  }

  // --- Dates ---------------------------------------------------------------
  const start = event?.date ? new Date(event.date) : null;
  if (!start || Number.isNaN(start.getTime())) {
    reasons.push("Event date is missing or invalid");
  } else {
    const rawEnd = event?.end_date ? new Date(event.end_date) : null;
    let end = rawEnd && !Number.isNaN(rawEnd.getTime()) ? rawEnd : start;
    // An event cannot have ended before it starts: flag the contradiction for
    // review rather than wrongly hiding a genuinely upcoming event.
    if (rawEnd && !Number.isNaN(rawEnd.getTime()) && rawEnd.getTime() < start.getTime()) {
      reasons.push("End date is before the start date");
      end = start;
    }
    if (end.getTime() < now.getTime()) reasons.push("Event has ended");
  }

  // --- Geography -----------------------------------------------------------
  if (event?.country && event.country !== ACTIVE_REGION.country) {
    reasons.push(`Event is in ${event.country}, not ${ACTIVE_REGION.country}`);
  }
  if (event?.province && event.province !== ACTIVE_REGION.province) {
    reasons.push(`Event is in ${event.province}, not Ontario`);
  }
  const location = checkTorontoLocation(event);
  if (!location.ok) reasons.push(location.reason);

  // --- Required display data ----------------------------------------------
  if (!event?.venue) reasons.push("Venue name is missing");
  if (!event?.genre) reasons.push("Genre is missing");

  // --- Genuine event artwork ----------------------------------------------
  if (!event?.image_url) reasons.push("No event artwork available");
  else if (event.image_status && event.image_status !== "found") reasons.push("Event artwork could not be verified");
  else if (event.artwork_verified !== true) reasons.push("Artwork not yet confirmed as genuine event artwork");

  // --- Official destination ------------------------------------------------
  const hasTicketUrl = isValidExternalUrl(event?.ticket_url);
  const hasEventUrl = isValidExternalUrl(event?.event_url);
  if (!hasTicketUrl && !hasEventUrl) reasons.push("No official event or ticket page on file");

  return {
    eligible: reasons.length === 0,
    outsideToronto: !location.ok,
    reasons,
  };
}