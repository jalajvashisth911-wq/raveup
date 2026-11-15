import { useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { canPlaySounds } from "@/lib/notificationPrefs";
import { playNotificationSound, primeNotificationAudio } from "@/lib/notificationSound";

// The sound half of notifications, mounted once for the whole app.
//
// It listens for notification records that arrive for the signed-in person and
// plays one short tone for each. A record is remembered once it has been played,
// so a reconnect or a re-render can never repeat it, and a person whose sounds
// are off — on the account or on this device — hears nothing.

const SOUND_FOR_TYPE = {
  crew_message: "message",
  crew_request: "request",
  crew_request_answered: "request",
  friend_request: "request",
  friend_accepted: "request",
};

export default function NotificationAlerts() {
  const { user } = useAuth();
  const played = useRef(new Set());

  // Browsers only allow audio after a gesture; the first tap unlocks it.
  useEffect(() => {
    const unlock = () => primeNotificationAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    if (!user?.id) return undefined;

    const unsubscribe = base44.entities.Notification.subscribe((event) => {
      if (event.type !== "create") return;
      const note = event.data;
      if (!note || note.user_id !== user.id) return;
      if (played.current.has(note.id)) return;
      played.current.add(note.id);
      if (canPlaySounds(user)) {
        playNotificationSound(SOUND_FOR_TYPE[note.type] || "default");
      }
    });

    return unsubscribe;
  }, [user]);

  return null;
}