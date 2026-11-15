import { cn } from "@/lib/utils";
import { formatDistance } from "@/lib/geo";

const CARDINALS = [
  { label: "N", className: "top-2 left-1/2 -translate-x-1/2", strong: true },
  { label: "E", className: "right-2 top-1/2 -translate-y-1/2", strong: false },
  { label: "S", className: "bottom-2 left-1/2 -translate-x-1/2", strong: false },
  { label: "W", className: "left-2 top-1/2 -translate-y-1/2", strong: false },
];

// The dial. With a real heading the compass card turns with the phone and the
// arrow points at the destination; with no sensor the card stays north-up and
// the arrow still shows the true bearing.
export default function CompassDial({ relative, heading, distance }) {
  const cardRotation = heading === null ? 0 : -heading;
  const arrowRotation = relative === null ? 0 : relative;

  return (
    <div className="relative mx-auto w-[240px] h-[240px]">
      <div className="absolute inset-0 rounded-full border border-border/60 bg-card shadow-[inset_0_0_40px_rgba(0,0,0,0.6)]" />

      <div
        className="absolute inset-0 transition-transform duration-200"
        style={{ transform: `rotate(${cardRotation}deg)` }}
      >
        {CARDINALS.map((cardinal) => (
          <span
            key={cardinal.label}
            className={cn(
              "absolute text-xs font-bold",
              cardinal.strong ? "text-primary" : "text-muted-foreground",
              cardinal.className
            )}
          >
            {cardinal.label}
          </span>
        ))}
        <span className="absolute top-1/2 left-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-border" />
        {[0, 90, 180, 270].map((angle) => (
          <span
            key={angle}
            className="absolute top-1/2 left-1/2 h-2 w-px bg-border/70 origin-top"
            style={{ transform: `rotate(${angle}deg) translateY(-104px)` }}
          />
        ))}
      </div>

      <div
        className="absolute inset-0 transition-transform duration-200"
        style={{ transform: `rotate(${arrowRotation}deg)` }}
      >
        <div className="absolute left-1/2 top-[26px] -translate-x-1/2">
          <div
            className="w-0 h-0"
            style={{
              borderLeft: "13px solid transparent",
              borderRight: "13px solid transparent",
              borderBottom: "34px solid hsl(var(--primary))",
              filter: "drop-shadow(0 0 10px hsl(var(--primary) / 0.8))",
            }}
          />
        </div>
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-primary glow-primary" />
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="font-heading text-2xl font-bold leading-none">
          {distance === null ? "—" : formatDistance(distance)}
        </span>
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground mt-1">to go</span>
      </div>
    </div>
  );
}