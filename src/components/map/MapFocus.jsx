import { useEffect } from "react";
import { useMap } from "react-leaflet";

// Flies the street map to a point the user chose: a place from the legend, a crew
// pin, or a crew member's shared location. Never fires on its own, so the map
// always opens on the venue.
export default function MapFocus({ target, zoom }) {
  const map = useMap();

  useEffect(() => {
    if (!target || typeof target.lat !== "number" || typeof target.lng !== "number") return;
    map.flyTo([target.lat, target.lng], zoom ?? Math.max(map.getZoom(), 17), { duration: 0.8 });
  }, [target, zoom, map]);

  return null;
}