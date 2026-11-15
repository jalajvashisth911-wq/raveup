import { Crosshair, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAccuracy, formatCoord } from "@/lib/compass";

// The optional GPS half of the compass. It asks for nothing until the person taps
// the button, and nothing here leaves the phone.
export default function CompassGpsPanel({ enabled, onEnable, position, error, areaName, areaState }) {
  if (!enabled) {
    return (
      <div className="w-full rounded-2xl border border-border/60 bg-card/80 p-3 text-center">
        <Button variant="secondary" className="w-full" onClick={onEnable}>
          <Crosshair className="w-4 h-4 mr-2" />
          Show my coordinates
        </Button>
        <p className="text-[10px] text-muted-foreground mt-2">
          Optional. The compass works without it.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full rounded-2xl border border-border/60 bg-card/80 p-3 text-center">
        <p className="text-xs text-destructive">{error}</p>
        <p className="text-[10px] text-muted-foreground mt-1">
          The compass still works — direction does not need GPS.
        </p>
      </div>
    );
  }

  if (!position) {
    return (
      <div className="w-full rounded-2xl border border-border/60 bg-card/80 p-3 text-center">
        <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5">
          <Crosshair className="w-3.5 h-3.5" />
          Waiting for a GPS fix…
        </p>
      </div>
    );
  }

  const areaText =
    areaState === "loading"
      ? "Finding your area…"
      : areaName || (areaState === "offline" ? "Area name needs internet" : "Area name unavailable");

  return (
    <div className="w-full rounded-2xl border border-border/60 bg-card/80 p-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Latitude</p>
          <p className="text-xs font-semibold tabular-nums mt-0.5">{formatCoord(position.lat, "lat")}</p>
        </div>
        <div>
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Longitude</p>
          <p className="text-xs font-semibold tabular-nums mt-0.5">{formatCoord(position.lng, "lng")}</p>
        </div>
        <div>
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Accuracy</p>
          <p className="text-xs font-semibold tabular-nums mt-0.5">
            ±{formatAccuracy(position.accuracy) || "—"}
          </p>
        </div>
      </div>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground text-center">
        <MapPin className="w-3 h-3 shrink-0" />
        <span className="truncate">{areaText}</span>
      </p>
    </div>
  );
}