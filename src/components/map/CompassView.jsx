import { useEffect, useMemo } from "react";
import { AlertTriangle, Compass, Map as MapIcon, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  bearingDegrees,
  compassPoint,
  distanceMeters,
  formatAge,
  formatDistance,
  locationStatus,
} from "@/lib/geo";
import { loadLastKnown, saveLastKnown } from "@/lib/lastKnown";
import useDeviceHeading from "@/hooks/useDeviceHeading";
import useOwnPosition from "@/hooks/useOwnPosition";
import CompassDial from "@/components/map/CompassDial";
import OfflineBuddyCard from "@/components/map/OfflineBuddyCard";

// Real navigation to a buddy or a meetup pin.
//
// Two angles are shown and they are not the same thing:
//   • the target bearing — the geographic direction from you to the destination;
//   • the device heading — which way the phone is actually pointing, from its
//     compass sensor.
// The arrow turns by the difference between them, so it points at the
// destination when the phone is held flat and level. With no sensor the dial
// stays north-up and the arrow still shows the true bearing.
export default function CompassView({ crew, target, locations = [], onPosition, onSwitchToMap }) {
  const { position, error: gpsError } = useOwnPosition(true);
  const { heading, accuracy, permission, supported, requestAccess } = useDeviceHeading({ active: true });

  useEffect(() => {
    if (position) onPosition?.(position);
  }, [position, onPosition]);

  // Keep the last known positions so the compass works with no signal.
  useEffect(() => {
    saveLastKnown(crew?.id, locations);
  }, [crew?.id, locations]);

  const resolved = useMemo(() => {
    if (!target) return null;
    if (target.kind === "buddy") {
      const live = locations.find((loc) => (loc.user_id || loc.created_by_id) === target.userId);
      if (live) return { lat: live.lat, lng: live.lng, updatedAt: live.updated_date };
      const cached = loadLastKnown(crew?.id).find((loc) => loc.user_id === target.userId);
      if (cached) return { lat: cached.lat, lng: cached.lng, updatedAt: cached.updated_date };
      if (Number.isFinite(target.lat)) {
        return { lat: target.lat, lng: target.lng, updatedAt: target.updatedAt };
      }
      return null;
    }
    if (!Number.isFinite(target.lat) || !Number.isFinite(target.lng)) return null;
    return { lat: target.lat, lng: target.lng, updatedAt: null };
  }, [target, locations, crew?.id]);

  const distance = position && resolved ? distanceMeters(position, resolved) : null;
  const bearing = position && resolved ? bearingDegrees(position, resolved) : null;
  const relative =
    bearing === null ? null : heading === null ? bearing : (bearing - heading + 360) % 360;
  const status = resolved?.updatedAt ? locationStatus({ updated_date: resolved.updatedAt }) : null;

  return (
    <div className="rounded-2xl bg-card border border-border/50 p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Heading to</p>
          <p className="font-heading text-sm font-bold truncate">
            {target ? target.name : "Nothing selected"}
          </p>
        </div>
        {onSwitchToMap && (
          <Button size="sm" variant="secondary" onClick={onSwitchToMap}>
            <MapIcon className="w-3.5 h-3.5 mr-1.5" />
            Map
          </Button>
        )}
      </div>

      {!target ? (
        <p className="text-sm text-muted-foreground py-6 text-center">
          Pick a buddy or a meetup pin to navigate to.
        </p>
      ) : !resolved ? (
        <p className="text-sm text-muted-foreground py-6 text-center">
          No position is known for this destination yet.
        </p>
      ) : (
        <>
          <CompassDial relative={relative} heading={heading} distance={distance} />

          {relative !== null && (
            <p className="text-center text-xs text-muted-foreground mt-3">
              {formatDistance(distance)} away · head {compassPoint(bearing)} ({Math.round(bearing)}°)
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-border/50 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Target bearing</p>
              <p className="font-heading text-sm font-bold">
                {bearing === null ? "—" : `${Math.round(bearing)}° ${compassPoint(bearing)}`}
              </p>
              <p className="text-[10px] text-muted-foreground">direction to them</p>
            </div>
            <div className="rounded-xl border border-border/50 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Device heading</p>
              <p className="font-heading text-sm font-bold">
                {heading === null ? "—" : `${Math.round(heading)}° ${compassPoint(heading)}`}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {accuracy !== null ? `compass ±${accuracy}°` : "way the phone points"}
              </p>
            </div>
          </div>

          {status && (
            <p className="text-center text-[11px] mt-3">
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full border text-[9px] font-bold tracking-wide mr-1.5",
                  status === "live"
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-200 border-amber-500/30"
                )}
              >
                {status === "live" ? "LIVE" : "LAST KNOWN"}
              </span>
              <span className="text-muted-foreground">
                position {formatAge(resolved.updatedAt)} · offline, this keeps working on your GPS
              </span>
            </p>
          )}
        </>
      )}

      {permission === "prompt" && (
        <Button onClick={requestAccess} className="w-full mt-4 gradient-primary text-white border-0">
          <Compass className="w-4 h-4 mr-2" />
          Turn on compass
        </Button>
      )}

      {!supported && (
        <div className="mt-4 flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-100">
            This device has no compass sensor, so the arrow shows the direction from north instead.
          </p>
        </div>
      )}

      {permission === "denied" && (
        <p className="text-xs text-destructive mt-3">
          Compass access was denied. The arrow still shows the direction from north.
        </p>
      )}

      {gpsError && <p className="text-xs text-destructive mt-3">{gpsError}</p>}

      {!gpsError && !position && (
        <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5" />
          Waiting for a GPS fix…
        </p>
      )}

      <OfflineBuddyCard crewId={crew?.id} locations={locations} />
    </div>
  );
}