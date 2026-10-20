// Presentation helpers for events. All event dates and times are shown in the
// event's timezone (America/Toronto), matching the verified local schedule.

const TZ = "America/Toronto";

export function formatToronto(date, options = {}) {
  if (!date) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, ...options }).format(new Date(date));
  } catch {
    return "";
  }
}

export function eventDateLong(date) {
  return formatToronto(date, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

export function eventDateShort(date) {
  return formatToronto(date, { month: "short", day: "numeric" });
}

export function eventTime(date) {
  return formatToronto(date, { hour: "numeric", minute: "2-digit" });
}

export function isValidExternalUrl(url) {
  if (typeof url !== "string" || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function priceLabel(event) {
  if (!event) return null;
  if (event.ticket_status === "free") return "Free entry";
  const min = typeof event.price_min === "number" ? event.price_min : null;
  const max = typeof event.price_max === "number" ? event.price_max : null;
  if (min === null && max === null) return null;
  const symbol = event.currency === "USD" ? "US$" : "$";
  if (min !== null && max !== null && max > min) return `${symbol}${min}–${symbol}${max}`;
  if (min !== null) return `From ${symbol}${min}`;
  return `Up to ${symbol}${max}`;
}

const TICKET_STATUS_LABELS = {
  unknown: "",
  not_started: "Tickets have not gone on sale yet",
  on_sale: "Tickets on sale",
  sold_out: "Sold out",
  free: "Free entry",
  registration: "Registration required",
  unavailable: "Ticket availability could not be verified",
};

export function ticketStatusLabel(event) {
  return TICKET_STATUS_LABELS[event?.ticket_status] || "";
}

// Only ever returns a destination that is actually stored on the event record.
// Never invents, guesses or falls back to a generic ticketing homepage.
export function ticketCta(event) {
  if (!event) return null;
  const url = isValidExternalUrl(event.ticket_url)
    ? event.ticket_url
    : isValidExternalUrl(event.event_url)
    ? event.event_url
    : null;
  if (!url) return null;

  switch (event.ticket_status) {
    case "sold_out":
      return { label: "Sold Out", url: null, disabled: true, note: "Tickets for this event are sold out." };
    case "not_started":
      return { label: "Ticket info", url, disabled: false, note: "Ticket sales have not started yet." };
    case "unavailable":
      return { label: "Ticket info", url, disabled: false, note: "Ticket availability has not been verified." };
    case "free":
    case "registration":
      return { label: "Register", url, disabled: false, note: "Opens the organizer's official page." };
    default:
      return { label: "Buy Tickets", url, disabled: false, note: "Opens the organizer's official ticket page." };
  }
}

// "Tonight" means the event is on today's Toronto calendar day, or it is running
// right now (which covers a night that started yesterday and runs past midnight).
export function isTonight(event) {
  if (!event?.date) return false;
  const start = new Date(event.date);
  if (Number.isNaN(start.getTime())) return false;

  const dayKey = (value) =>
    formatToronto(value, { year: "numeric", month: "2-digit", day: "2-digit" });
  const now = new Date();
  if (dayKey(start) === dayKey(now)) return true;

  const end = event.end_date ? new Date(event.end_date) : null;
  const running = start.getTime() <= now.getTime() && (!end || end.getTime() >= now.getTime());
  return running;
}

const DEFAULT_DURATION_MS = 6 * 3600 * 1000;

// When the event is really over: its verified end time, or — for a record with no
// end time on file — the app's default duration after the start.
export function eventEndDate(event) {
  const start = event?.date ? new Date(event.date) : null;
  const end = event?.end_date ? new Date(event.end_date) : null;
  const hasStart = start && !Number.isNaN(start.getTime());
  const hasEnd = end && !Number.isNaN(end.getTime());
  if (hasStart && hasEnd) return end.getTime() >= start.getTime() ? end : new Date(start.getTime() + DEFAULT_DURATION_MS);
  if (hasStart) return new Date(start.getTime() + DEFAULT_DURATION_MS);
  return hasEnd ? end : null;
}

export function isEventFinished(event) {
  const end = eventEndDate(event);
  if (!end) return false;
  return end.getTime() < Date.now();
}

// What the Event Manager shows for a record: whether the live feed is showing it,
// or whether it has run its course.
export function eventLifecycle(event) {
  if (event?.status === "expired" || isEventFinished(event)) {
    return { key: "expired", label: "Expired" };
  }
  if (event?.publication_status === "published") return { key: "active", label: "Published" };
  return { key: "draft", label: "Draft" };
}

export function eventStatusNotice(event) {
  const status = event?.status;
  if (status === "cancelled") {
    return {
      label: "Cancelled",
      message: "This event has been cancelled. Do not travel to the venue.",
      className: "bg-destructive/10 border-destructive/40 text-destructive",
    };
  }
  if (status === "postponed") {
    return {
      label: "Postponed",
      message: "A new date has not been verified yet. Check the official event page.",
      className: "bg-amber-500/10 border-amber-500/30 text-amber-200",
    };
  }
  if (status === "sold_out") {
    return {
      label: "Sold out",
      message: "Tickets for this event are no longer available.",
      className: "bg-secondary border-border text-foreground",
    };
  }
  if (isEventFinished(event)) {
    return {
      label: "This event has ended",
      message: "It is kept on RaveUp for reference only.",
      className: "bg-secondary border-border text-muted-foreground",
    };
  }
  return null;
}

export function mapsUrl(event) {
  if (!event) return null;
  if (event.address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.address)}`;
  if (typeof event.lat === "number" && typeof event.lng === "number") {
    return `https://www.google.com/maps/search/?api=1&query=${event.lat},${event.lng}`;
  }
  return null;
}

// --- Admin review helpers -------------------------------------------------
// Convert between a stored UTC timestamp and the Toronto wall-clock value shown
// in a datetime-local input, so an admin always edits Toronto time.

function torontoParts(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .formatToParts(date)
    .reduce((acc, part) => {
      acc[part.type] = part.value;
      return acc;
    }, {});
}

export function isoToTorontoInput(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = torontoParts(date);
  const hour = String(Number(parts.hour) % 24).padStart(2, "0");
  return `${parts.year}-${parts.month}-${parts.day}T${hour}:${parts.minute}`;
}

export function torontoInputToIso(value) {
  if (!value) return "";
  const [datePart, timePart] = value.split("T");
  if (!datePart || !timePart) return "";
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const parts = torontoParts(new Date(guess));
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute)
  );
  const offsetMinutes = (asUtc - guess) / 60000;
  return new Date(guess - offsetMinutes * 60000).toISOString();
}