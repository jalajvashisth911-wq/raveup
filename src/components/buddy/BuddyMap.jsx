import { MapContainer, TileLayer, Marker, Popup, ZoomControl } from "react-leaflet";
import { MAPBOX_TILE_URL, MAPBOX_ATTRIBUTION, isMapboxConfigured } from "@/lib/mapboxConfig";
import { meetupIcon, myLocationIcon, venueIcon, venueLabel } from "@/components/map/venueIcons";
import { characterIcon } from "@/components/map/characterIcons";
import MapClickHandler from "@/components/map/MapClickHandler";
import MapFocus from "@/components/map/MapFocus";
import "leaflet/dist/leaflet.css";

// The live map inside the Buddy screen: this device's GPS fix, the crew members
// who are sharing right now, and the crew's own meetup pins. It draws only what
// the server already gave this account access to.
export default function BuddyMap({
  center,
  myPosition,
  buddies = [],
  pins = [],
  selectedPinId,
  onSelectPin,
  placing = false,
  onPlace,
  focus,
  currentUserId,
}) {
  const configured = isMapboxConfigured();
  const tileUrl = configured
    ? MAPBOX_TILE_URL
    : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  const tileAttribution = configured ? MAPBOX_ATTRIBUTION : "&copy; OpenStreetMap &copy; CARTO";

  return (
    <div
      className="rounded-2xl overflow-hidden border border-border/50"
      style={{ height: "45vh", minHeight: "300px" }}
    >
      <MapContainer
        center={center}
        zoom={16}
        scrollWheelZoom
        zoomControl={false}
        style={{ height: "100%", width: "100%", background: "#0d0d1a" }}
      >
        <TileLayer
          url={tileUrl}
          attribution={tileAttribution}
          tileSize={configured ? 512 : 256}
          zoomOffset={configured ? -1 : 0}
        />
        <ZoomControl position="bottomright" />

        {pins.map((pin) => (
          <Marker
            key={pin.id}
            position={[pin.lat, pin.lng]}
            icon={pin.type === "meeting" ? meetupIcon : venueIcon(pin.type)}
            zIndexOffset={pin.id === selectedPinId ? 800 : 0}
            eventHandlers={{ click: () => onSelectPin?.(pin) }}
          >
            <Popup>
              <div style={{ color: "#333", minWidth: "150px" }}>
                <strong>{pin.label || venueLabel(pin.type)}</strong>
                <div style={{ fontSize: "11px", color: "#888" }}>
                  {venueLabel(pin.type)}
                  {pin.user_name ? ` · ${pin.user_name}` : ""}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {myPosition && (
          <Marker position={[myPosition.lat, myPosition.lng]} icon={myLocationIcon} zIndexOffset={700}>
            <Popup>
              <div style={{ color: "#333" }}>Your position</div>
            </Popup>
          </Marker>
        )}

        {buddies.map((loc) => (
          <Marker
            key={loc.id}
            position={[loc.lat, loc.lng]}
            icon={characterIcon(loc.avatar, {
              isSelf: (loc.user_id || loc.created_by_id) === currentUserId,
            })}
            zIndexOffset={600}
          >
            <Popup>
              <div style={{ color: "#333" }}>{loc.user_name}</div>
            </Popup>
          </Marker>
        ))}

        <MapClickHandler armed={placing} onPlace={onPlace} />
        <MapFocus target={focus} />
      </MapContainer>
    </div>
  );
}