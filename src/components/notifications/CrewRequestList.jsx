import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import UserAvatar from "@/components/UserAvatar";

const goingAsLabel = (value) => (value ? String(value).replace("-", " ") : "looking for crew");

// Join requests for the crews this person leads, answerable without leaving the
// bell. Renders nothing when there is nothing waiting.
export default function CrewRequestList({ requests, readKeys, busyId, onRespond }) {
  if (requests.length === 0) return null;

  return (
    <>
      <div className="px-4 pt-3 pb-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Crew join requests
        </p>
      </div>
      {requests.map((mem) => (
        <div key={mem.id} className="flex items-center gap-2.5 px-3 py-2">
          <UserAvatar name={mem.user_name} characterId={mem.user_avatar} size="sm" />
          <div className="flex-1 min-w-0">
            <p
              className={cn(
                "text-sm truncate",
                readKeys.includes(`cr:${mem.id}`) ? "font-medium text-foreground/80" : "font-bold"
              )}
            >
              {mem.user_name || "A raver"}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {mem.crew_name || "Your crew"} · {goingAsLabel(mem.going_as)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Accept join request"
            disabled={busyId === mem.id}
            onClick={() => onRespond(mem, "accepted")}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg bg-primary/20 text-primary hover:bg-primary/30 disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Decline join request"
            disabled={busyId === mem.id}
            onClick={() => onRespond(mem, "declined")}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </>
  );
}