import { useMapEvents } from "react-leaflet";

// Turns a tap on the street map into a pin position — but only while the crew has
// deliberately started placing one, so a normal tap or drag never moves anything.
export default function MapClickHandler({ armed, onPlace }) {
  useMapEvents({
    click(event) {
      if (armed) onPlace?.(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}