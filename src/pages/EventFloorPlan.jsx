import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, MapPin, ExternalLink, Layers, AlertTriangle, Image as ImageIcon, Map as MapIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { MAPBOX_TILE_URL, MAPBOX_ATTRIBUTION, isMapboxConfigured } from "@/lib/mapboxConfig";
import {
  eventIcon, myLocationIcon, buddyIcon, venueIcon, VENUE_CATEGORIES, venueLabel, venueEmoji,
} from "@/components/map/venueIcons";
import { isChatClosed } from "@/lib/crewLock";
import FloorPlanViewer from "@/components/map/FloorPlanViewer";
import CategoryFilters from "@/components/map/CategoryFilters";
import FindMyBuddy from "@/components/map/FindMyBuddy";
import { format } from "date-fns";
import "leaflet/dist/leaflet.css";

function Recenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo(center, zoom ?? map.getZoom(), { duration: 1 });
  }, [center, zoom, map]);
  return null;
}

export default function EventFloorPlan() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const crewParam = searchParams.get("crew");
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [venuePoints, setVenuePoints] = useState([]);
  const [crew, setCrew] = useState(null);
  const [buddyLocations, setBuddyLocations] = useState([]);
  const [activeCats, setActiveCats] = useState(VENUE_CATEGORIES.map((c) => c.key));
  const [view, setView] = useState("street");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvent();
  }, [id, crewParam, user]);

  const loadEvent = async () => {
    setLoading(true);
    try {
      const evt = await base44.entities.Event.get(id);
      setEvent(evt);
      const vpRes = await base44.entities.VenuePoint.filter({ event_id: id }, { limit: 200 });
      setVenuePoints(vpRes.items);
      setView(evt.floor_plan_image_url ? "floor" : "street");

      // Find the user's crew for this event (explicit ?crew= takes priority).
      if (user) {
        let crewId = crewParam;
        if (!crewId) {
          const memRes = await base44.entities.CrewMembership.filter(
            { created_by_id: user.id, event_id: id, status: "accepted" },
            { limit: 1 }
          );
          crewId = memRes.items[0]?.crew_id;
        }
        if (crewId) {
          const c = await base44.entities.Crew.get(crewId).catch(() => null);
          setCrew(c);
        } else {
          setCrew(null);
        }
      }
    } catch (e) {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  };

  const toggleCat = (key) =>
    setActiveCats((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const handleBuddyLocations = (locs, focus) => {
    setBuddyLocations(locs || []);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!event) {
    return <div className="text-center py-24 text-muted-foreground">Event not found.</div>;
  }

  const configured = isMapboxConfigured();
  const tileUrl = configured
    ? MAPBOX_TILE_URL
    : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  const tileAttribution = configured ? MAPBOX_ATTRIBUTION : "&copy; OpenStreetMap &copy; CARTO";
  const hasFloorPlan = !!event.floor_plan_image_url;
  const mapCenter = event.lat && event.lng ? [event.lat, event.lng] : [56.13, -106.35];
  const filteredPoints = venuePoints.filter((p) => activeCats.includes(p.type));
  const sharingClosed = event.date ? isChatClosed(event.date) : false;
  const activeBuddies = sharingClosed ? [] : buddyLocations;

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="flex items-center justify-between mb-4">
        <Link to={`/events/${event.id}`} className="text-sm text-primary hover:underline flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" />
          Back to event
        </Link>
      </div>

      <h1 className="font-heading text-2xl font-bold">{event.title}</h1>
      <div className="flex items-start gap-2 mt-2 mb-4">
        <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">{event.venue}</p>
          {event.address && <p className="text-xs text-muted-foreground">{event.address}</p>}
          <p className="text-xs text-muted-foreground">
            {event.city}
            {event.province ? `, ${event.province}` : ""}
          </p>
          {event.venue_map_url && (
            <a
              href={event.venue_map_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-accent font-medium mt-1.5 hover:underline"
            >
              <ExternalLink className="w-3 h-3" />
              Official venue map
            </a>
          )}
          <p className="text-[11px] text-muted-foreground mt-1.5">
            Map data: {event.map_source || "venue coordinates"} · Updated{" "}
            {format(new Date(event.map_updated_date || event.updated_date), "MMM d, yyyy")}
          </p>
        </div>
      </div>

      {/* Floor plan / street map toggle */}
      {hasFloorPlan && (
        <div className="flex gap-2 mb-4">
          <Button
            size="sm"
            variant={view === "floor" ? "default" : "secondary"}
            onClick={() => setView("floor")}
          >
            <ImageIcon className="w-4 h-4 mr-1.5" />
            Floor Plan
          </Button>
          <Button
            size="sm"
            variant={view === "street" ? "default" : "secondary"}
            onClick={() => setView("street")}
          >
            <MapIcon className="w-4 h-4 mr-1.5" />
            Street Map
          </Button>
        </div>
      )}

      {view === "floor" && hasFloorPlan ? (
        <>
          <FloorPlanViewer src={event.floor_plan_image_url} alt={`${event.title} floor plan`} />
          <div className="mt-3 p-3 rounded-2xl bg-accent/10 border border-accent/20 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground">
              This is the official venue map image. Pinch or scroll to zoom, drag to pan. Interactive
              location markers are only shown on the Street Map where positions are accurate.
            </p>
          </div>
        </>
      ) : (
        <>
          {!hasFloorPlan && (
            <div className="mb-4 p-3 rounded-2xl bg-accent/10 border border-accent/20 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                No detailed indoor map is available for this event. Showing an interactive street map
                centered on the correct venue.
              </p>
            </div>
          )}

          <div
            className="rounded-2xl overflow-hidden border border-border/50 mb-4"
            style={{ height: "55vh", minHeight: "340px" }}
          >
            <MapContainer
              center={mapCenter}
              zoom={15}
              scrollWheelZoom
              style={{ height: "100%", width: "100%", background: "#0d0d1a" }}
            >
              <TileLayer
                url={tileUrl}
                attribution={tileAttribution}
                tileSize={configured ? 512 : 256}
                zoomOffset={configured ? -1 : 0}
              />

              {/* Venue center */}
              {event.lat && event.lng && (
                <Marker position={[event.lat, event.lng]} icon={eventIcon}>
                  <Popup>
                    <div style={{ color: "#333" }}>
                      <strong>{event.venue}</strong>
                    </div>
                  </Popup>
                </Marker>
              )}

              {/* Verified venue points (this event only) */}
              {filteredPoints.map((vp) => (
                <Marker key={vp.id} position={[vp.lat, vp.lng]} icon={venueIcon(vp.type)}>
                  <Popup>
                    <div style={{ color: "#333", minWidth: "160px" }}>
                      <strong>{vp.label || venueLabel(vp.type)}</strong>
                      <div style={{ fontSize: "11px", color: "#888" }}>{venueLabel(vp.type)}</div>
                      {vp.description && (
                        <div style={{ fontSize: "11px", marginTop: "4px" }}>{vp.description}</div>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}

              {/* Buddy locations (this crew only) */}
              {activeBuddies.map((loc) => (
                <Marker key={loc.id} position={[loc.lat, loc.lng]} icon={buddyIcon}>
                  <Popup>
                    <div style={{ color: "#333" }}>{loc.user_name}</div>
                  </Popup>
                </Marker>
              ))}

              <Recenter center={mapCenter} zoom={15} />
            </MapContainer>
          </div>

          {/* Category filters */}
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            Filter locations
          </p>
          <CategoryFilters active={activeCats} onToggle={toggleCat} />

          {/* Legend */}
          <div className="mt-4 p-4 rounded-2xl bg-card border border-border/50">
            <h2 className="font-heading text-sm font-bold mb-3 flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary" />
              Legend
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {VENUE_CATEGORIES.map((c) => (
                <div key={c.key} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="text-base">{c.emoji}</span>
                  {c.label}
                </div>
              ))}
            </div>
            {venuePoints.length === 0 && (
              <p className="text-xs text-muted-foreground mt-3">
                No verified venue markers have been added for this event yet.
              </p>
            )}
          </div>
        </>
      )}

      {/* Find My Buddy — only when the user has a crew for this event */}
      {crew && (
        <div className="mt-4">
          <FindMyBuddy crew={crew} event={event} user={user} onLocationsChange={handleBuddyLocations} />
        </div>
      )}
    </div>
  );
}