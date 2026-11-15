import { useEffect, useMemo, useState } from "react";
import { Bluetooth, Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAge } from "@/lib/geo";
import {
  bluetoothAccess,
  isOnline,
  positionsSummary,
  subscribeConnection,
} from "@/lib/offlineTracking";

// The honest offline answer, shown on the navigation screen where it matters:
// what still works with no signal, what is saved on this phone, and why live
// Bluetooth buddy tracking needs the native build rather than a browser.
export default function OfflineBuddyCard({ crewId, locations = [] }) {
  const [online, setOnline] = useState(isOnline);
  const bluetooth = bluetoothAccess();
  const saved = useMemo(() => positionsSummary(crewId, locations), [crewId, locations]);

  useEffect(() => subscribeConnection(setOnline), []);

  return (
    <div className="mt-4 rounded-xl border border-border/50 bg-secondary/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold flex items-center gap-1.5">
          <Bluetooth className="w-3.5 h-3.5 text-primary" />
          Offline buddy tracking
        </p>
        <span
          className={cn(
            "flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-bold tracking-wide",
            online
              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
              : "bg-amber-500/15 text-amber-200 border-amber-500/30"
          )}
        >
          {online ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
          {online ? "CONNECTED" : "NO SIGNAL"}
        </span>
      </div>

      <p className="text-[11px] text-muted-foreground mt-2">
        {saved.count
          ? `${saved.count} crew position${saved.count === 1 ? "" : "s"} saved on this phone${
              saved.newestAt ? ` · newest ${formatAge(saved.newestAt)}` : ""
            }`
          : "No positions saved on this phone yet — open this once while you have a signal."}
      </p>

      <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
        <li>
          Compass and GPS keep working with no signal — the arrow points at the last place they were.
        </li>
        <li>
          {bluetooth === "api_only"
            ? "This browser has Bluetooth, but browsers can't find or range nearby phones in the background."
            : "This browser has no Bluetooth access at all."}
        </li>
        <li>Live nearby tracking with no internet ships in the native iOS and Android app.</li>
      </ul>
    </div>
  );
}