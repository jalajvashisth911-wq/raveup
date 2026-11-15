import { useCallback, useEffect, useRef, useState } from "react";

// The device's own compass.
//
// Two different things are read here:
//   • `webkitCompassHeading` (iOS) — Apple's own north reference, in degrees.
//   • `alpha` from the absolute orientation event (Android / Chrome) — the
//     rotation of the phone around the vertical axis, which has to be converted
//     into a clockwise-from-north heading and corrected for how the screen is
//     rotated in the hand.
//
// If the phone reports no usable value (a laptop, a tablet without a
// magnetometer, or a sensor that stays silent), `supported` goes false and the
// compass shows a north-up bearing instead of inventing a heading.

const NEEDS_PERMISSION =
  typeof window !== "undefined" &&
  typeof window.DeviceOrientationEvent !== "undefined" &&
  typeof window.DeviceOrientationEvent.requestPermission === "function";

const SMOOTHING = 0.25; // takes the jitter out of a hand-held sensor

function smooth(previous, next) {
  if (previous === null) return next;
  const delta = ((next - previous + 540) % 360) - 180;
  return (previous + delta * SMOOTHING + 360) % 360;
}

export default function useDeviceHeading({ active = true } = {}) {
  const [heading, setHeading] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [permission, setPermission] = useState(NEEDS_PERMISSION ? "prompt" : "granted");
  const [supported, setSupported] = useState(true);
  const headingRef = useRef(null);
  const sawEventRef = useRef(false);
  const sawAbsoluteRef = useRef(false);

  const handle = useCallback((event) => {
    // Android reports both events: only the absolute one is referenced to north,
    // so once it arrives the relative reading is ignored instead of fighting it.
    if (event.type === "deviceorientationabsolute") sawAbsoluteRef.current = true;
    else if (sawAbsoluteRef.current) return;

    let value = null;

    if (typeof event.webkitCompassHeading === "number" && !Number.isNaN(event.webkitCompassHeading)) {
      value = event.webkitCompassHeading;
      if (typeof event.webkitCompassAccuracy === "number") setAccuracy(event.webkitCompassAccuracy);
    } else if (event.alpha !== null && event.alpha !== undefined) {
      const screenAngle =
        (typeof screen !== "undefined" && screen.orientation && screen.orientation.angle) ||
        (typeof window !== "undefined" && window.orientation) ||
        0;
      value = (360 - Number(event.alpha) + Number(screenAngle) + 360) % 360;
      setAccuracy(null);
    }

    if (value === null || !Number.isFinite(value)) return;

    sawEventRef.current = true;
    const next = smooth(headingRef.current, value);
    headingRef.current = next;
    setHeading(next);
  }, []);

  useEffect(() => {
    if (!active || permission !== "granted") return undefined;
    if (typeof window === "undefined" || !window.DeviceOrientationEvent) {
      setSupported(false);
      return undefined;
    }

    window.addEventListener("deviceorientationabsolute", handle, true);
    window.addEventListener("deviceorientation", handle, true);

    // A sensor that stays silent is reported as unavailable rather than as 0°.
    const timer = setTimeout(() => {
      if (!sawEventRef.current) setSupported(false);
    }, 3500);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("deviceorientationabsolute", handle, true);
      window.removeEventListener("deviceorientation", handle, true);
    };
  }, [active, permission, handle]);

  // iOS only grants compass access from a tap.
  const requestAccess = useCallback(async () => {
    if (!NEEDS_PERMISSION) {
      setPermission("granted");
      return true;
    }
    try {
      const result = await window.DeviceOrientationEvent.requestPermission();
      const granted = result === "granted";
      setPermission(granted ? "granted" : "denied");
      return granted;
    } catch {
      setPermission("denied");
      return false;
    }
  }, []);

  return { heading, accuracy, permission, supported, requestAccess };
}