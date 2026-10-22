// What is in the app right now. Bump this (and add a matching entry below)
// whenever the app changes, and everyone who opens the bell sees what is new.
export const APP_VERSION = "1.1.0";

export const RELEASES = [
  {
    version: "1.1.0",
    title: "Crews got friendlier",
    notes:
      "Friend requests show who is asking with one-tap accept from anywhere in the app, crew leaders can remove members, and the bell now tracks new events too.",
  },
];

const SEEN_KEY = "raveup_seen_app_version";

export function latestRelease() {
  return RELEASES[0] || null;
}

// Per device: someone who has already read this version's note is not told again.
export function isLatestReleaseUnseen() {
  const latest = latestRelease();
  if (!latest) return false;
  try {
    return localStorage.getItem(SEEN_KEY) !== latest.version;
  } catch {
    return false;
  }
}

export function markReleaseSeen() {
  const latest = latestRelease();
  if (!latest) return;
  try {
    localStorage.setItem(SEEN_KEY, latest.version);
  } catch {
    // Storage blocked: the note simply shows again next time.
  }
}