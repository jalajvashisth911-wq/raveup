import { VENUE_CATEGORIES } from "@/components/map/venueIcons";
import { cn } from "@/lib/utils";

// Toggle chips to show/hide venue location types on the festival map.
export default function CategoryFilters({ active, onToggle }) {
  return (
    <div className="flex flex-wrap gap-2">
      {VENUE_CATEGORIES.map((c) => {
        const on = active.includes(c.key);
        return (
          <button
            key={c.key}
            type="button"
            onClick={() => onToggle(c.key)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium border transition-all flex items-center gap-1.5",
              on
                ? "bg-primary/15 border-primary/40 text-foreground"
                : "bg-secondary border-border/50 text-muted-foreground opacity-60"
            )}
          >
            <span>{c.emoji}</span>
            {c.label}
          </button>
        );
      })}
    </div>
  );
}