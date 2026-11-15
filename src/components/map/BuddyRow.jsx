import { Navigation } from "lucide-react";
import { cn } from "@/lib/utils";
import { getCharacter } from "@/lib/characters";
import AvatarArtwork from "@/components/avatar/AvatarArtwork";
import {
  bearingDegrees,
  compassPoint,
  distanceMeters,
  formatAge,
  formatDistance,
  locationStatus,
} from "@/lib/geo";

const CHIPS = {
  live: { label: "LIVE", className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  last_known: { label: "LAST KNOWN", className: "bg-amber-500/15 text-amber-200 border-amber-500/30" },
  offline: { label: "OFFLINE", className: "bg-destructive/15 text-destructive border-destructive/30" },
};

// One person sharing their position: how far away they really are, which way
// that is, when the fix arrived, and how much to trust it right now.
export default function BuddyRow({ location, myPosition, now, offline, isSelf, selected, onFocus }) {
  const status = offline ? "offline" : locationStatus(location, now);
  const chip = CHIPS[status];
  const distance = myPosition ? distanceMeters(myPosition, location) : null;
  const point = myPosition ? compassPoint(bearingDegrees(myPosition, location)) : null;
  const character = getCharacter(location.avatar);

  return (
    <button
      type="button"
      onClick={onFocus}
      className={cn(
        "w-full flex items-center gap-3 p-3 rounded-xl bg-card border text-left transition-colors",
        selected ? "border-primary/60" : "border-border/50 hover:border-accent/30"
      )}
    >
      {character ? (
        <AvatarArtwork character={character} size="md" />
      ) : (
        <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
          <Navigation className="w-4 h-4 text-accent" />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium truncate">
            {location.user_name}
            {isSelf && <span className="text-xs text-muted-foreground ml-1">(you)</span>}
          </p>
          <span
            className={cn(
              "ml-auto px-1.5 py-0.5 rounded-full border text-[9px] font-bold tracking-wide shrink-0",
              chip.className
            )}
          >
            {chip.label}
          </span>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">
          {distance !== null ? `${formatDistance(distance)} · ${point} · ` : ""}
          {status === "live" ? "updated " : "last seen "}
          {formatAge(location.updated_date, now)}
        </p>
      </div>
    </button>
  );
}