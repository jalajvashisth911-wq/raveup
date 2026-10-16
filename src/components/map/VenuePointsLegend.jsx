import { useState } from "react";
import { Layers, MapPin, ChevronDown } from "lucide-react";
import { VENUE_CATEGORIES, venueColor, venueLabel } from "@/components/map/venueIcons";
import { cn } from "@/lib/utils";

// Legend for the street map: only the categories this event actually has are
// listed, so nothing on screen is unexplained and nothing is promised that is not
// there. Tapping a category shows or hides it, and tapping a place frames it on
// the map.
export default function VenuePointsLegend({ points = [], activeCats, onToggle, onFocus, selectedId }) {
  const [open, setOpen] = useState(true);

  const groups = VENUE_CATEGORIES.map((category) => ({
    ...category,
    places: points.filter((point) => point.type === category.key),
  })).filter((group) => group.places.length > 0);

  return (
    <div className="mt-4 p-4 rounded-2xl bg-card border border-border/50">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="w-full flex items-center gap-2 text-left"
        aria-expanded={open}
      >
        <Layers className="w-4 h-4 text-primary" />
        <span className="font-heading text-sm font-bold flex-1">Legend</span>
        <span className="text-[11px] text-muted-foreground">
          {points.length} place{points.length === 1 ? "" : "s"}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <>
          {groups.length === 0 ? (
            <p className="text-xs text-muted-foreground mt-3">
              No verified venue markers have been added for this event, so only the venue itself is shown. Crew
              pins are listed below.
            </p>
          ) : (
            <div className="mt-3 space-y-1.5">
              {groups.map((group) => {
                const on = activeCats.includes(group.key);
                return (
                  <div key={group.key}>
                    <button
                      type="button"
                      onClick={() => onToggle(group.key)}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border text-sm transition-all",
                        on ? "border-border/60 bg-secondary/60" : "border-border/40 opacity-50"
                      )}
                    >
                      <span className="text-base">{group.emoji}</span>
                      <span className="flex-1 text-left">{group.label}</span>
                      <span className="text-xs text-muted-foreground">{group.places.length}</span>
                    </button>

                    {on && (
                      <div className="ml-6 mt-1 space-y-1">
                        {group.places.map((place) => (
                          <button
                            key={place.id}
                            type="button"
                            onClick={() => onFocus(place)}
                            className={cn(
                              "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs text-left transition-all",
                              place.id === selectedId
                                ? "border-primary/60 bg-primary/10 text-foreground"
                                : "border-border/40 text-muted-foreground hover:text-foreground"
                            )}
                          >
                            <MapPin className="w-3 h-3 shrink-0" style={{ color: venueColor(place.type) }} />
                            <span className="truncate">{place.label || venueLabel(place.type)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-muted-foreground mt-3">
            Venue markers come from the venue's or organiser's own published information. Nothing here is
            guessed, and any category a venue does not have is simply not listed.
          </p>
        </>
      )}
    </div>
  );
}