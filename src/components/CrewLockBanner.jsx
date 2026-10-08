import { Lock } from "lucide-react";
import { format } from "date-fns";
import { getCrewLockTime } from "@/lib/crewLock";
import { cn } from "@/lib/utils";

export default function CrewLockBanner({ eventDate, className }) {
  const lockTime = getCrewLockTime(eventDate);

  return (
    <div
      className={cn(
        "flex items-start gap-3 p-4 rounded-2xl bg-destructive/10 border border-destructive/30",
        className
      )}
    >
      <Lock className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-semibold">CREW LOCKED</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {lockTime
            ? `Crews closed ${format(lockTime, "EEE, MMM d 'at' h:mm a")} — one hour before the event.`
            : "Crews close one hour before the event starts."}{" "}
          Existing members can still chat.
        </p>
      </div>
    </div>
  );
}