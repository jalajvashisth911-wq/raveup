import { cn } from "@/lib/utils";
import { CARDINALS, formatHeading, directionOf } from "@/lib/compass";

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

// The dial itself: a real compass card that turns against the phone. The card
// turns by the negative of the device heading, so the fixed marker at the top
// always reads "the way you are pointing". With no sensor (`heading` null) the
// card stays still and the centre reads "—" instead of inventing a direction.
export default function CompassRose({ heading }) {
  const live = Number.isFinite(heading);
  const cardRotation = live ? -heading : 0;
  const direction = directionOf(heading);

  return (
    <div className="relative w-full max-w-[330px] aspect-square mx-auto">
      <div className="absolute inset-0 rounded-full bg-card border border-border/70 shadow-[inset_0_0_70px_hsl(var(--primary)/0.10),0_0_50px_-14px_hsl(var(--primary)/0.5)]" />
      <div className="absolute inset-[8%] rounded-full border border-border/40" />

      <div
        className="absolute inset-0 transition-transform duration-150 ease-out will-change-transform"
        style={{ transform: `rotate(${cardRotation}deg)` }}
      >
        {TICKS.map((deg) => {
          const major = deg % 45 === 0;
          const mid = deg % 15 === 0;
          return (
            <div
              key={deg}
              className="absolute left-1/2 top-0 w-px origin-bottom"
              style={{ height: "50%", transform: `translateX(-50%) rotate(${deg}deg)` }}
            >
              <span
                className={cn(
                  "block w-px rounded-full",
                  major ? "h-5 bg-foreground/75" : mid ? "h-3.5 bg-foreground/40" : "h-2 bg-foreground/20"
                )}
              />
            </div>
          );
        })}

        {CARDINALS.map((point) => {
          const isNorth = point.deg === 0;
          return (
            <div
              key={point.short}
              className="absolute left-1/2 top-0 w-px origin-bottom"
              style={{ height: "50%", transform: `translateX(-50%) rotate(${point.deg}deg)` }}
            >
              <span
                className="absolute left-1/2 leading-none"
                style={{
                  top: 26,
                  // Counter-turn each label so the letters stay upright on screen.
                  transform: `translateX(-50%) rotate(${-cardRotation - point.deg}deg)`,
                }}
              >
                <span
                  className={cn(
                    "block font-heading font-bold leading-none transition-colors",
                    isNorth ? "text-primary text-lg text-glow" : "text-foreground/70 text-xs"
                  )}
                >
                  {point.short}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Fixed marker: the direction the phone is held towards. */}
      <div className="absolute left-1/2 top-0 -translate-x-1/2">
        <div
          className="w-0 h-0"
          style={{
            borderLeft: "9px solid transparent",
            borderRight: "9px solid transparent",
            borderTop: "15px solid hsl(var(--accent))",
            filter: "drop-shadow(0 0 8px hsl(var(--accent) / 0.9))",
          }}
        />
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-8 text-center">
        <span className="font-heading text-[3.4rem] leading-none font-bold tabular-nums">
          {formatHeading(heading)}
        </span>
        <span
          className={cn(
            "mt-2 text-[12px] font-bold tracking-[0.24em]",
            direction ? "text-primary" : "text-muted-foreground"
          )}
        >
          {direction ? direction.name : "NO READING"}
        </span>
      </div>
    </div>
  );
}