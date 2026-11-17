// Meetup points: plain-language places inside a venue that a crew can agree on.
//
// These are suggested wordings, not verified venue locations, so they never claim
// a stage, bar or washroom is really where the text says it is. An admin can
// replace the whole list for one event once the venue's layout is confirmed;
// until then the standard suggestions are shown.

export const MEETUP_MAX = 140;

export const MEETUP_GROUPS = [
  { key: "stage", label: "STAGE" },
  { key: "bar", label: "BAR & PATIO" },
  { key: "general", label: "GENERAL" },
];

export const DEFAULT_MEETUP_POINTS = [
  { group: "stage", label: "Left side of the stage" },
  { group: "stage", label: "Right side of the stage" },
  { group: "stage", label: "Back of the stage" },
  { group: "stage", label: "Near the sound booth" },
  { group: "stage", label: "Front of the stage" },
  { group: "bar", label: "Near the left side of the bar" },
  { group: "bar", label: "Near the right side of the bar" },
  { group: "bar", label: "At the patio" },
  { group: "bar", label: "Near the patio entrance" },
  { group: "general", label: "Near the main entrance" },
  { group: "general", label: "Near the washroom entrance" },
  { group: "general", label: "Outside the washroom stalls" },
  { group: "general", label: "Near the coat check" },
  { group: "general", label: "At the venue exit" },
];

const PREPOSITION = /^(near|at|by|beside|outside|inside|in front of|behind|next to|on the|back of)\b/i;

// Turns a chosen wording into the one sentence the crew reads. "Left side of the
// stage" becomes "I'm near the left side of the stage."; something the person
// typed themselves is kept as they wrote it.
export function meetupPhrase(input) {
  const clean = String(input || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "";

  let body;
  if (/^(i am|i'm|im)\b/i.test(clean)) {
    body = clean.replace(/^(i am|im)\b/i, "I'm");
  } else if (PREPOSITION.test(clean)) {
    body = `I'm ${clean}`;
  } else {
    body = `I'm near ${clean}`;
  }

  if (!/[.!?]$/.test(body)) body += ".";
  return body;
}

// The message body a crew sees, split back out for the meetup card.
export function readMeetup(text) {
  const lines = String(text || "").split("\n");
  if (lines.length < 2) return { header: "", body: String(text || "").trim() };
  return { header: lines[0].trim(), body: lines.slice(1).join(" ").trim() };
}

// Points to offer for this event: an admin's own list when one was saved for the
// event, otherwise the standard suggestions.
export function pointsForEvent(event) {
  const custom = Array.isArray(event?.meetup_points) ? event.meetup_points : [];
  const saved = custom
    .map((point) => ({
      group: MEETUP_GROUPS.some((g) => g.key === point?.group) ? point.group : "general",
      label: String(point?.label || "").trim(),
    }))
    .filter((point) => point.label);

  const points = saved.length ? saved : DEFAULT_MEETUP_POINTS;
  return MEETUP_GROUPS.map((group) => ({
    ...group,
    points: points.filter((point) => point.group === group.key),
  })).filter((group) => group.points.length);
}

export function hasCustomPoints(event) {
  return (
    Array.isArray(event?.meetup_points) &&
    event.meetup_points.some((point) => String(point?.label || "").trim())
  );
}