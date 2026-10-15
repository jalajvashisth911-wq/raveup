import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, MapPin, ExternalLink, AlertTriangle, Image as ImageIcon, Map as MapIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { getDisplayName } from "@/lib/userUtils";
import { MAPBOX_TILE_URL, MAPBOX_ATTRIBUTION, isMapboxConfigured } from "@/lib/mapboxConfig";
import { eventIcon, buddyIcon, venueIcon, VENUE_CATEGORIES, venueLabel } from "@/components/map/venueIcons";
import { isChatClosed } from "@/lib/crewLock";
import FloorPlanViewer from "@/components/map/FloorPlanViewer";
import CrewMapPanel from "@/components/map/CrewMapPanel";
import VenuePointsLegend from "@/components/map/VenuePointsLegend";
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
  const { toast } = useToast();
  const [event, setEvent] = useState(null);
  const [venuePoints, setVenuePoints] = useState([]);
  const [crew, setCrew] = useState(null);
  const [crewPins, setCrewPins] = useState([]);
  const [buddyLocations, setBuddyLocations] = useState([]);
  const [activeCats, setActiveCats] = useState(VENUE_CATEGORIES.map((c) => c.key));
  const [view, setView] = useState("street");
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [draftType, setDraftType] = useState("meeting");
  const [draftLabel, setDraftLabel] = useState("");
  const [selectedPinId, setSelectedPinId] = useState(null);
  const [focusPoint, setFocusPoint] = useState(null);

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
          if (c) {
            const pinRes = await base44.entities.CrewMapPin.filter({ crew_id: c.id }, { limit: 200 });
            setCrewPins(pinRes.items);
          }
        } else {
          setCrew(null);
          setCrewPins([]);
        }
      }
    } catch (e) {
      setEvent(null);
    } finally {
      setLoading(false);
    }
  };

  // Pins appear for the rest of the crew as they are dropped.
  useEffect(() => {
    if (!crew?.id) return;
    const unsubscribe = base44.entities.CrewMapPin.subscribe((evt) => {
      setCrewPins((prev) => {
        if (evt.type === "create") {
          return prev.some((p) => p.id === evt.data.id) ? prev : [...prev, evt.data];
        }
        if (evt.type === "update") {
          return prev.map((p) => (p.id === evt.data.id ? evt.data : p));
        }
        return prev.filter((p) => p.id !== evt.data.id);
      });
    });
    return unsubscribe;
  }, [crew?.id]);

  const toggleCat = (key) =>
    setActiveCats((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const handleBuddyLocations = (locs) => {
    setBuddyLocations(locs || []);
  };

  const handlePlacePin = async (x, y) => {
    if (!crew || !event) return;
    setPlacing(false);
    try {
      const created = await base44.entities.CrewMapPin.create({
        crew_id: crew.id,
        event_id: event.id,
        event_title: event.title,
        type: draftType,
        label: draftLabel.trim() || venueLabel(draftType),
        x,
        y,
        user_name: getDisplayName(user),
        members: crew.member_ids || [],
      });
      setCrewPins((prev) => [...prev, created]);
      setSelectedPinId(created.id);
      setDraftLabel("");
      toast({ title: "Pin dropped 📍", description: "Your crew sees it on the map." });
    } catch (e) {
      toast({ title: "Couldn't drop the pin", description: e.message, variant: "destructive" });
    }
  };

  const handleDeletePin = async (pin) => {
    try {
      await base44.entities.CrewMapPin.delete(pin.id);
      setCrewPins((prev) => prev.filter((p) => p.id !== pin.id));
      if (selectedPinId === pin.id) setSelectedPinId(null);
      toast({ title: "Pin removed" });
    } catch (e) {
      toast({ title: "Couldn't remove the pin", description: e.message, variant: "destructive" });
    }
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

      {/* This event's own map / street map toggle */}
      {hasFloorPlan && (
        <div className="flex gap-2 mb-4">
          <Button size="sm" variant={view === "floor" ? "default" : "secondary"} onClick={() => setView("floor")}>
            <ImageIcon className="w-4 h-4 mr-1.5" />
            Event Map
          </Button>
          <Button size="sm" variant={view === "street" ? "default" : "secondary"} onClick={() => setView("street")}>
            <MapIcon className="w-4 h-4 mr-1.5" />
            Street Map
          </Button>
        </div>
      )}

      {view === "floor" && hasFloorPlan ? (
        <>
          <FloorPlanViewer
            src={event.floor_plan_image_url}
            alt={`${event.title} map at ${event.venue}`}
            pins={crewPins}
            selectedPinId={selectedPinId}
            onSelectPin={setSelectedPinId}
            placing={placing}
            onPlace={handlePlacePin}
            onCancelPlacing={() => setPlacing(false)}
          />

          <div className="mt-3 p-3 rounded-2xl bg-accent/10 border border-accent/20 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground">
              This is the official map published by the venue or organiser. Pinch or scroll to zoom, drag
              to pan, tap a pin to open it, and drop your own pins so the crew knows exactly where to meet.
            </p>
          </div>

          <CrewMapPanel
            pins={crewPins}
            selectedPinId={selectedPinId}
            onSelect={setSelectedPinId}
            onDelete={handleDeletePin}
            canPin={!!crew}
            placing={placing}
            onStartPlacing={() => setPlacing(true)}
            onCancelPlacing={() => setPlacing(false)}
            draftType={draftType}
            onDraftTypeChange={setDraftType}
            draftLabel={draftLabel}
            onDraftLabelChange={setDraftLabel}
            currentUserId={user?.id}
          />
        </>
      ) : (
        <>
          {!hasFloorPlan && (
            <div className="mb-4 p-3 rounded-2xl bg-accent/10 border border-accent/20 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                No map has been published for this event yet. Here is the interactive street map centred on
                the exact venue.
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

              <Recenter center={focusPoint ? [focusPoint.lat, focusPoint.lng] : mapCenter} zoom={focusPoint ? 17 : 15} />
            </MapContainer>
          </div>

          <VenuePointsLegend
            points={venuePoints}
            activeCats={activeCats}
            onToggle={toggleCat}
            onFocus={setFocusPoint}
            selectedId={focusPoint?.id}
          />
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