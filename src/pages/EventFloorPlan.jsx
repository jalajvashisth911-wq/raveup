import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, ZoomControl } from "react-leaflet";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  ExternalLink,
  AlertTriangle,
  Image as ImageIcon,
  Map as MapIcon,
  Navigation,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { getDisplayName } from "@/lib/userUtils";
import { MAPBOX_TILE_URL, MAPBOX_ATTRIBUTION, isMapboxConfigured } from "@/lib/mapboxConfig";
import {
  eventIcon,
  venueIcon,
  meetupIcon,
  VENUE_CATEGORIES,
  venueLabel,
} from "@/components/map/venueIcons";
import { characterIcon } from "@/components/map/characterIcons";
import { isChatClosed } from "@/lib/crewLock";
import { mapsUrl, eventDateShort } from "@/lib/eventStatus";
import FloorPlanViewer from "@/components/map/FloorPlanViewer";
import CrewMapPanel from "@/components/map/CrewMapPanel";
import VenuePointsLegend from "@/components/map/VenuePointsLegend";
import FindMyBuddy from "@/components/map/FindMyBuddy";
import CrewLocatorSheet from "@/components/crewlocator/CrewLocatorSheet";
import MapClickHandler from "@/components/map/MapClickHandler";
import MapFocus from "@/components/map/MapFocus";
import "leaflet/dist/leaflet.css";

