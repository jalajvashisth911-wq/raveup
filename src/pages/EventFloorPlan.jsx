import { useCallback, useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, ZoomControl } from "react-leaflet";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  ExternalLink,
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
  myLocationIcon,
  VENUE_CATEGORIES,
  venueLabel,
} from "@/components/map/venueIcons";
import { characterIcon } from "@/components/map/characterIcons";
import { isChatClosed } from "@/lib/crewLock";
import { mapsUrl } from "@/lib/eventStatus";
import { findVenueForEvent } from "@/lib/venueMatch";
import FloorPlanViewer from "@/components/map/FloorPlanViewer";
import CrewMapPanel from "@/components/map/CrewMapPanel";
import VenuePointsLegend from "@/components/map/VenuePointsLegend";
import FindMyBuddy from "@/components/map/FindMyBuddy";
import PinEditDialog from "@/components/map/PinEditDialog";
import CompassView from "@/components/map/CompassView";
import MeetupPointsPanel from "@/components/meetup/MeetupPointsPanel";
import MeetupPointDialog from "@/components/meetup/MeetupPointDialog";
import MeetupPointSheet from "@/components/meetup/MeetupPointSheet";
import {
  clientIdOf,
  dropPendingPin,
  flushPendingPins,
  queuePin,
  readPendingPins,
} from "@/lib/pinQueue";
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
  const [venue, setVenue] = useState(null);
  const [venueMarkers, setVenueMarkers] = useState([]);
  const [floorFailed, setFloorFailed] = useState(false);
  const [myPosition, setMyPosition] = useState(null);
  const [editingPin, setEditingPin] = useState(null);
  const [movingPin, setMovingPin] = useState(null);
  const [navView, setNavView] = useState("meetup");
  const [navTarget, setNavTarget] = useState(null);
  const [meetups, setMeetups] = useState([]);
  const [meetupArmed, setMeetupArmed] = useState(false);
  const [composer, setComposer] = useState({ open: false, title: "", position: null });
  const [meetupSending, setMeetupSending] = useState(false);
  const [viewingMeetup, setViewingMeetup] = useState(null);

  useEffect(() => {
    loadEvent();
  }, [id, crewParam, user]);

  const loadEvent = async () => {
    setLoading(true);
    setFloorFailed(false);
    try {
      const evt = await base44.entities.Event.get(id);
      setEvent(evt);
      const vpRes = await base44.entities.VenuePoint.filter({ event_id: id }, { limit: 200 });
      setVenuePoints(vpRes.items);

      // The venue's own verified map is stored once and shared, so an event with
      // no published map of its own still opens on the venue it is held at.
      const foundVenue = await findVenueForEvent(evt);
      const markerRes = foundVenue
        ? await base44.entities.VenueMarker.filter({ venue_id: foundVenue.id }, { limit: 200 })
        : { items: [] };
      setVenue(foundVenue);
      setVenueMarkers(markerRes.items);

      setView(evt.floor_plan_image_url || foundVenue?.map_image_url ? "floor" : "street");
      // With no event or venue map there is no indoor plan to show, so the meetup
      // points lead instead of an empty or invented map.
      setNavView(evt.floor_plan_image_url || foundVenue?.map_image_url ? "map" : "meetup");

      // Find the user's crew for this event (an explicit ?crew= takes priority).
      if (user) {
        let crewId = crewParam;
        if (!crewId) {
          const memRes = await base44.entities.CrewMembership.filter(
            { $or: [{ user_id: user.id }, { created_by_id: user.id }], event_id: id, status: "accepted" },
            { limit: 1 }
          );
          crewId = memRes.items[0]?.crew_id;
        }
        if (crewId) {
          const foundCrew = await base44.entities.Crew.get(crewId).catch(() => null);
          setCrew(foundCrew);
          if (foundCrew) {
            const pinRes = await base44.entities.CrewMapPin.filter({ crew_id: foundCrew.id }, { limit: 200 });
            // Anything dropped with no connection is listed next to the crew's pins,
            // still marked PENDING until it has actually been uploaded.
            setCrewPins([...pinRes.items, ...readPendingPins(foundCrew.id)]);
            // Meetup points the crew has already shared, so they are on the map
            // when the screen opens. The crew chat's own rules decide what is
            // readable here, so only this crew's points ever come back.
            const meetupRes = await base44.entities.ChatMessage.filter(
              { crew_id: foundCrew.id, type: "meetup" },
              { sort: "created_date", limit: 100 }
            );
            setMeetups(meetupRes.items);
          }
        } else {
          setCrew(null);
          setCrewPins([]);
          setMeetups([]);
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

  // Meetup points appear on the map as they are shared, edited or deleted in chat.
  useEffect(() => {
    if (!crew?.id) return undefined;
    const unsubscribe = base44.entities.ChatMessage.subscribe((evt) => {
      const msg = evt.data;
      if (!msg || msg.crew_id !== crew.id) return;
      if (evt.type === "delete") {
        setMeetups((prev) => prev.filter((m) => m.id !== msg.id));
        return;
      }
      if (msg.type !== "meetup") return;
      setMeetups((prev) => {
        if (evt.type === "update") return prev.map((m) => (m.id === msg.id ? msg : m));
        return prev.some((m) => m.id === msg.id) ? prev : [...prev, msg];
      });
    });
    return unsubscribe;
  }, [crew?.id]);

  const toggleCat = (key) =>
    setActiveCats((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const handleBuddyLocations = useCallback((locs, focusLoc) => {
    setBuddyLocations(locs || []);
    if (!focusLoc) return;
    setFocus({ lat: focusLoc.lat, lng: focusLoc.lng, id: focusLoc.id });
    // Tapping a buddy also makes them the compass destination, so switching
    // between the map and the compass keeps the same person selected.
    setNavTarget({
      kind: "buddy",
      id: focusLoc.id,
      userId: focusLoc.user_id || focusLoc.created_by_id,
      name: focusLoc.user_name,
      lat: focusLoc.lat,
      lng: focusLoc.lng,
      updatedAt: focusLoc.updated_date,
    });
  }, []);

  // Pins dropped off-grid are uploaded as soon as the phone has a connection again.
  const syncPendingPins = useCallback(async () => {
    if (!crew?.id || !navigator.onLine) return;
    const created = await flushPendingPins(crew.id, async (entry) => {
      const { data } = await base44.functions.invoke("crewMap", {
        action: "add_pin",
        crew_id: crew.id,
        type: entry.type,
        label: entry.label,
        ...(typeof entry.x === "number"
          ? { x: entry.x, y: entry.y }
          : { lat: entry.lat, lng: entry.lng }),
      });
      return data.pin;
    });
    if (created.length) {
      setCrewPins((prev) => [
        ...prev.filter((pin) => !pin.pending),
        ...created,
        ...readPendingPins(crew.id),
      ]);
      toast({
        title: `${created.length} offline pin${created.length > 1 ? "s" : ""} synced`,
        description: "Your crew can see them now.",
      });
    }
  }, [crew?.id, toast]);

  useEffect(() => {
    if (!crew?.id) return undefined;
    syncPendingPins();
    const onOnline = () => syncPendingPins();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [crew?.id, syncPendingPins]);

  // A pin is stored wherever it was dropped: relative to the map image (x/y) when
  // the event has its own published map, or as real coordinates on the street map.
  const keepOffGrid = (payload) => {
    const queued = queuePin(crew.id, payload);
    setCrewPins((prev) => [...prev, queued]);
    setSelectedPinId(queued.id);
    setDraftLabel("");
    toast({
      title: "Saved on this device",
      description: "PENDING — it uploads as soon as you're back online.",
    });
  };

  const dropPin = async (coords, description) => {
    if (!crew || !event) return;
    setPlacing(false);
    const payload = { type: draftType, label: draftLabel.trim() || venueLabel(draftType), ...coords };

    // No connection: the pin waits on this device and is shown as PENDING.
    if (!navigator.onLine) {
      keepOffGrid(payload);
      return;
    }

    try {
      // The server confirms this person is really in the crew, and copies the member
      // list from the crew record, before the pin exists.
      const { data } = await base44.functions.invoke("crewMap", {
        action: "add_pin",
        crew_id: crew.id,
        ...payload,
      });
      const created = data.pin;
      setCrewPins((prev) => [...prev, created]);
      setSelectedPinId(created.id);
      setDraftLabel("");
      if (typeof coords.lat === "number") setFocus({ lat: coords.lat, lng: coords.lng, id: created.id });
      toast({ title: "Pin dropped 📍", description });
    } catch (e) {
      if (!navigator.onLine) {
        keepOffGrid(payload);
        return;
      }
      toast({ title: "Couldn't drop the pin", description: e.message, variant: "destructive" });
    }
  };

  // Moving a pin, or saving a new label and category on it.
  const movePin = async (coords) => {
    const pin = movingPin;
    setMovingPin(null);
    if (!pin) return;
    if (!navigator.onLine) {
      toast({
        title: "You're offline",
        description: "Moving a pin needs a connection.",
        variant: "destructive",
      });
      return;
    }
    try {
      const { data } = await base44.functions.invoke("crewMap", {
        action: "update_pin",
        crew_id: crew.id,
        pin_id: pin.id,
        ...coords,
      });
      setCrewPins((prev) => prev.map((item) => (item.id === pin.id ? data.pin : item)));
      toast({ title: "Pin moved 📍" });
    } catch (e) {
      toast({ title: "Couldn't move the pin", description: e.message, variant: "destructive" });
    }
  };

  const handleSaveEdit = async (patch) => {
    const pin = editingPin;
    setEditingPin(null);
    if (!pin) return;
    if (pin.pending) {
      toast({ title: "Still pending", description: "This pin uploads before it can be edited." });
      return;
    }
    try {
      const { data } = await base44.functions.invoke("crewMap", {
        action: "update_pin",
        crew_id: crew.id,
        pin_id: pin.id,
        ...patch,
      });
      setCrewPins((prev) => prev.map((item) => (item.id === pin.id ? data.pin : item)));
      toast({ title: "Pin updated" });
    } catch (e) {
      toast({ title: "Couldn't update the pin", description: e.message, variant: "destructive" });
    }
  };

  const handlePlacePin = (x, y) =>
    movingPin ? movePin({ x, y }) : dropPin({ x, y }, "Your crew sees it on the map.");
  const handlePlaceStreetPin = (lat, lng) =>
    movingPin ? movePin({ lat, lng }) : dropPin({ lat, lng }, "Your crew sees it at this location.");

  const handleDeletePin = async (pin) => {
    if (pin.pending) {
      const clientId = clientIdOf(pin.id);
      if (clientId) dropPendingPin(clientId);
      setCrewPins((prev) => prev.filter((item) => item.id !== pin.id));
      if (selectedPinId === pin.id) setSelectedPinId(null);
      toast({ title: "Pending pin discarded" });
      return;
    }
    try {
      await base44.functions.invoke("crewMap", { action: "delete_pin", crew_id: crew.id, pin_id: pin.id });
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

  // Which detailed map is shown: once an admin has confirmed the venue's map
  // describes that venue, it is the default for every event held there, so the
  // whole calendar opens on one verified floor plan. Until then the event's own
  // published map is used, and a venue map found for the venue is still shared
  // with events that have no map of their own.
  // Which detailed map is shown: once an admin has confirmed that the venue's map
  // describes that venue, it is the default for every event held there, so the whole
  // calendar opens on one verified floor plan instead of a copy per event. Two maps
  // still take precedence: an event's own published map until the venue's is
  // confirmed, and a festival-style site map, which describes that event's grounds
  // rather than the venue's building.
  const venueMapVerified = venue?.verification_status === "verified" && !!venue?.map_image_url;
  const eventSiteMap = event.map_type === "site_map" && !!event.floor_plan_image_url;
  // An event map an admin has approved describes that event and outranks the
  // venue's shared plan, which may not cover this night's layout.
  const eventVerifiedMap = !!event.map_verified && !!event.floor_plan_image_url;
  const usingVenueMap = venueMapVerified && !eventSiteMap && !eventVerifiedMap;
  const floorSrc = usingVenueMap
    ? venue.map_image_url
    : event.floor_plan_image_url || venue?.map_image_url || null;
  const hasFloorPlan = !!floorSrc;
  const currentView = floorFailed ? "street" : view;
  const hasCoords = typeof event.lat === "number" && typeof event.lng === "number";
  const directions = mapsUrl(event);
  const floorPins = crewPins.filter((pin) => typeof pin.x === "number" && typeof pin.y === "number");
  const streetPins = crewPins.filter((pin) => typeof pin.lat === "number" && typeof pin.lng === "number");
  // A point marked on a map image is only drawn while that same image is on
  // screen, so it can never appear on a map it does not describe.
  const mapMeetups = meetups.filter(
    (m) =>
      typeof m.meetup_x === "number" &&
      typeof m.meetup_y === "number" &&
      (!m.meetup_map_src || m.meetup_map_src === floorSrc)
  );
  const geoMeetups = meetups.filter((m) => typeof m.meetup_lat === "number" && typeof m.meetup_lng === "number");
  const filteredPoints = venuePoints.filter((point) => activeCats.includes(point.type));
  // Meetup points go into the crew chat, so they follow the same closing time.
  const sharingClosed = isChatClosed(crew?.event_date || event.date);
  const activeBuddies = sharingClosed ? [] : buddyLocations;

  const selectStreetPin = (pinId) => {
    setSelectedPinId(pinId);
    const pin = streetPins.find((item) => item.id === pinId);
    if (!pin) return;
    setFocus({ lat: pin.lat, lng: pin.lng, id: pin.id });
    setNavTarget({
      kind: "pin",
      id: pin.id,
      name: pin.label || "Meetup pin",
      lat: pin.lat,
      lng: pin.lng,
    });
  };

  // A meetup point is placed in two steps: tap the spot on the map, then add the
  // title, the description and the reference photo. The position is only ever the
  // spot the member tapped, and a point with no map is shared as text and photo.
  const startMeetupPin = () => {
    if (!crew) return;
    setPlacing(false);
    setMovingPin(null);
    setMeetupArmed(true);
    setNavView("map");
  };

  const placeMeetupOnMap = (x, y) => {
    setMeetupArmed(false);
    setComposer({ open: true, title: "", position: { kind: "map", x, y, src: floorSrc } });
  };

  const placeMeetupOnStreet = (lat, lng) => {
    setMeetupArmed(false);
    setComposer({ open: true, title: "", position: { kind: "geo", lat, lng } });
  };

  const shareMeetup = async ({ title, description, file }) => {
    if (!crew) return;
    setMeetupSending(true);
    try {
      const payload = { action: "send", crew_id: crew.id, type: "meetup", title, text: description };
      if (composer.position?.kind === "map") {
        payload.x = composer.position.x;
        payload.y = composer.position.y;
        payload.map_src = composer.position.src || "";
      }
      if (composer.position?.kind === "geo") {
        payload.lat = composer.position.lat;
        payload.lng = composer.position.lng;
      }
      if (file) payload.file = file;
      // The server confirms crew membership, uploads the photo itself and writes
      // the member list before the point exists.
      const { data } = await base44.functions.invoke("crewChat", payload);
      const created = data?.message;
      if (created) {
        setMeetups((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      }
      setComposer({ open: false, title: "", position: null });
      toast({ title: "Meetup point shared 📍", description: "It's in your crew chat now." });
    } catch (e) {
      toast({
        title: "Couldn't share your meetup point",
        description: e?.response?.data?.error || e.message,
        variant: "destructive",
      });
    } finally {
      setMeetupSending(false);
    }
  };

  const showMeetupOnMap = (point) => {
    setViewingMeetup(null);
    setNavView("map");
    if (typeof point.meetup_x === "number" && hasFloorPlan) setView("floor");
    if (typeof point.meetup_lat === "number") {
      setView("street");
      setFocus({ lat: point.meetup_lat, lng: point.meetup_lng, id: point.id });
    }
  };

  return (
    <div className="px-3 pt-12 pb-6">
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
        </div>
      </div>

      {/* This event's own published map, or the street map of its venue */}
      {hasFloorPlan && (
        <div className="flex gap-2 mb-4">
          <Button
            size="sm"
            variant={currentView === "floor" ? "default" : "secondary"}
            onClick={() => setView("floor")}
          >
            <ImageIcon className="w-4 h-4 mr-1.5" />
            {usingVenueMap
              ? venue?.map_type === "site_map"
                ? "Festival Site Map"
                : "Venue Floor Plan"
              : "Event Map"}
          </Button>
          <Button
            size="sm"
            variant={currentView === "street" ? "default" : "secondary"}
            onClick={() => setView("street")}
          >
            <MapIcon className="w-4 h-4 mr-1.5" />
            Venue Location Map
          </Button>
        </div>
      )}

      {/* Meetup points lead, with the map and compass beside them */}
      <div className="flex items-center gap-2 mb-3">
        <div className="flex rounded-full bg-secondary p-1 shrink-0">
          <button
            type="button"
            onClick={() => setNavView("meetup")}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              navView === "meetup" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            Meetup
          </button>
          {(hasCoords || hasFloorPlan) && (
            <button
              type="button"
              onClick={() => setNavView("map")}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                navView === "map" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Map
            </button>
          )}
          {crew && (
            <button
              type="button"
              onClick={() => setNavView("compass")}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                navView === "compass" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Compass
            </button>
          )}
        </div>

        {crew && navTarget ? (
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs min-w-0">
            <Navigation className="w-3 h-3 text-primary shrink-0" />
            <span className="truncate">{navTarget.name}</span>
            <button type="button" onClick={() => setNavTarget(null)} aria-label="Clear destination">
              <X className="w-3 h-3 text-muted-foreground" />
            </button>
          </span>
        ) : navView !== "meetup" ? (
          <span className="text-[11px] text-muted-foreground">
            Tap a buddy or a pin to navigate
          </span>
        ) : null}
      </div>

      {navView === "map" && crew && (hasCoords || hasFloorPlan) && (
        <Button
          size="lg"
          onClick={startMeetupPin}
          className="w-full mb-3 min-h-[52px] gradient-primary text-white border-0 font-bold"
        >
          <MapPin className="w-4 h-4 mr-2" />
          CREATE MEETUP POINT
        </Button>
      )}

      {navView === "meetup" ? (
        <MeetupPointsPanel
          event={event}
          crew={crew}
          user={user}
          closed={sharingClosed}
          mapAvailable={hasCoords || hasFloorPlan}
          onCreateOnMap={startMeetupPin}
          onCompose={({ title }) => setComposer({ open: true, title, position: null })}
          onEventUpdated={(points) => setEvent((prev) => ({ ...prev, meetup_points: points }))}
        />
      ) : navView === "compass" ? (
        <CompassView
          crew={crew}
          target={navTarget}
          locations={buddyLocations}
          onPosition={setMyPosition}
          onSwitchToMap={() => setNavView("map")}
        />
      ) : !hasCoords && !hasFloorPlan ? null : currentView === "floor" && hasFloorPlan ? (
        <>
          <FloorPlanViewer
            src={floorSrc}
            alt={`${event.title} map at ${event.venue}`}
            pins={floorPins}
            markers={venueMarkers}
            meetups={mapMeetups}
            onSelectMeetup={setViewingMeetup}
            selectedPinId={selectedPinId}
            onSelectPin={setSelectedPinId}
            placing={placing || !!movingPin || meetupArmed}
            placingLabel={
              meetupArmed
                ? "Tap where you are standing"
                : movingPin
                ? "Tap the map to move this pin"
                : undefined
            }
            onPlace={meetupArmed ? placeMeetupOnMap : handlePlacePin}
            onCancelPlacing={() => {
              setMeetupArmed(false);
              setPlacing(false);
            }}
            onFailure={() => {
              // A map that will not load is never left on screen as a broken image:
              // the venue's location map takes over and the reason is logged.
              console.error("[RaveUp] event map failed to load", {
                event_id: event.id,
                venue: event.venue,
                src: floorSrc,
              });
              setFloorFailed(true);
            }}
          />

          <CrewMapPanel
            mapKind="floor"
            pins={floorPins}
            selectedPinId={selectedPinId}
            onSelect={setSelectedPinId}
            onEdit={setEditingPin}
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
      ) : !hasCoords ? null : (
        <>
          {(placing || movingPin || meetupArmed) && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-primary px-3 py-2 text-primary-foreground">
              <span className="text-xs font-medium">
                {meetupArmed
                  ? "Tap where you are standing on the map"
                  : movingPin
                  ? "Tap the map to move this pin"
                  : "Tap the map to drop your pin"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPlacing(false);
                  setMovingPin(null);
                  setMeetupArmed(false);
                }}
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
                  icon={
                    pin.user_avatar
                      ? characterIcon(pin.user_avatar, { isSelf: (pin.user_id || pin.created_by_id) === user?.id })
                      : pin.type === "meeting"
                      ? meetupIcon
                      : venueIcon(pin.type)
                  }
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

              {/* Meetup points shared in the crew chat */}
              {geoMeetups.map((point) => (
                <Marker
                  key={point.id}
                  position={[point.meetup_lat, point.meetup_lng]}
                  icon={meetupIcon}
                  zIndexOffset={500}
                  eventHandlers={{ click: () => setViewingMeetup(point) }}
                >
                  <Popup>
                    <div style={{ color: "#333", minWidth: "140px" }}>
                      <strong>{point.meetup_title || "Meetup point"}</strong>
                      <div style={{ fontSize: "11px", color: "#888" }}>
                        {point.user_name ? `${point.user_name} · meetup point` : "Meetup point"}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}

              {/* This device's own GPS position, once the user allows it */}
              {myPosition && (
                <Marker position={[myPosition.lat, myPosition.lng]} icon={myLocationIcon} zIndexOffset={700}>
                  <Popup>
                    <div style={{ color: "#333" }}>Your position</div>
                  </Popup>
                </Marker>
              )}

              {/* Crew members who are sharing their location right now */}
              {activeBuddies.map((loc) => (
                <Marker
                  key={loc.id}
                  position={[loc.lat, loc.lng]}
                  icon={characterIcon(loc.avatar, { isSelf: (loc.user_id || loc.created_by_id) === user?.id })}
                  zIndexOffset={600}
                >
                  <Popup>
                    <div style={{ color: "#333" }}>{loc.user_name}</div>
                  </Popup>
                </Marker>
              ))}

              <MapClickHandler
                armed={placing || !!movingPin || meetupArmed}
                onPlace={meetupArmed ? placeMeetupOnStreet : handlePlaceStreetPin}
              />
              <MapFocus target={focus} />
            </MapContainer>
          </div>

          {/* The legend lists the venue's verified places. A venue that has none
              shows no legend at all, rather than an empty notice under the map. */}
          {venuePoints.length > 0 && (
            <VenuePointsLegend
              points={venuePoints}
              activeCats={activeCats}
              onToggle={toggleCat}
              onFocus={setFocus}
              selectedId={focus?.id}
            />
          )}

          <CrewMapPanel
            mapKind="street"
            pins={streetPins}
            selectedPinId={selectedPinId}
            onSelect={selectStreetPin}
            onEdit={setEditingPin}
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

      {/* Optional, consent-based location sharing within the crew */}
      {crew && hasCoords && (
        <div className="mt-4">
          <FindMyBuddy
            crew={crew}
            event={event}
            user={user}
            onLocationsChange={handleBuddyLocations}
            onMyPositionChange={setMyPosition}
          />
        </div>
      )}

      <PinEditDialog
        pin={editingPin}
        onClose={() => setEditingPin(null)}
        onSave={handleSaveEdit}
        onMove={() => {
          setMovingPin(editingPin);
          setEditingPin(null);
        }}
        onDelete={() => {
          const pin = editingPin;
          setEditingPin(null);
          if (pin) handleDeletePin(pin);
        }}
      />

      <MeetupPointDialog
        open={composer.open}
        onClose={() => setComposer({ open: false, title: "", position: null })}
        crewName={crew?.name}
        initialTitle={composer.title}
        position={composer.position}
        sending={meetupSending}
        onSend={shareMeetup}
      />

      <MeetupPointSheet
        open={!!viewingMeetup}
        msg={viewingMeetup}
        crew={crew}
        user={user}
        onClose={() => setViewingMeetup(null)}
        onShowOnMap={showMeetupOnMap}
        onChanged={(updated) => {
          if (!updated) {
            setMeetups((prev) => prev.filter((m) => m.id !== viewingMeetup?.id));
            setViewingMeetup(null);
            return;
          }
          setMeetups((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          setViewingMeetup(updated);
        }}
      />
    </div>
  );
}