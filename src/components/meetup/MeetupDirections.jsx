import { MapPin, Navigation } from "lucide-react";
import useOwnPosition from "@/hooks/useOwnPosition";
import { bearingDegrees, compassPoint, distanceMeters, formatDistance } from "@/lib/geo";
import { positionOf } from "@/lib/meetupPoints";

// Guidance to a meetup point, and only when it can be real.
//
// The arrow is the compass bearing from this device's GPS fix to a pin that was
// dropped on the venue's location map. It is geometry on two coordinates: it is
// not indoor navigation, and a phone's compass sensor is never used to claim a
// direction to a person. Without coordinates, without a GPS fix, or with a fix too
// rough to mean anything, the app says so and points at the photo and description
// instead of inventing a heading.
const TOO_ROUGH_M = 500;
const ARRIVED_M = 20;

export default function MeetupDirections({ meetup }) {
  const point = positionOf(meetup);
  const isGeo = point?.kind === "geo";
  const { position, error } = useOwnPosition(isGeo);

  if (!isGeo) {
    return (
      <div className="rounded-xl bg-secondary/60 border border-border/60 p-3 text-[11px] leading-snug text-muted-foreground flex gap-2">
        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-primary" />
        <span>
          This point is marked on the event map, not on GPS, so the app can't give you a bearing to it.
          Precise indoor navigation isn't available: use the map position, the reference photo and the
          description to spot it.
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-secondary/60 border border-border/60 p-3 text-[11px] leading-snug text-muted-foreground">
        {error} Without a location fix the app can't work out a direction. Use the reference photo and
        the description instead.
      </div>
    );
  }

  if (!position) {
    return (
      <div className="rounded-xl bg-secondary/60 border border-border/60 p-3 text-[11px] text-muted-foreground flex items-center gap-2">
        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" />
        Waiting for a GPS fix...
      </div>
    );
  }

  const accuracy = Number(position.accuracy);
  if (Number.isFinite(accuracy) && accuracy > TOO_ROUGH_M) {
    return (
      <div className="rounded-xl bg-secondary/60 border border-border/60 p-3 text-[11px] leading-snug text-muted-foreground">
        Your location is only accurate to about {Math.round(accuracy)} m right now, which is too rough to
        point you anywhere useful. Indoors that is normal. Use the reference photo and the description.
      </div>
    );
  }

  const distance = distanceMeters(position, point);
  const bearing = bearingDegrees(position, point);

  if (!Number.isFinite(distance) || !Number.isFinite(bearing)) {
    return (
      <div className="rounded-xl bg-secondary/60 border border-border/60 p-3 text-[11px] text-muted-foreground">
        The direction to this point couldn't be worked out from your location. Use the reference photo and
        the description instead.
      </div>
    );
  }

  const arrived = distance <= ARRIVED_M;

  return (
    <div className="rounded-xl bg-primary/10 border border-primary/30 p-3">
      <div className="flex items-center gap-3">
        <div className="shrink-0 w-14 h-14 rounded-full bg-background/60 border border-primary/40 flex items-center justify-center">
          {/* The arrow points at the geographic bearing: straight up is north. */}
          <svg
            viewBox="0 0 24 24"
            className={arrived ? "w-9 h-9 text-emerald-400" : "w-9 h-9 text-primary"}
            style={{ transform: arrived ? "none" : `rotate(${bearing}deg)` }}
            aria-hidden="true"
          >
            <path d="M12 2.5 L19 21 L12 17.2 L5 21 Z" fill="currentColor" />
          </svg>
        </div>
        <div className="min-w-0">
          <p className="font-heading font-extrabold text-lg leading-tight">
            {arrived ? "You're right there" : formatDistance(distance)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {compassPoint(bearing)} · {Math.round(bearing)}° from north
            {Number.isFinite(accuracy) ? ` · ±${Math.round(accuracy)} m` : ""}
          </p>
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground mt-2 leading-snug flex items-start gap-1.5">
        <Navigation className="w-3 h-3 shrink-0 mt-0.5" />
        <span>
          Straight-line direction from your GPS position, updated as you move. The arrow points to the
          compass bearing (up is north), not the way your phone is facing. This is not indoor navigation,
          so trust the reference photo once you're inside.
        </span>
      </p>
    </div>
  );
}