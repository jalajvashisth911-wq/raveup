// What this app can honestly promise with no signal, and what it cannot.
//
// Browsers expose Web Bluetooth, but only to talk to one device the user picks
// in a chooser: no scanning for peers, no advertising, no ranging, nothing in
// the background. Peer-to-peer buddy tracking therefore cannot run in a web
// build at all, which is why navigation falls back to positions saved on the
// device instead of pretending to track nearby phones.

import { loadLastKnown } from "@/lib/lastKnown";

export function isOnline() {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

export function subscribeConnection(handler) {
  if (typeof window === "undefined") return () => {};
  const update = () => handler(isOnline());
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

// "api_only"    the browser has Bluetooth, but cannot find or range peers.
// "unsupported" no Bluetooth access at all (iOS Safari, Firefox, most desktops).
export function bluetoothAccess() {
  if (typeof navigator === "undefined" || !navigator.bluetooth) return "unsupported";
  return "api_only";
}

// How many crew positions this phone can still point at, live or remembered.
export function positionsSummary(crewId, live = []) {
  const source = Array.isArray(live) && live.length ? live : loadLastKnown(crewId);
  const times = source
    .map((loc) => (loc.updated_date ? new Date(loc.updated_date).getTime() : NaN))
    .filter((time) => Number.isFinite(time));
  return {
    count: source.length,
    newestAt: times.length ? new Date(Math.max(...times)).toISOString() : null,
  };
}