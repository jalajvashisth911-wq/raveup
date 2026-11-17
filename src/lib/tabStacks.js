// Each bottom tab keeps its own place in the app.
//
// When you leave a tab from a screen inside it (a crew, an event), the tab
// remembers that screen, so switching away and back puts you where you were.
// Tapping the tab you are already on resets it to its root. Only the tab's
// remembered address lives here — routing and the URL stay React Router's job.
const stacks = {};

export function rememberTabLocation(key, location) {
  if (!key || !location) return;
  stacks[key] = `${location.pathname}${location.search || ""}`;
}

export function rememberedTabLocation(key) {
  return stacks[key] || null;
}