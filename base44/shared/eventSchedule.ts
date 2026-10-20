// When an event is really over.
//
// One rule for the whole app: an event finishes at its verified end time, and when
// no end time is on file it finishes a fixed default duration after it starts. The
// expiry job and the Event Manager both read this, so an event cannot be shown as
// live in one place and expired in another.

export const DEFAULT_EVENT_DURATION_HOURS = 6;

export function eventEndInstant(event: any): number | null {
  const start = Date.parse(String(event?.date || ''));
  const end = Date.parse(String(event?.end_date || ''));
  const hasStart = Number.isFinite(start);
  const hasEnd = Number.isFinite(end);

  if (hasStart && hasEnd) {
    return end >= start ? end : start + DEFAULT_EVENT_DURATION_HOURS * 3600000;
  }
  if (hasStart) return start + DEFAULT_EVENT_DURATION_HOURS * 3600000;
  if (hasEnd) return end;
  return null;
}

export function eventEndIso(event: any): string | null {
  const end = eventEndInstant(event);
  return end === null ? null : new Date(end).toISOString();
}