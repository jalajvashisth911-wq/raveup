import { Layers, MapPin } from "lucide-react";
import { VENUE_CATEGORIES, venueColor, venueLabel } from "@/components/map/venueIcons";
import { cn } from "@/lib/utils";

// Clickable legend for the street map: tap a category to show or hide it, then
// tap any listed place to fly the map straight to it.
export default function VenuePointsLegend({ points = [], activeCats, onToggle, onFocus, selectedId }) {
  return (
    <div className="mt-4 p-4 rounded-2xl bg-card border border-border/50">
      <h2 className="font-heading text-sm font-bold mb-3 flex items-center gap-2">
        <Layers className="w-4 h-4 text-primary" />
        Legend
      </h2>

      <div className="space-y-1.5">
        {VENUE_CATEGORIES.map((c) => {
          const places = points.filter((p) => p.type === c.key);
          const on = activeCats.includes(c.key);
          return (
            <div key={c.key}>
              <button
                type="button"
                onClick={() => onToggle(c.key)}
                className={cn(
                  "w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border text-sm transition-all",
                  on ? "border-border/60 bg-secondary/60" : "border-border/40 opacity-50"
                )}
              >
                <span className="text-base">{c.emoji}</span>
                <span className="flex-1 text-left">{c.label}</span>
                <span className="text-xs text-muted-foreground">{places.length}</span>
              </button>

              {on && places.length > 0 && (
                <div className="ml-6 mt-1 space-y-1">
                  {places.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onFocus(p)}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs text-left transition-all",
                        p.id === selectedId
                          ? "border-primary/60 bg-primary/10 text-foreground"
                          : "border-border/40 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <MapPin className="w-3 h-3 shrink-0" style={{ color: venueColor(p.type) }} />
                      <span className="truncate">{p.label || venueLabel(p.type)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {points.length === 0 && (
        <p className="text-xs text-muted-foreground mt-3">
          No verified venue markers have been added for this event yet.
        </p>
      )}
    </div>
  );
}