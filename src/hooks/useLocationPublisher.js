import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { distanceMeters } from "@/lib/geo";

const PUBLISH_MS = 15000; // one position every 15 s while the app is on screen
const MOVE_METRES = 20; // …or sooner, once you have actually moved
const TICK_MS = 5000;

const GPS_DENIED = "Location permission was denied. Allow it in your browser settings to share.";
const GPS_UNAVAILABLE = "No GPS fix right now. Step away from the crowd or go near a window.";

// The device's own position, and handing it to the crew while sharing is on.
//
// The browser only supplies coordinates: the server decides whether this person
// is in the crew at all, so nothing here can put a position in someone else's
// crew. Publishing pauses when the tab is hidden, because browsers stop GPS
// updates for background pages anyway.
export default function useLocationPublisher({ crewId, sharing, onPublished }) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);
  const [lastSentAt, setLastSentAt] = useState(null);
  const lastSentRef = useRef({ at: 0, pos: null });

  const toCoords = (pos) => ({
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
  });

  // Continuous fixes only while sharing is on — the app never tracks a position
  // in the background of its own accord.
  useEffect(() => {
    if (!sharing) return undefined;
    if (!navigator.geolocation) {
      setError("This browser doesn't expose GPS to the app.");
      return undefined;
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setError(null);
        setPosition(toCoords(pos));
      },
      (err) => setError(err.code === 1 ? GPS_DENIED : GPS_UNAVAILABLE),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [sharing]);

  // A one-off fix for showing distances without turning sharing on.
  const locateOnce = useCallback(() => {
    if (!navigator.geolocation) {
      setError("This browser doesn't expose GPS to the app.");
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = toCoords(pos);
          setError(null);
          setPosition(coords);
          resolve(coords);
        },
        (err) => {
          setError(err.code === 1 ? GPS_DENIED : GPS_UNAVAILABLE);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 15000 }
      );
    });
  }, []);

  const push = useCallback(
    async (coords) => {
      if (!crewId || !coords) return;
      if (!navigator.onLine) {
        setError("No internet — your position can't be shared right now.");
        return;
      }
      try {
        await base44.functions.invoke("crewMap", {
          action: "share_location",
          crew_id: crewId,
          lat: coords.lat,
          lng: coords.lng,
        });
        lastSentRef.current = { at: Date.now(), pos: coords };
        setLastSentAt(Date.now());
        setError(null);
        onPublished?.();
      } catch {
        setError("Couldn't reach the crew just now. We'll try again in a moment.");
      }
    },
    [crewId, onPublished]
  );

  useEffect(() => {
    if (!sharing || !position) return undefined;
    const tick = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      const last = lastSentRef.current;
      const moved = last.pos ? distanceMeters(last.pos, position) : Infinity;
      if (Date.now() - last.at >= PUBLISH_MS || moved >= MOVE_METRES) push(position);
    };
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [sharing, position, push]);

  return { position, error, lastSentAt, locateOnce, clearError: () => setError(null) };
}