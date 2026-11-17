import { ShieldCheck, Map, Clock, Navigation } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = {
  verified: ShieldCheck,
  venue: Map,
  awaiting: Clock,
  outdoor: Navigation,
};

// The event's map status, named exactly as it is: a map is never called verified
// here unless an admin or the venue library confirmed it.
export default function MapStatusBadge({ status, showDetail = false, className }) {
  if (!status) return null;
  const Icon = ICONS[status.key] || Map;

  return (
    <div className={cn("min-w-0", className)}>
      <span
        className={cn(
          "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium",
          status.tone
        )}
      >
        <Icon className="w-3 h-3" />
        {status.label}
      </span>
      {showDetail && status.detail && (
        <p className="text-[11px] text-muted-foreground mt-1">{status.detail}</p>
      )}
    </div>
  );
}