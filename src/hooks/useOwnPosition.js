import { useEffect, useState } from "react";

// This device's own GPS position, watched continuously while the component
// using it is on screen. Nothing is stored or sent anywhere by this hook.
export default function useOwnPosition(active = true) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!active) return undefined;
    if (!navigator.geolocation) {
      setError("This browser doesn't expose GPS to the app.");
      return undefined;
    }

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setError(null);
        setPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
        });
      },
      (err) => {
        setError(err.code === 1 ? "Location permission was denied." : "No GPS fix right now.");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );

    return () => navigator.geolocation.clearWatch(id);
  }, [active]);

  return { position, error };
}