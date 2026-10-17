import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { getDisplayName } from "@/lib/userUtils";
import { venueLabel } from "@/components/map/venueIcons";
import VenuePointsLegend from "@/components/map/VenuePointsLegend";

const placeKey = (place) => `${place.lat},${place.lng}`;

// The venue's verified places, shown in the event details so a crew can agree on a
// meeting spot before the night starts. Pinning a place drops it on the event map
// for everyone in that crew.
export default function EventVenueLegend({ event }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [points, setPoints] = useState([]);
  const [crew, setCrew] = useState(null);
  const [pins, setPins] = useState([]);
  const [busyKey, setBusyKey] = useState(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const pointRes = await base44.entities.VenuePoint.filter({ event_id: event.id }, { limit: 200 });
      if (!active) return;
      setPoints(pointRes.items);

      if (!user) return;
      const memRes = await base44.entities.CrewMembership.filter(
        { created_by_id: user.id, event_id: event.id, status: "accepted" },
        { limit: 1 }
      );
      const membership = memRes.items[0];
      if (!membership) return;

      const foundCrew = await base44.entities.Crew.get(membership.crew_id).catch(() => null);
      if (!active || !foundCrew) return;
      setCrew(foundCrew);

      const pinRes = await base44.entities.CrewMapPin.filter({ crew_id: foundCrew.id }, { limit: 200 });
      if (active) setPins(pinRes.items);
    };

    load();
    return () => {
      active = false;
    };
  }, [event.id, user]);

  const pinnedKeys = pins
    .filter((pin) => typeof pin.lat === "number" && typeof pin.lng === "number")
    .map((pin) => `${pin.lat},${pin.lng}`);

  const handlePin = async (place) => {
    const key = placeKey(place);
    setBusyKey(key);
    try {
      const created = await base44.entities.CrewMapPin.create({
        crew_id: crew.id,
        event_id: event.id,
        event_title: event.title,
        type: place.type,
        label: place.label || venueLabel(place.type),
        user_name: getDisplayName(user),
        members: crew.member_ids || [],
        lat: place.lat,
        lng: place.lng,
      });
      setPins((prev) => [...prev, created]);
      toast({ title: "Pinned for your crew 📍", description: "It shows on the event map." });
    } catch (e) {
      toast({ title: "Couldn't pin that place", description: e.message, variant: "destructive" });
    } finally {
      setBusyKey(null);
    }
  };

  if (points.length === 0) return null;

  return (
    <VenuePointsLegend
      points={points}
      onPin={handlePin}
      pinnedKeys={pinnedKeys}
      pinningKey={busyKey}
      pinBlocker={crew ? null : "Join a crew for this event to pin a place for them."}
      emptyText="No verified venue markers have been added for this event yet, so there are no places to pin."
    />
  );
}