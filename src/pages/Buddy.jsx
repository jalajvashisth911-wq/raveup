import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Compass, LocateFixed, Map as MapIcon, Navigation, Users, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import BuddyCrewPicker from "@/components/buddy/BuddyCrewPicker";
import BuddyMap from "@/components/buddy/BuddyMap";
import CrewMapPanel from "@/components/map/CrewMapPanel";
import PinEditDialog from "@/components/map/PinEditDialog";
import CompassView from "@/components/map/CompassView";
import StandaloneCompass from "@/components/compass/StandaloneCompass";
import FindMyBuddy from "@/components/map/FindMyBuddy";
import { venueLabel } from "@/components/map/venueIcons";
import { isChatClosed } from "@/lib/crewLock";

// BUDDY — the permanent Find My Buddy screen.
//
// It reuses the app's existing buddy features rather than re-implementing them:
// positions come from the crew location records the server already gates, the
// sharing controls are the same component a crew map uses, and the compass is
// the same real-sensor compass. What it adds is a home: pick a crew, see who is
// sharing, drop a meetup pin, and navigate without hunting for an event map.
//
// Nothing here starts location sharing on its own: sharing is always a tap, and
// a position is only visible to the crew it belongs to.
export default function Buddy() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [entries, setEntries] = useState([]);
  const [crewId, setCrewId] = useState(searchParams.get("crew") || "");
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("map");
  const [target, setTarget] = useState(null);
  const [pins, setPins] = useState([]);
  const [locations, setLocations] = useState([]);
  const [myPosition, setMyPosition] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [movingPin, setMovingPin] = useState(null);
  const [draftType, setDraftType] = useState("meeting");
  const [draftLabel, setDraftLabel] = useState("");
  const [selectedPinId, setSelectedPinId] = useState(null);
  const [editingPin, setEditingPin] = useState(null);
  const [focus, setFocus] = useState(null);
  const [compassOpen, setCompassOpen] = useState(false);
  // Set when the crew side could not be read (offline, or no crew data). The
  // compass above is unaffected by this and keeps working either way.
  const [crewUnavailable, setCrewUnavailable] = useState(false);

  // Only crews this account was accepted into are listed — those are the only
  // places where it is allowed to see anyone's position.
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!user) {
        setLoading(false);
        return;
      }
      try {
        const mem = await base44.entities.CrewMembership.filter(
          { $or: [{ user_id: user.id }, { created_by_id: user.id }], status: "accepted" },
          { sort: "-created_date", limit: 20 }
        );
        const crewIds = [...new Set((mem.items || []).map((m) => m.crew_id).filter(Boolean))];
        if (!crewIds.length) {
          if (active) setEntries([]);
          return;
        }
        const crews = (await base44.entities.Crew.filter({ id: { $in: crewIds } }, { limit: 20 })).items || [];
        const eventIds = [...new Set(crews.map((c) => c.event_id).filter(Boolean))];
        const events = eventIds.length
          ? (await base44.entities.Event.filter({ id: { $in: eventIds } }, { limit: 20 })).items || []
          : [];
        const byEvent = new Map(events.map((e) => [e.id, e]));
        if (!active) return;
        setEntries(crews.map((crew) => ({ crew, event: byEvent.get(crew.event_id) || null })));
        setCrewId((current) => current || crews[0]?.id || "");
        setCrewUnavailable(false);
      } catch {
        // Offline or unreadable: the crew section says so; the compass still works.
        if (active) setCrewUnavailable(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user?.id]);

  // The crew's own meetup pins, live, for the crew currently in view.
  useEffect(() => {
    if (!crewId) {
      setPins([]);
      return undefined;
    }
    let active = true;
    const load = async () => {
      try {
        const res = await base44.entities.CrewMapPin.filter({ crew_id: crewId }, { limit: 200 });
        if (active) setPins(res.items || []);
      } catch {
        /* offline, or no longer in this crew */
      }
    };
    load();
    const unsubscribe = base44.entities.CrewMapPin.subscribe(() => load());
    return () => {
      active = false;
      unsubscribe();
    };
  }, [crewId]);

  const selected = entries.find((entry) => entry.crew.id === crewId) || null;
  const crew = selected?.crew || null;
  const event = selected?.event || null;
  const eventDate = event?.date || crew?.event_date || null;
  const sharingClosed = eventDate ? isChatClosed(eventDate) : false;
  const streetPins = pins.filter((pin) => typeof pin.lat === "number" && typeof pin.lng === "number");
  const buddies = sharingClosed ? [] : locations;
  const center =
    event && typeof event.lat === "number" && typeof event.lng === "number"
      ? [event.lat, event.lng]
      : myPosition
      ? [myPosition.lat, myPosition.lng]
      : null;

  const handleLocations = useCallback((locs, focusLoc) => {
    setLocations(locs || []);
    if (!focusLoc) return;
    setFocus({ lat: focusLoc.lat, lng: focusLoc.lng, id: focusLoc.id });
    // Picking a buddy also makes them the compass destination, so switching
    // between the map and the compass keeps the same person selected.
    setTarget({
      kind: "buddy",
      id: focusLoc.id,
      userId: focusLoc.user_id || focusLoc.created_by_id,
      name: focusLoc.user_name || "Crew member",
      lat: focusLoc.lat,
      lng: focusLoc.lng,
      updatedAt: focusLoc.updated_date,
    });
  }, []);

  const selectPin = (pin) => {
    setSelectedPinId(pin.id);
    setFocus({ lat: pin.lat, lng: pin.lng, id: pin.id });
    setTarget({
      kind: "pin",
      id: pin.id,
      name: pin.label || venueLabel(pin.type),
      lat: pin.lat,
      lng: pin.lng,
    });
  };

  // Placing yourself on the map is the one thing here that needs GPS, so it only
  // happens when the person taps for it. The compass never touches this.
  const locateMe = () => {
    if (!navigator.geolocation) {
      toast({ title: "This browser doesn't expose GPS to the app.", variant: "destructive" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setMyPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => toast({
        title: "Location permission needed",
        description: "Allow location access to place yourself on the map.",
        variant: "destructive",
      }),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  // The compass is its own tool: it opens in full screen and needs no crew, no
  // target, no GPS and no location permission — just the phone's sensor.

  const pinPayload = (label) => ({
    type: draftType,
    label: draftLabel.trim() || label,
  });

  const dropPin = async (lat, lng) => {
    if (!crew) return;
    setPlacing(false);
    if (!navigator.onLine) {
      toast({
        title: "You're offline",
        description: "A new meetup pin needs a connection.",
        variant: "destructive",
      });
      return;
    }
    try {
      const { data } = await base44.functions.invoke("crewMap", {
        action: "add_pin",
        crew_id: crew.id,
        ...pinPayload(venueLabel(draftType)),
        lat,
        lng,
      });
      setDraftLabel("");
      if (data?.pin) {
        setPins((prev) => [...prev, data.pin]);
        selectPin(data.pin);
      }
      toast({ title: "Meetup pin dropped 📍", description: "Your whole crew can see it." });
    } catch (e) {
      toast({ title: "Couldn't drop the pin", description: e.message, variant: "destructive" });
    }
  };

  const movePin = async (lat, lng) => {
    const pin = movingPin;
    setMovingPin(null);
    if (!pin || !crew) return;
    try {
      const { data } = await base44.functions.invoke("crewMap", {
        action: "update_pin",
        crew_id: crew.id,
        pin_id: pin.id,
        lat,
        lng,
      });
      setPins((prev) => prev.map((item) => (item.id === pin.id ? data.pin : item)));
      if (data?.pin) selectPin(data.pin);
      toast({ title: "Meetup pin moved 📍" });
    } catch (e) {
      toast({ title: "Couldn't move the pin", description: e.message, variant: "destructive" });
    }
  };

  const saveEdit = async (patch) => {
    const pin = editingPin;
    setEditingPin(null);
    if (!pin || !crew) return;
    try {
      const { data } = await base44.functions.invoke("crewMap", {
        action: "update_pin",
        crew_id: crew.id,
        pin_id: pin.id,
        ...patch,
      });
      setPins((prev) => prev.map((item) => (item.id === pin.id ? data.pin : item)));
      toast({ title: "Meetup pin updated" });
    } catch (e) {
      toast({ title: "Couldn't update the pin", description: e.message, variant: "destructive" });
    }
  };

  const removePin = async (pin) => {
    if (!pin || !crew) return;
    try {
      await base44.functions.invoke("crewMap", {
        action: "delete_pin",
        crew_id: crew.id,
        pin_id: pin.id,
      });
      setPins((prev) => prev.filter((item) => item.id !== pin.id));
      if (selectedPinId === pin.id) setSelectedPinId(null);
      if (target?.id === pin.id) setTarget(null);
      toast({ title: "Meetup pin removed" });
    } catch (e) {
      toast({ title: "Couldn't remove the pin", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="px-3 pt-6 pb-6">
      <div className="mb-4">
        <h1 className="font-heading text-2xl font-bold flex items-center gap-2">
          <Compass className="w-6 h-6 text-primary" />
          Buddy
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Your compass works on its own. Crew maps, pins and finding your buddies sit below it.
        </p>
      </div>

      {/* The compass is its own tool, so it lives outside every crew branch: it is
          here while crews load, when there is no crew at all, and offline. */}
      <div className="mb-4 rounded-2xl bg-card border border-border/50 p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">Compass</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Works offline, with or without a crew. No GPS and no location permission.
            </p>
          </div>
        </div>
        <Button
          onClick={() => setCompassOpen(true)}
          className="w-full mt-3 gradient-primary text-white border-0"
        >
          <Compass className="w-4 h-4 mr-2" />
          Open compass
        </Button>
      </div>

      <h2 className="font-heading text-sm font-semibold mb-2">Crew map and buddies</h2>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : !entries.length ? (
        <div className="text-center py-12 rounded-2xl bg-card border border-border/50">
          <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">
            {crewUnavailable
              ? "Your crews couldn't be loaded right now. The compass above still works offline."
              : "Buddies live inside a crew. Join one to share where you are and navigate to each other."}
          </p>
          {!crewUnavailable && (
            <Link to="/crew?tab=find">
              <Button className="gradient-primary text-white border-0">Find a Crew</Button>
            </Link>
          )}
        </div>
      ) : (
        <>
          <BuddyCrewPicker
            entries={entries}
            crewId={crewId}
            onSelect={(id) => {
              setCrewId(id);
              setTarget(null);
              setSelectedPinId(null);
              setFocus(null);
              setLocations([]);
            }}
          />

          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <div className="flex rounded-full bg-secondary p-1 shrink-0">
              <button
                type="button"
                onClick={() => setView("map")}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
                  view === "map" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                )}
              >
                Map
              </button>
              <button
                type="button"
                onClick={() => setView("compass")}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
                  view === "compass" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                )}
              >
                Navigate
              </button>
            </div>

            {target ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs min-w-0">
                <Navigation className="w-3 h-3 text-primary shrink-0" />
                <span className="truncate">{target.name}</span>
                <button type="button" onClick={() => setTarget(null)} aria-label="Clear destination">
                  <X className="w-3 h-3 text-muted-foreground" />
                </button>
              </span>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                Tap a buddy or a pin to navigate
              </span>
            )}

            <Button size="sm" variant="ghost" className="ml-auto" onClick={locateMe}>
              <LocateFixed className="w-3.5 h-3.5 mr-1.5" />
              My location
            </Button>
            <Button
              size="sm"
              className="gradient-primary text-white border-0"
              onClick={() => setCompassOpen(true)}
            >
              <Compass className="w-3.5 h-3.5 mr-1.5" />
              Compass
            </Button>
          </div>

          {view === "compass" ? (
            <CompassView
              crew={crew}
              target={target}
              locations={locations}
              onPosition={setMyPosition}
              onSwitchToMap={() => setView("map")}
            />
          ) : center ? (
            <>
              <BuddyMap
                key={crew?.id}
                center={center}
                myPosition={myPosition}
                buddies={buddies}
                pins={streetPins}
                selectedPinId={selectedPinId}
                onSelectPin={selectPin}
                placing={placing || !!movingPin}
                onPlace={(lat, lng) => (movingPin ? movePin(lat, lng) : dropPin(lat, lng))}
                focus={focus}
                currentUserId={user?.id}
              />

              {(placing || movingPin) && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-primary px-3 py-2 text-primary-foreground">
                  <span className="text-xs font-medium">
                    {movingPin ? "Tap the map to move this pin" : "Tap the map to drop your pin"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPlacing(false);
                      setMovingPin(null);
                    }}
                    aria-label="Cancel"
                    className="p-1 rounded-full hover:bg-black/20"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <CrewMapPanel
                mapKind="street"
                pins={streetPins}
                selectedPinId={selectedPinId}
                onSelect={(pinId) => {
                  const pin = streetPins.find((item) => item.id === pinId);
                  if (pin) selectPin(pin);
                }}
                onEdit={setEditingPin}
                onDelete={removePin}
                canPin={!!crew && !sharingClosed}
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
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
              <p className="text-sm font-semibold text-amber-200">No map position for this crew yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                This crew's event has no verified venue position. Tap “My location” to place yourself,
                or open the event to check its address.
              </p>
            </div>
          )}

          <div className="mt-4">
            <FindMyBuddy
              crew={crew}
              event={event || { date: eventDate }}
              user={user}
              onLocationsChange={handleLocations}
              onMyPositionChange={setMyPosition}
            />
          </div>

          <p className="text-[11px] text-muted-foreground mt-3 flex items-center gap-1.5">
            <MapIcon className="w-3 h-3" />
            LIVE and LAST KNOWN come from the crew's own shared positions. Nothing is shared
            until you turn sharing on, and you can stop it at any time.
          </p>
        </>
      )}

      <PinEditDialog
        pin={editingPin}
        onClose={() => setEditingPin(null)}
        onSave={saveEdit}
        onMove={() => {
          setMovingPin(editingPin);
          setEditingPin(null);
        }}
        onDelete={() => {
          const pin = editingPin;
          setEditingPin(null);
          if (pin) removePin(pin);
        }}
      />

      {compassOpen && <StandaloneCompass onClose={() => setCompassOpen(false)} />}
    </div>
  );
}