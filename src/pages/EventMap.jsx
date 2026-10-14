import { useState, useEffect, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { Link, useSearchParams } from "react-router-dom";
import {
  Crosshair, Navigation, Users, Layers, AlertTriangle, MapPin, ExternalLink, NavigationOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { MAPBOX_TILE_URL, MAPBOX_ATTRIBUTION, isMapboxConfigured } from "@/lib/mapboxConfig";
import { eventIcon, myLocationIcon, buddyIcon, venueIcon, venueEmoji } from "@/components/map/venueIcons";
import { isChatClosed } from "@/lib/crewLock";
import { Image } from "@/components/ui/image";
import "leaflet/dist/leaflet.css";

function Recenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo(center, zoom ?? map.getZoom(), { duration: 1 });
  }, [center, zoom, map]);
  return null;
}

const VENUE_TYPES = [
  { key: "stage", label: "Stages" },
  { key: "bathroom", label: "Bathrooms" },
  { key: "medical", label: "Medical" },
  { key: "water", label: "Water" },
  { key: "entrance", label: "Entrances" },
  { key: "meeting", label: "Meeting Points" },
];

export default function EventMap() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const crewParam = searchParams.get("crew");
  const [events, setEvents] = useState([]);
  const [crews, setCrews] = useState([]);
  const [selectedCrew, setSelectedCrew] = useState(null);
  const [event, setEvent] = useState(null);
  const [venuePoints, setVenuePoints] = useState([]);
  const [locations, setLocations] = useState([]);
  const [myLocation, setMyLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recenter, setRecenter] = useState(null);

  // Load all upcoming events that have coordinates (overview markers)
  useEffect(() => {
    base44.entities.Event
      .filter({ status: "upcoming", lat: { $exists: true } }, { sort: "date", limit: 100 })
      .then((res) => setEvents(res.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Opened from a crew chat (?crew=...): load that specific crew first so the
  // correct event map shows immediately, even before the user's crew list loads.
  useEffect(() => {
    if (!crewParam) return;
    base44.entities.Crew.get(crewParam).then(setSelectedCrew).catch(() => {});
  }, [crewParam]);

  // Load the user's crews for the selector chips. Don't override a crew that
  // was already chosen via the URL param.
  const loadCrews = useCallback(async () => {
    if (!user) return;
    try {
      const memRes = await base44.entities.CrewMembership.filter(
        { created_by_id: user.id, status: "accepted" },
        { sort: "-created_date", limit: 50 }
      );
      if (memRes.items.length === 0) return;
      const crewIds = memRes.items.map((m) => m.crew_id);
      const crewsRes = await base44.entities.Crew.filter({ id: { $in: crewIds } }, { limit: 50 });
      setCrews(crewsRes.items);
      setSelectedCrew((prev) => prev || crewsRes.items[0]);
    } catch (e) {}
  }, [user]);

  useEffect(() => {
    loadCrews();
  }, [loadCrews]);

  // Load the selected crew's event, venue points, and buddy locations.
  // Switching crews re-runs this, so the map always reflects the right event.
  const loadEventData = useCallback(async () => {
    if (!selectedCrew) {
      setEvent(null);
      setVenuePoints([]);
      setLocations([]);
      return;
    }
    try {
      if (selectedCrew.event_id) {
        const evt = await base44.entities.Event.get(selectedCrew.event_id);
        setEvent(evt);
        const vpRes = await base44.entities.VenuePoint.filter(
          { event_id: selectedCrew.event_id },
          { limit: 100 }
        );
        setVenuePoints(vpRes.items);
        if (evt?.lat && evt?.lng) setRecenter([evt.lat, evt.lng]);
      } else {
        setEvent(null);
        setVenuePoints([]);
      }
      const locRes = await base44.entities.CrewLocation.filter(
        { crew_id: selectedCrew.id },
        { limit: 50 }
      );
      setLocations(locRes.items);
    } catch (e) {}
  }, [selectedCrew]);

  useEffect(() => {
    loadEventData();
  }, [loadEventData]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast({ title: "Geolocation not supported", variant: "destructive" });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMyLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setRecenter([pos.coords.latitude, pos.coords.longitude]);
        setLocating(false);
      },
      () => {
        toast({ title: "Location access denied", variant: "destructive" });
        setLocating(false);
      },
      { enableHighAccuracy: true }
    );
  };

  // Find My Buddy: share is OFF by default. Only shares on explicit tap, and
  // only with members of this crew (members array gates read access via RLS).
  const handleShareLocation = () => {
    if (!selectedCrew || !navigator.geolocation) {
      if (!navigator.geolocation)
        toast({ title: "Geolocation not supported", variant: "destructive" });
      return;
    }
    setSharing(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setMyLocation({ lat: latitude, lng: longitude });
        try {
          const members = selectedCrew.member_ids || [];
          const existing = await base44.entities.CrewLocation.filter(
            { crew_id: selectedCrew.id, created_by_id: user.id },
            { limit: 1 }
          );
          if (existing.items?.length > 0) {
            await base44.entities.CrewLocation.update(existing.items[0].id, {
              lat: latitude,
              lng: longitude,
              members,
            });
          } else {
            await base44.entities.CrewLocation.create({
              crew_id: selectedCrew.id,
              user_name: getDisplayName(user),
              lat: latitude,
              lng: longitude,
              members,
            });
          }
          toast({ title: "Location shared with your crew 📍" });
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

  // Stop sharing at any time: deletes the user's location record for this crew.
  const handleStopSharing = async () => {
    if (!selectedCrew || !user) return;
    setStopping(true);
    try {
      await base44.entities.CrewLocation.deleteMany({
        crew_id: selectedCrew.id,
        created_by_id: user.id,
      });
      toast({ title: "Location sharing stopped" });
      loadEventData();
    } catch (e) {
      toast({ title: "Failed to stop sharing", variant: "destructive" });
    } finally {
      setStopping(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const configured = isMapboxConfigured();
  const tileUrl = configured
    ? MAPBOX_TILE_URL
    : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  const tileAttribution = configured ? MAPBOX_ATTRIBUTION : "&copy; OpenStreetMap &copy; CARTO";
  const mapCenter = event?.lat && event?.lng
    ? [event.lat, event.lng]
    : myLocation
    ? [myLocation.lat, myLocation.lng]
    : events[0]?.lat && events[0]?.lng
    ? [events[0].lat, events[0].lng]
    : [56.1304, -106.3468]; // Canada center

  // Location sharing auto-expires: once the event window has passed, hide all
  // buddy locations and show a clear message instead of stale data.
  const sharingClosed = event?.date ? isChatClosed(event.date) : false;
  const activeLocations = sharingClosed ? [] : locations;
  const myActiveLocation = locations.find((l) => l.created_by_id === user?.id);

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-heading text-2xl font-bold">Event Map</h1>
        {crewParam && (
          <Link to={`/crew/${crewParam}`} className="text-sm text-primary hover:underline">
            ← Back to crew
          </Link>
        )}
      </div>

      {!configured && (
        <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-200">
            Showing free map tiles. Paste your Mapbox public token (<code>pk.…</code>) into{" "}
            <code>src/lib/mapboxConfig.js</code> to switch to Mapbox.
          </p>
        </div>
      )}

      {/* Event-specific venue card */}
      {event ? (
        <div className="mb-4 p-4 rounded-2xl bg-card border border-border/50">
          <div className="flex items-start gap-2">
            <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-heading font-bold text-sm">{event.title}</p>
              <p className="text-sm text-foreground">{event.venue}</p>
              {event.address && (
                <p className="text-xs text-muted-foreground mt-0.5">{event.address}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {event.city}
                {event.province ? `, ${event.province}` : ""}
              </p>
              {event.venue_map_url && (
                <a
                  href={event.venue_map_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-accent font-medium mt-2 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  Official venue map
                </a>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="mb-4 p-4 rounded-2xl bg-card border border-border/50">
          <p className="text-sm text-muted-foreground">
            Open a crew to view its event map, or browse all upcoming events below.
          </p>
        </div>
      )}

      {/* Interactive map */}
      <div
        className="rounded-2xl overflow-hidden border border-border/50 mb-4"
        style={{ height: "55vh", minHeight: "340px" }}
      >
        <MapContainer
          center={mapCenter}
          zoom={event?.lat ? 14 : 4}
          scrollWheelZoom
          style={{ height: "100%", width: "100%", background: "#0d0d1a" }}
        >
          <TileLayer
            url={tileUrl}
            attribution={tileAttribution}
            tileSize={configured ? 512 : 256}
            zoomOffset={configured ? -1 : 0}
          />

          {/* Overview markers for every upcoming event with coordinates */}
          {events.map((ev) => (
            <Marker key={ev.id} position={[ev.lat, ev.lng]} icon={eventIcon}>
              <Popup>
                <div style={{ color: "#333", minWidth: "180px" }}>
                  <strong style={{ fontSize: "13px" }}>{ev.title}</strong>
                  <div style={{ fontSize: "11px", marginTop: "2px" }}>
                    {ev.venue} · {ev.city}
                  </div>
                  <div style={{ fontSize: "11px", color: "#888" }}>{ev.genre}</div>
                  <Link
                    to={`/events/${ev.id}`}
                    style={{
                      fontSize: "11px",
                      color: "#7c3aed",
                      fontWeight: 600,
                      marginTop: "4px",
                      display: "inline-block",
                    }}
                  >
                    View details →
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Verified venue points for the selected event only */}
          {venuePoints.map((vp) => (
            <Marker key={vp.id} position={[vp.lat, vp.lng]} icon={venueIcon(vp.type)}>
              <Popup>
                <div style={{ color: "#333" }}>
                  <strong>{vp.label || vp.type}</strong>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* My location */}
          {myLocation && (
            <Marker position={[myLocation.lat, myLocation.lng]} icon={myLocationIcon}>
              <Popup>
                <div style={{ color: "#333" }}>You are here</div>
              </Popup>
            </Marker>
          )}

          {/* Buddy locations (this crew only, auto-expired after the event) */}
          {activeLocations.map((loc) => (
            <Marker key={loc.id} position={[loc.lat, loc.lng]} icon={buddyIcon}>
              <Popup>
                <div style={{ color: "#333" }}>{loc.user_name}</div>
              </Popup>
            </Marker>
          ))}

          <Recenter center={recenter} zoom={event?.lat ? 15 : 12} />
        </MapContainer>
      </div>

      {/* Floor plan image (only if an official one was published) */}
      {event?.floor_plan_image_url && (
        <div className="mb-4 p-4 rounded-2xl bg-card border border-border/50">
          <h2 className="font-heading text-sm font-bold mb-2">Venue Floor Plan</h2>
          <Image
            src={event.floor_plan_image_url}
            alt="Venue floor plan"
            fittingType="fit"
            className="w-full rounded-xl max-h-80 object-contain bg-black/30"
          />
        </div>
      )}

      {/* Honest indoor-layout notice */}
      {event && venuePoints.length === 0 && !event.floor_plan_image_url && (
        <div className="mb-4 p-3 rounded-2xl bg-accent/10 border border-accent/20 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            No detailed indoor venue map is available. The map above is centered on the correct venue.
            Verified markers (stages, entrances, washrooms, medical, meeting points) will appear here once
            published for this event.
          </p>
        </div>
      )}

      {/* Controls */}
      <div className={`grid gap-3 mb-4 ${selectedCrew ? "grid-cols-2" : "grid-cols-1"}`}>
        <Button onClick={handleLocateMe} disabled={locating} variant="secondary">
          <Crosshair className="w-4 h-4 mr-2" />
          {locating ? "Locating…" : "My Location"}
        </Button>
        {selectedCrew && !sharingClosed && (
          myActiveLocation ? (
            <Button
              onClick={handleStopSharing}
              disabled={stopping}
              variant="secondary"
              className="border-destructive/30 text-destructive"
            >
              <NavigationOff className="w-4 h-4 mr-2" />
              {stopping ? "Stopping…" : "Stop Sharing"}
            </Button>
          ) : (
            <Button
              onClick={handleShareLocation}
              disabled={sharing}
              className="gradient-primary text-white border-0"
            >
              <Navigation className="w-4 h-4 mr-2" />
              {sharing ? "Sharing…" : "Share with Crew"}
            </Button>
          )
        )}
      </div>

      {/* Crew selector */}
      {crews.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            Your Crews
          </p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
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
        </div>
      )}

      {/* Find My Buddy */}
      {selectedCrew && (
        <div className="mb-4">
          <h2 className="font-heading text-lg font-bold mb-3 flex items-center gap-2">
            <Users className="w-5 h-5 text-accent" />
            Find My Buddy
          </h2>
          {sharingClosed ? (
            <div className="p-4 rounded-xl bg-card border border-border/50 text-center">
              <NavigationOff className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                Location sharing has ended for this event.
              </p>
            </div>
          ) : activeLocations.length === 0 ? (
            <div className="p-4 rounded-xl bg-card border border-border/50 text-center">
              <p className="text-sm text-muted-foreground">
                No crew members are sharing their location right now. Tap “Share with Crew” to start.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeLocations.map((loc) => (
                <button
                  key={loc.id}
                  onClick={() => setRecenter([loc.lat, loc.lng])}
                  className="w-full flex items-center gap-3 p-3 rounded-xl bg-card border border-border/50 hover:border-accent/30 transition-colors text-left"
                >
                  <div className="w-9 h-9 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
                    <Navigation className="w-4 h-4 text-accent" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {loc.user_name}
                      {loc.created_by_id === user?.id && (
                        <span className="text-xs text-muted-foreground ml-1">(you)</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
                    </p>
                  </div>
                  <span className="text-xs text-accent font-medium">Locate</span>
                </button>
              ))}
              <p className="text-[11px] text-muted-foreground px-1">
                Only members of this crew can see your shared location. Sharing stops automatically after the event.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Venue map legend */}
      <div className="p-4 rounded-2xl bg-card border border-border/50">
        <h2 className="font-heading text-sm font-bold mb-3 flex items-center gap-2">
          <Layers className="w-4 h-4 text-primary" />
          Venue Map Legend
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {VENUE_TYPES.map((v) => (
            <div key={v.key} className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="text-base">{venueEmoji(v.key)}</span>
              {v.label}
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          Verified venue points appear on the map once added for the selected event. A correct venue pin is
          not the same as a detailed indoor layout.
        </p>
      </div>
    </div>
  );
}