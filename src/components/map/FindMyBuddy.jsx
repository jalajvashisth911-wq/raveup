import { useEffect, useMemo, useRef, useState } from "react";
import { LocateFixed, Navigation, NavigationOff, Users, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { isChatClosed } from "@/lib/crewLock";
import { formatAge } from "@/lib/geo";
import useCrewLocations from "@/hooks/useCrewLocations";
import useLocationPublisher from "@/hooks/useLocationPublisher";
import BuddyRow from "@/components/map/BuddyRow";

// Explicit, revocable crew location sharing ("Find My Buddy").
//
// OFF by default and started by a tap. While it is on, the device sends its real
// GPS position every 15 seconds or after moving 20 m. Only members of this crew
// can read those positions — the server checks that on every write — and sharing
// stops when the user taps stop, leaves the crew, or the event is over.
export default function FindMyBuddy({ crew, event, user, onLocationsChange, onMyPositionChange }) {
  const { toast } = useToast();
  const [sharing, setSharing] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const resumedRef = useRef(false);

  const { locations, loaded, refresh } = useCrewLocations(crew?.id);
  const { position, error, lastSentAt, locateOnce } = useLocationPublisher({
    crewId: crew?.id,
    sharing,
    onPublished: refresh,
  });

  const sharingClosed = event?.date ? isChatClosed(event.date) : false;
  const myLocation = locations.find((loc) => (loc.user_id || loc.created_by_id) === user?.id);
  const activeLocations = useMemo(() => (sharingClosed ? [] : locations), [sharingClosed, locations]);
  const buddies = activeLocations.filter((loc) => (loc.user_id || loc.created_by_id) !== user?.id);

  // If a person was already sharing before they reopened the app, keep sharing
  // rather than leaving a stale position behind.
  useEffect(() => {
    if (resumedRef.current || !loaded) return;
    resumedRef.current = true;
    if (myLocation) setSharing(true);
  }, [loaded, myLocation]);

  // Hand the positions to the compass and this device's own fix to the screen.
  // No map is drawn for Find My Buddy.
  useEffect(() => {
    onLocationsChange?.(activeLocations);
  }, [activeLocations, onLocationsChange]);
  useEffect(() => {
    onMyPositionChange?.(position);
  }, [position, onMyPositionChange]);

  // A buddy's "last update" has to age on screen, and the connection state has to
  // follow the phone, not a snapshot taken when the page opened.
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      clearInterval(timer);
    };
  }, []);

  const handleStart = async () => {
    const coords = await locateOnce();
    if (!coords) return;
    setSharing(true);
    toast({ title: "Sharing your location with your crew 📍" });
  };

  const handleStop = async () => {
    setStopping(true);
    try {
      await base44.functions.invoke("crewMap", { action: "stop_sharing", crew_id: crew.id });
      setSharing(false);
      setSelectedId(null);
      await refresh();
      toast({ title: "Location sharing stopped" });
    } catch {
      toast({ title: "Couldn't stop sharing", variant: "destructive" });
    } finally {
      setStopping(false);
    }
  };

  const focusBuddy = (loc) => {
    setSelectedId(loc.id);
    onLocationsChange?.(activeLocations, loc);
  };

  return (
    <div className="mb-4">
      <h2 className="font-heading text-lg font-bold mb-3 flex items-center gap-2">
        <Users className="w-5 h-5 text-accent" />
        Find My Buddy
      </h2>

      {sharingClosed ? (
        <div className="p-4 rounded-xl bg-card border border-border/50 text-center">
          <NavigationOff className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Location sharing has ended for this event.</p>
        </div>
      ) : (
        <>
          {!online && (
            <div className="mb-3 flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-100">
                You're offline. Live sharing needs internet — the last known positions below are still shown.
              </p>
            </div>
          )}

          {sharing ? (
            <Button
              onClick={handleStop}
              disabled={stopping}
              variant="secondary"
              className="w-full border-destructive/30 text-destructive"
            >
              <NavigationOff className="w-4 h-4 mr-2" />
              {stopping ? "Stopping…" : "Stop Sharing My Location"}
            </Button>
          ) : (
            <Button onClick={handleStart} className="w-full gradient-primary text-white border-0">
              <Navigation className="w-4 h-4 mr-2" />
              Share My Location with Crew
            </Button>
          )}

          {error && <p className="text-xs text-destructive mt-2">{error}</p>}

          {sharing && !error && (
            <p className="text-[11px] text-muted-foreground mt-2">
              {lastSentAt
                ? `Last sent ${formatAge(new Date(lastSentAt).toISOString(), now)} · updates every 15 s while the app is open.`
                : "Waiting for a GPS fix…"}
            </p>
          )}

          {!position && buddies.length > 0 && (
            <Button onClick={locateOnce} variant="secondary" size="sm" className="w-full mt-3">
              <LocateFixed className="w-4 h-4 mr-2" />
              Use my location to show distances
            </Button>
          )}

          {activeLocations.length === 0 ? (
            <div className="mt-3 p-4 rounded-xl bg-card border border-border/50 text-center">
              <p className="text-sm text-muted-foreground">Nobody's sharing a location right now.</p>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {[...buddies, ...(myLocation ? [myLocation] : [])].map((loc) => (
                <BuddyRow
                  key={loc.id}
                  location={loc}
                  myPosition={position}
                  now={now}
                  offline={!online || sharingClosed}
                  isSelf={(loc.user_id || loc.created_by_id) === user?.id}
                  selected={selectedId === loc.id}
                  onFocus={() => focusBuddy(loc)}
                />
              ))}
              <p className="text-[11px] text-muted-foreground px-1">
                Only members of this crew can see shared locations, and sharing stops automatically after the event.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}