// One event's map. It opens on that event's own published venue map when one
// exists, and otherwise on a working street map centred on the verified venue
// coordinates. A venue with no verified position is never guessed at: the
// verified address is shown and the event is flagged instead.
//
// Crew members can pin meetup spots on either map, and those pins are visible to
// that crew only.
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
  const [focus, setFocus] = useState(null);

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

      // Find the user's crew for this event (an explicit ?crew= takes priority).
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
          const foundCrew = await base44.entities.Crew.get(crewId).catch(() => null);
          setCrew(foundCrew);
          if (foundCrew) {
            const pinRes = await base44.entities.CrewMapPin.filter({ crew_id: foundCrew.id }, { limit: 200 });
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
          return prev.some((pin) => pin.id === evt.data.id) ? prev : [...prev, evt.data];
        }
        if (evt.type === "update") {
          return prev.map((pin) => (pin.id === evt.data.id ? evt.data : pin));
        }
        return prev.filter((pin) => pin.id !== evt.data.id);
      });
    });
    return unsubscribe;
  }, [crew?.id]);

  const toggleCat = (key) =>
    setActiveCats((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const handleBuddyLocations = (locs, focusLoc) => {
    setBuddyLocations(locs || []);
    if (focusLoc) setFocus({ lat: focusLoc.lat, lng: focusLoc.lng, id: focusLoc.id });
  };

  // A pin is stored wherever it was dropped: relative to the map image (x/y) when
  // the event has its own published map, or as real coordinates on the street map.
  const dropPin = async (coords, description) => {
    if (!crew || !event) return;
    setPlacing(false);
    try {
      const created = await base44.entities.CrewMapPin.create({
        crew_id: crew.id,
        event_id: event.id,
        event_title: event.title,
        type: draftType,
        label: draftLabel.trim() || venueLabel(draftType),
        user_name: getDisplayName(user),
        members: crew.member_ids || [],
        ...coords,
      });
      setCrewPins((prev) => [...prev, created]);
      setSelectedPinId(created.id);
      setDraftLabel("");
      if (typeof coords.lat === "number") setFocus({ lat: coords.lat, lng: coords.lng, id: created.id });
      toast({ title: "Pin dropped 📍", description });
    } catch (e) {
      toast({ title: "Couldn't drop the pin", description: e.message, variant: "destructive" });
    }
  };

  const handlePlacePin = (x, y) => dropPin({ x, y }, "Your crew sees it on the map.");
  const handlePlaceStreetPin = (lat, lng) => dropPin({ lat, lng }, "Your crew sees it at this location.");

  const handleDeletePin = async (pin) => {
    try {
      await base44.entities.CrewMapPin.delete(pin.id);
      setCrewPins((prev) => prev.filter((item) => item.id !== pin.id));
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
  const hasCoords = typeof event.lat === "number" && typeof event.lng === "number";
  const directions = mapsUrl(event);
  const floorPins = crewPins.filter((pin) => typeof pin.x === "number" && typeof pin.y === "number");
  const streetPins = crewPins.filter((pin) => typeof pin.lat === "number" && typeof pin.lng === "number");
  const filteredPoints = venuePoints.filter((point) => activeCats.includes(point.type));
  const sharingClosed = event.date ? isChatClosed(event.date) : false;
  const activeBuddies = sharingClosed ? [] : buddyLocations;
  const checkedLabel = event.map_checked_at ? eventDateShort(event.map_checked_at) : null;

  const selectStreetPin = (pinId) => {
    setSelectedPinId(pinId);
    const pin = streetPins.find((item) => item.id === pinId);
    if (pin) setFocus({ lat: pin.lat, lng: pin.lng, id: pin.id });
  };

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="mb-4">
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
            {[event.city, event.province].filter(Boolean).join(", ")}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5">
            {directions && (
              <a
                href={directions}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-accent font-medium hover:underline"
              >
                <Navigation className="w-3 h-3" />
                Directions
              </a>
            )}
            {event.venue_map_url && (
              <a
                href={event.venue_map_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-accent font-medium hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                Official venue map
              </a>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground mt-1.5">
            {hasFloorPlan
              ? `Event map · ${event.map_source || "official venue source"}`
              : "Venue Location Map · verified venue coordinates"}
            {checkedLabel ? ` · checked ${checkedLabel}` : ""}
          </p>
        </div>
      </div>

      {/* This event's own published map, or the street map of its venue */}
      {hasFloorPlan && (
        <div className="flex gap-2 mb-4">
          <Button size="sm" variant={view === "floor" ? "default" : "secondary"} onClick={() => setView("floor")}>
            <ImageIcon className="w-4 h-4 mr-1.5" />
            Event Map
          </Button>
          <Button size="sm" variant={view === "street" ? "default" : "secondary"} onClick={() => setView("street")}>
            <MapIcon className="w-4 h-4 mr-1.5" />
            Venue Location Map
          </Button>
        </div>
      )}

      {!hasCoords && !hasFloorPlan ? (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-200">Venue location not yet verified</p>
              <p className="text-xs text-muted-foreground mt-1">
                This venue has not been placed on the map, so no position is shown rather than a guessed one.
                It has been flagged for review. The verified address is below.
              </p>
              {event.address && <p className="text-sm mt-2">{event.address}</p>}
              {directions && (
                <a
                  href={directions}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-accent font-medium mt-2 hover:underline"
                >
                  <Navigation className="w-3 h-3" />
                  Open the verified address in Maps
                </a>
              )}
            </div>
          </div>
        </div>
      ) : view === "floor" && hasFloorPlan ? (
        <>
          <FloorPlanViewer
            src={event.floor_plan_image_url}
            alt={`${event.title} map at ${event.venue}`}
            pins={floorPins}
            selectedPinId={selectedPinId}
            onSelectPin={setSelectedPinId}
            placing={placing}
            onPlace={handlePlacePin}
            onCancelPlacing={() => setPlacing(false)}
          />

          <div className="mt-3 p-3 rounded-2xl bg-accent/10 border border-accent/20 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground">
              This is the official map published by the venue or organiser. Pinch or scroll to zoom, drag to
              pan, tap a pin to open it, and drop your own pins so the crew knows exactly where to meet.
            </p>
          </div>

          <CrewMapPanel
            mapKind="floor"
            pins={floorPins}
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
            <div className="mb-3 p-3 rounded-2xl bg-accent/10 border border-accent/20 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                Venue Location Map. No detailed indoor or festival floor plan has been verified for this event,
                so this is the venue's verified location on the street map.
              </p>
            </div>
          )}

          {placing && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-primary px-3 py-2 text-primary-foreground">
              <span className="text-xs font-medium">Tap the map to drop your pin</span>
              <button
                type="button"
                onClick={() => setPlacing(false)}
                aria-label="Cancel"
                className="p-1 rounded-full hover:bg-black/20"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div
            className="rounded-2xl overflow-hidden border border-border/50"
            style={{ height: "55vh", minHeight: "340px" }}
          >
            <MapContainer
              center={[event.lat, event.lng]}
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

              {/* The venue itself */}
              <Marker position={[event.lat, event.lng]} icon={eventIcon}>
                <Popup>
                  <div style={{ color: "#333" }}>
                    <strong>{event.venue}</strong>
                    {event.address ? <div style={{ fontSize: "11px" }}>{event.address}</div> : null}
                  </div>
                </Popup>
              </Marker>

              {/* Verified venue places for this event */}
              {filteredPoints.map((point) => (
                <Marker key={point.id} position={[point.lat, point.lng]} icon={venueIcon(point.type)}>
                  <Popup>
                    <div style={{ color: "#333", minWidth: "160px" }}>
                      <strong>{point.label || venueLabel(point.type)}</strong>
                      <div style={{ fontSize: "11px", color: "#888" }}>{venueLabel(point.type)}</div>
                      {point.description && (
                        <div style={{ fontSize: "11px", marginTop: "4px" }}>{point.description}</div>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}

              {/* Crew meetup pins and places */}
              {streetPins.map((pin) => (
                <Marker
                  key={pin.id}
                  position={[pin.lat, pin.lng]}
                  icon={pin.type === "meeting" ? meetupIcon : venueIcon(pin.type)}
                  zIndexOffset={pin.id === selectedPinId ? 800 : 0}
                  eventHandlers={{ click: () => selectStreetPin(pin.id) }}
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

              {/* Crew members who are sharing their location right now */}
              {activeBuddies.map((loc) => (
                <Marker
                  key={loc.id}
                  position={[loc.lat, loc.lng]}
                  icon={characterIcon(loc.avatar, { isSelf: loc.created_by_id === user?.id })}
                  zIndexOffset={600}
                >
                  <Popup>
                    <div style={{ color: "#333" }}>{loc.user_name}</div>
                  </Popup>
                </Marker>
              ))}

              <MapClickHandler armed={placing} onPlace={handlePlaceStreetPin} />
              <MapFocus target={focus} />
            </MapContainer>
          </div>

          <VenuePointsLegend
            points={venuePoints}
            activeCats={activeCats}
            onToggle={toggleCat}
            onFocus={setFocus}
            selectedId={focus?.id}
          />

          <CrewMapPanel
            mapKind="street"
            pins={streetPins}
            selectedPinId={selectedPinId}
            onSelect={selectStreetPin}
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
      )}

      {/* Ask the locator where the crew is, at any of this venue's places */}
      {crew && (
        <div className="mt-4">
          <CrewLocatorSheet event={event} crew={crew} />
        </div>
      )}

      {/* Optional, consent-based location sharing within the crew */}
      {crew && hasCoords && (
        <div className="mt-4">
          <FindMyBuddy crew={crew} event={event} user={user} onLocationsChange={handleBuddyLocations} />
        </div>
      )}
    </div>
  );
}