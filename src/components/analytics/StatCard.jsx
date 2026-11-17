import { useEffect, useMemo, useRef, useState } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";

// A KPI card: label, trend chip and a big count-up value, adapted from the
// library stat card to RAVEUP's dark purple theme. The count-up runs once on
// load and the chip and context line reveal after it, so the card reads in the
// same order every time it appears.

const DURATION = 1200;
const DELAY = 300;

function easeOut(t) {
  return 1 - Math.pow(1 - t, 4);
}

function useCountUp(target) {
  const [shown, setShown] = useState(0);
  const frame = useRef(null);

  useEffect(() => {
    if (!Number.isFinite(target)) return undefined;
    const start = performance.now() + DELAY;
    function tick(now) {
      const progress = Math.min(Math.max((now - start) / DURATION, 0), 1);
      setShown(easeOut(progress) * target);
      if (progress < 1) frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [target]);

  return shown;
}

export default function StatCard({ label, value = 0, decimals = 0, suffix = "", delta = null, context, className }) {
  const shown = useCountUp(value);
  const [revealed, setRevealed] = useState(false);

  // The trend chip and its context line arrive after the number has counted up,
  // so the card reads top-to-bottom in one pass.
  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), DELAY + DURATION * 0.6);
    return () => clearTimeout(timer);
  }, []);
  const display = useMemo(() => {
    const rounded = decimals ? Number(shown).toFixed(decimals) : Math.round(shown);
    return `${Number(rounded).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}${suffix}`;
  }, [shown, decimals, suffix]);

  const rising = delta !== null && delta >= 0;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border/50 p-4 flex flex-col justify-between",
        "min-h-[132px] transition-transform duration-300 hover:-translate-y-1",
        className
      )}
      style={{
        background:
          "linear-gradient(to bottom, hsl(var(--primary) / 0.22) 6%, hsl(var(--card)) 34%, hsl(var(--card)) 58%, hsl(var(--background)) 96%)",
      }}
    >
      <div className="flex items-start justify-between gap-2 relative z-10">
        <p className="text-sm text-foreground/90 leading-snug">{label}</p>
        {delta !== null && (
          <span
            className={cn(
              "flex flex-col items-end gap-1 shrink-0 transition-all duration-500",
              revealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
            )}
          >
            <span
              className={cn(
                "flex items-center gap-1 rounded-lg px-2 py-1",
                rising ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
              )}
            >
              {rising ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              <span className="text-xs font-semibold tabular-nums">{Math.abs(delta)}%</span>
            </span>
            <span className="text-[11px] text-muted-foreground whitespace-nowrap">{context}</span>
          </span>
        )}
      </div>

      <p className="font-heading font-bold text-4xl leading-none tracking-tight tabular-nums text-primary-foreground relative z-10 mt-3">
        {display}
      </p>

      {delta === null && context && (
        <p className="text-[11px] text-muted-foreground relative z-10 mt-2">{context}</p>
      )}
    </div>
  );
}