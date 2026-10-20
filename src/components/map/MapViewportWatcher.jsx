import { useEffect } from "react";
import { useMap } from "react-leaflet";

// Reports the part of the city the map is looking at, every time the user stops
// moving or zooming. The event list beside the map reads from this, so the panel
// and the markers always describe the same area.
export default function MapViewportWatcher({ onChange }) {
  const map = useMap();

  useEffect(() => {
    const report = () => {
      const box = map.getBounds();
      onChange({
        south: box.getSouth(),
        west: box.getWest(),
        north: box.getNorth(),
        east: box.getEast(),
      });
    };

    report();
    map.on("moveend", report);
    map.on("zoomend", report);
    return () => {
      map.off("moveend", report);
      map.off("zoomend", report);
    };
  }, [map, onChange]);

  return null;
}