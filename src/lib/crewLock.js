export const LOCK_MINUTES_BEFORE = 60;

function toDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

export function getCrewLockTime(eventDate) {
  const start = toDate(eventDate);
  return start ? new Date(start.getTime() - LOCK_MINUTES_BEFORE * 60 * 1000) : null;
}

export function isCrewLocked(eventDate, now = new Date()) {
  const lockTime = getCrewLockTime(eventDate);
  return lockTime ? now >= lockTime : false;
}

// An event is considered ended 6 hours after its start time.
// Used to gate post-event features like crew member ratings.
export function isEventEnded(eventDate, now = new Date()) {
  const start = toDate(eventDate);
  if (!start) return false;
  return now.getTime() >= start.getTime() + 6 * 60 * 60 * 1000;
}

export function isChatClosed(eventDate, now = new Date()) {
  const start = toDate(eventDate);
  if (!start) return false;
  const closesAt = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return now >= closesAt;
}