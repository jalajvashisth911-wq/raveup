import { Users } from "lucide-react";
import { cn } from "@/lib/utils";

// Positions are shared inside a crew, so choosing which crew you are looking at
// is the first choice on the Buddy screen. One crew needs no picker.
export default function BuddyCrewPicker({ entries = [], crewId, onSelect }) {
  if (entries.length < 2) return null;

  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 mb-4">
      {entries.map(({ crew }) => (
        <button
          key={crew.id}
          type="button"
          onClick={() => onSelect(crew.id)}
          className={cn(
            "shrink-0 max-w-[11rem] px-3 py-2 rounded-xl border text-left transition-colors",
            crew.id === crewId
              ? "border-primary/60 bg-primary/10"
              : "border-border/50 bg-card hover:border-accent/30"
          )}
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold truncate">
            <Users className="w-3 h-3 shrink-0" />
            {crew.name}
          </span>
          <span className="block text-[10px] text-muted-foreground truncate">
            {crew.event_title}
          </span>
        </button>
      ))}
    </div>
  );
}