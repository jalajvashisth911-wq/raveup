import { useState, useEffect, useCallback } from "react";
import { Navigation, NavigationOff, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { isChatClosed } from "@/lib/crewLock";
import { getCharacter } from "@/lib/characters";
import { Image } from "@/components/ui/image";

// Explicit, revocable crew location sharing ("Find My Buddy").
// OFF by default, starts only on tap, scoped to this crew's members via the
// CrewLocation `members` field + RLS, and auto-expires after the event.
export default function FindMyBuddy({ crew, event, user, onLocationsChange }) {
  const { toast } = useToast();
  const [locations, setLocations] = useState([]);
  const [sharing, setSharing] = useState(false);
  const [stopping, setStopping] = useState(false);

  const loadLocations = useCallback(async () => {
    if (!crew) return;
    try {
      const res = await base44.entities.CrewLocation.filter({ crew_id: crew.id }, { limit: 50 });
      setLocations(res.items);
      onLocationsChange?.(res.items);
    } catch (e) {
      /* ignore */
    }
  }, [crew, onLocationsChange]);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const sharingClosed = event?.date ? isChatClosed(event.date) : false;
  const myActive = locations.find((l) => l.created_by_id === user?.id);
  const activeLocations = sharingClosed ? [] : locations;

  const handleShare = () => {
    if (!navigator.geolocation) {
      toast({ title: "Geolocation not supported", variant: "destructive" });
      return;
    }
    setSharing(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const members = crew.member_ids || [];
          // The character they picked travels with the position, so the crew sees
          // a face they recognise instead of a dot.
          const avatar = user?.data?.character_avatar || null;
          const existing = await base44.entities.CrewLocation.filter(
            { crew_id: crew.id, created_by_id: user.id },
            { limit: 1 }
          );
          if (existing.items?.length > 0) {
            await base44.entities.CrewLocation.update(existing.items[0].id, {
              lat: latitude,
              lng: longitude,
              members,
              avatar,
            });
          } else {
            await base44.entities.CrewLocation.create({
              crew_id: crew.id,
              user_name: getDisplayName(user),
              lat: latitude,
              lng: longitude,
              members,
              avatar,
            });
          }
          toast({ title: "Location shared with your crew 📍" });
          loadLocations();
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

  const handleStop = async () => {
    setStopping(true);
    try {
      await base44.entities.CrewLocation.deleteMany({
        crew_id: crew.id,
        created_by_id: user.id,
      });
      toast({ title: "Location sharing stopped" });
      loadLocations();
    } catch (e) {
      toast({ title: "Failed to stop sharing", variant: "destructive" });
    } finally {
      setStopping(false);
    }
  };

  return (
    <div className="mb-4">
      <h2 className="font-heading text-lg font-bold mb-3 flex items-center gap-2">
        <Users className="w-5 h-5 text-accent" />
        Find My Buddy
      </h2>

      {!sharingClosed && (
        <div className="mb-3">
          {myActive ? (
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
            <Button
              onClick={handleShare}
              disabled={sharing}
              className="w-full gradient-primary text-white border-0"
            >
              <Navigation className="w-4 h-4 mr-2" />
              {sharing ? "Sharing…" : "Share My Location with Crew"}
            </Button>
          )}
        </div>
      )}

      {sharingClosed ? (
        <div className="p-4 rounded-xl bg-card border border-border/50 text-center">
          <NavigationOff className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Location sharing has ended for this event.</p>
        </div>
      ) : activeLocations.length === 0 ? (
        <div className="p-4 rounded-xl bg-card border border-border/50 text-center">
          <p className="text-sm text-muted-foreground">Nobody's sharing a location right now.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {activeLocations.map((loc) => (
            <button
              key={loc.id}
              onClick={() => onLocationsChange?.(locations, loc)}
              className="w-full flex items-center gap-3 p-3 rounded-xl bg-card border border-border/50 hover:border-accent/30 transition-colors text-left"
            >
              {getCharacter(loc.avatar) ? (
                <div className="w-9 h-9 rounded-full overflow-hidden border border-accent/40 shrink-0">
                  <Image
                    src={getCharacter(loc.avatar).image}
                    alt={loc.user_name}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
                  <Navigation className="w-4 h-4 text-accent" />
                </div>
              )}
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {loc.user_name}
                  {loc.created_by_id === user?.id && (
                    <span className="text-xs text-muted-foreground ml-1">(you)</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">Sharing now · tap to show them on the map</p>
              </div>
            </button>
          ))}
          <p className="text-[11px] text-muted-foreground px-1">
            Only members of this crew can see shared locations. Sharing stops automatically after the event.
          </p>
        </div>
      )}
    </div>
  );
}