import { base44 } from "@/api/base44Client";

// Notification switches.
//
// Two layers on purpose:
//   • the account preferences on the user record, which follow the person between
//     devices and are what the server reads before it notifies anyone;
//   • a device mute for sounds, which is local because "quiet in this room" is
//     not something to broadcast to a user's other devices.

const SOUND_KEY = "raveup.notifications.soundOff";
const MUTE_KEY = "raveup.notifications.muted";

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, on) {
  try {
    window.localStorage.setItem(key, on ? "true" : "false");
  } catch {
    // Storage disabled: the switch just doesn't persist.
  }
}

export const CATEGORIES = [
  { key: "notify_crew_requests", label: "Crew requests", hint: "Join requests, answers, members joining or leaving" },
  { key: "notify_crew_messages", label: "Crew messages", hint: "New messages in your crew chats" },
  { key: "notify_friends", label: "Friend requests", hint: "Requests and accepted requests" },
  { key: "notify_events", label: "Event updates", hint: "Cancellations and changes to events you're interested in" },
  { key: "notify_system", label: "Announcements", hint: "Account, security and RAVEUP news" },
];

// A missing value means "on": people who never opened the settings still hear
// about their crews.
export function preferenceOf(user, key) {
  return user?.[key] !== false;
}

export function soundsOffOnDevice() {
  return read(SOUND_KEY) === "true";
}

export function setSoundsOffOnDevice(off) {
  write(SOUND_KEY, off);
}

export function allSoundsMuted() {
  return read(MUTE_KEY) === "true";
}

export function setAllSoundsMuted(muted) {
  write(MUTE_KEY, muted);
}

// Everything that has to be true for a sound to be allowed right now.
export function canPlaySounds(user) {
  if (allSoundsMuted()) return false;
  if (soundsOffOnDevice()) return false;
  return preferenceOf(user, "notify_sound");
}

export async function saveNotificationPreferences(patch) {
  return base44.auth.updateMe(patch);
}