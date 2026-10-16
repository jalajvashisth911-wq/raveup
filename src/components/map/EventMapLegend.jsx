import { useState } from "react";
import { ChevronDown, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { isMapboxConfigured } from "@/lib/mapboxConfig";

// Legend for the Toronto discovery map, collapsed or opened by the user.
export default function EventMapLegend({ eventCount }) {
  const [open, setOpen] = useState(true);

  return (
    <div className="mt-3 p-4 rounded-2xl bg-card border border-border/50">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="w-full flex items-center gap-2 text-left"
        aria-expanded={open}
      >
        <Layers className="w-4 h-4 text-primary" />
        <span className="font-heading text-sm font-bold flex-1">Legend</span>
        <span className="text-[11px] text-muted-foreground">
          {eventCount} event{eventCount === 1 ? "" : "s"}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="mt-3 space-y-2">
          <div className="flex items-start gap-2.5">
            <span
              className="mt-0.5 w-4 h-4 rounded-full shrink-0"
              style={{ background: "hsl(290 85% 60%)", boxShadow: "0 0 10px hsl(290 85% 60%)" }}
            />
            <span className="text-xs text-muted-foreground">
              One event, placed at its verified venue coordinates. Tap it to open its preview.
            </span>
          </div>

          <div className="flex items-start gap-2.5">
            <span
              className="mt-0.5 w-4 h-4 rounded-full shrink-0"
              style={{ background: "hsl(290 85% 62%)", border: "2px solid white" }}
            />
            <span className="text-xs text-muted-foreground">
              The event you are looking at — it is framed on the map while its preview is open.
            </span>
          </div>

          <div className="flex items-start gap-2.5">
            <span
              className="mt-0.5 w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-[9px] font-bold text-foreground"
              style={{ border: "2px solid hsl(290 85% 60%)" }}
            >
              3
            </span>
            <span className="text-xs text-muted-foreground">
              A group of events that would overlap at this zoom. Tap it to zoom in.
            </span>
          </div>

          <p className="text-[11px] text-muted-foreground pt-1.5 border-t border-border/50">
            Only events with verified venue coordinates are shown. Nothing is ever placed at a guessed
            location. Coordinates come from the event's official source, or from geocoding its verified
            address by OpenStreetMap (Nominatim). Map tiles © {isMapboxConfigured() ? "Mapbox" : "CARTO"} ©
            OpenStreetMap.
          </p>
        </div>
      )}
    </div>
  );
}