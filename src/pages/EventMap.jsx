import { useState, useEffect, useRef, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { MapPin, Crosshair, Navigation, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const venueIcon = L.divIcon({
  className: "",
  html: '<div style="background: hsl(290 85% 60%); width: 26px; height: 26px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 3px solid white; box-shadow: 0 0 16px hsl(290 85% 60%);"></div>',
  iconSize: [26, 26],
  iconAnchor: [13, 26],
});

const buddyIcon = L.divIcon({
  className: "",
  html: '<div style="background: hsl(190 90% 50%); width: 22px; height: 22px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 12px hsl(190 90% 50%);"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function Recenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo(center, 15, { duration: 1 });
  }, [center, map]);
  return null;
}

export default function EventMap() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [crews, setCrews] = useState([]);
  const [selectedCrew, setSelectedCrew] = useState(null);
  const [event, setEvent] = useState(null);
  const [locations, setLocations] = useState([]);
  const [myLocation, setMyLocation] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recenter, setRecenter] = useState(null);
  const mapRef = useRef(null);

  const loadCrews = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const memRes = await base44.entities.CrewMembership.filter(
        { created_by_id: user.id, status: "accepted" },
        { sort: "-created_date", limit: 50 }
      );
      if (memRes.items.length === 0) {
        setCrews([]);
        return;
      }
      const crewIds = memRes.items.map((m) => m.crew_id);
      const crewsRes = await base44.entities.Crew.filter({ id: { $in: crewIds } }, { limit: 50 });
      setCrews(crewsRes.items);
      if (crewsRes.items.length > 0) setSelectedCrew(crewsRes.items[0]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadCrews();
  }, [loadCrews]);

  const loadEventData = useCallback(async () => {
    if (!selectedCrew) return;
    try {
      if (selectedCrew.event_id) {
        const evt = await base44.entities.Event.get(selectedCrew.event_id);
        setEvent(evt);
      }
      const locRes = await base44.entities.CrewLocation.filter({ crew_id: selectedCrew.id }, { limit: 50 });
      setLocations(locRes.items);
    } catch (e) {}
  }, [selectedCrew]);

  useEffect(() => {
    loadEventData();
  }, [loadEventData]);

  useEffect(() => {
    if (event?.lat && event?.lng) setRecenter([event.lat, event.lng]);
  }, [event?.id]);

  const handleShareLocation = () => {
    if (!navigator.geolocation) {
      toast({ title: "Geolocation not supported", variant: "destructive" });
      return;
    }
    setSharing(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setMyLocation({ lat: latitude, lng: longitude });
        try {
          const existing = await base44.entities.CrewLocation.filter(
            { crew_id: selectedCrew.id, created_by_id: user.id },
            { limit: 1 }
          );
          if (existing.items?.length > 0) {
            await base44.entities.CrewLocation.update(existing.items[0].id, {
              lat: latitude,
              lng: longitude,
            });
          } else {
            await base44.entities.CrewLocation.create({
              crew_id: selectedCrew.id,
              user_name: getDisplayName(user),
              lat: latitude,
              lng: longitude,
            });
          }
          toast({ title: "Location shared with crew 📍" });
          loadEventData();
        } catch (e) {
          toast({ title: "Failed to share location", variant: "destructive" });
        } finally {
          setSharing(false);
        }
      },
      () => {
        toast({ title: "Location access denied", variant: "destructive" });
        setSharing(false);
      },
      { enableHighAccuracy: true }
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (crews.length === 0) {
    return (
      <div className="px-5 pt-20 text-center">
        <MapPin className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h1 className="font-heading text-xl font-bold mb-2">No crews yet</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Join a crew to access the event map and find your buddies.
        </p>
      </div>
    );
  }

  const mapCenter = event?.lat && event?.lng
    ? [event.lat, event.lng]
    : myLocation
    ? [myLocation.lat, myLocation.lng]
    : [40.7128, -74.006];

  return (
    <div className="px-5 pt-12 pb-6">
      <h1 className="font-heading text-2xl font-bold mb-4">Event Map</h1>

      {/* Crew Selector */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 mb-4 pb-1">
        {crews.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCrew(c)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
              selectedCrew?.id === c.id
                ? "gradient-primary text-white"
                : "bg-secondary text-muted-foreground"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Map */}
      <div className="rounded-2xl overflow-hidden border border-border/50 mb-4" style={{ height: "50vh" }}>
        <MapContainer
          center={mapCenter}
          zoom={14}
          style={{ height: "100%", width: "100%", background: "#1a1a2e" }}
          ref={mapRef}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; OpenStreetMap &copy; CARTO'
          />
          {event?.lat && event?.lng && (
            <Marker position={[event.lat, event.lng]} icon={venueIcon}>
              <Popup>
                <div style={{ color: "#333" }}>
                  <strong>{event.venue}</strong>
                  <br />
                  {event.title}
                </div>
              </Popup>
            </Marker>
          )}
          {myLocation && (
            <Marker position={[myLocation.lat, myLocation.lng]} icon={buddyIcon}>
              <Popup>
                <div style={{ color: "#333" }}>You are here</div>
              </Popup>
            </Marker>
          )}
          {locations.map((loc) => (
            <Marker key={loc.id} position={[loc.lat, loc.lng]} icon={buddyIcon}>
              <Popup>
                <div style={{ color: "#333" }}>{loc.user_name}</div>
              </Popup>
            </Marker>
          ))}
          <Recenter center={recenter} />
        </MapContainer>
      </div>

      {/* Actions */}
      <Button
        onClick={handleShareLocation}
        disabled={sharing}
        className="w-full gradient-primary text-white border-0 mb-3"
      >
        <Crosshair className="w-4 h-4 mr-2" />
        {sharing ? "Sharing..." : "Share My Location"}
      </Button>

      {/* Find My Buddy */}
      {locations.length > 0 && (
        <div>
          <h2 className="font-heading text-lg font-bold mb-3 flex items-center gap-2">
            <Users className="w-5 h-5 text-accent" />
            Find My Buddy
          </h2>
          <div className="space-y-2">
            {locations.map((loc) => (
              <button
                key={loc.id}
                onClick={() => setRecenter([loc.lat, loc.lng])}
                className="w-full flex items-center gap-3 p-3 rounded-xl bg-card border border-border/50 hover:border-accent/30 transition-colors text-left"
              >
                <div className="w-9 h-9 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
                  <Navigation className="w-4 h-4 text-accent" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{loc.user_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
                  </p>
                </div>
                <span className="text-xs text-accent font-medium">Locate</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {event?.venue && (
        <div className="mt-4 p-4 rounded-2xl bg-card border border-border/50">
          <h2 className="font-heading text-sm font-bold mb-2">Event Venue</h2>
          <p className="text-sm text-muted-foreground">{event.venue}</p>
          <p className="text-xs text-muted-foreground mt-1">{event.city}</p>
        </div>
      )}
    </div>
  );
}