import { useRef, useState } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const THRESHOLD = 64;
const MAX_PULL = 104;

/**
 * Pull down from the very top of a screen to refresh it.
 *
 * It listens for touch only, starts only when the page is already at the top, and
 * never blocks the browser's own scrolling — the sticky top bar sits above the
 * page, the bottom bar below it, so neither is dragged and the indicator appears
 * inside the page area.
 */
export default function PullToRefresh({ onRefresh, children }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(null);

  const handleStart = (event) => {
    if (refreshing) return;
    startY.current = window.scrollY <= 0 ? event.touches[0].clientY : null;
  };

  const handleMove = (event) => {
    if (startY.current == null || refreshing) return;
    const distance = event.touches[0].clientY - startY.current;
    if (distance <= 0 || window.scrollY > 0) {
      if (pull !== 0) setPull(0);
      return;
    }
    // Half the finger travel, capped: it feels weighted rather than loose.
    setPull(Math.min(MAX_PULL, distance * 0.5));
  };

  const handleEnd = async () => {
    if (startY.current == null) return;
    const distance = pull;
    startY.current = null;
    if (distance < THRESHOLD || refreshing) {
      setPull(0);
      return;
    }
    setRefreshing(true);
    setPull(THRESHOLD);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
      setPull(0);
    }
  };

  const armed = pull >= THRESHOLD;

  return (
    <div
      onTouchStart={handleStart}
      onTouchMove={handleMove}
      onTouchEnd={handleEnd}
      onTouchCancel={handleEnd}
      className="relative"
    >
      <div
        aria-hidden={!refreshing}
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-card border border-border/70 shadow-lg"
        style={{
          top: pull - 52,
          opacity: Math.min(1, pull / THRESHOLD),
          transition: pull ? undefined : "top 0.22s ease, opacity 0.22s ease",
        }}
      >
        {refreshing ? (
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        ) : (
          <ArrowDown
            className={cn(
              "w-5 h-5 text-primary transition-transform",
              armed && "rotate-180"
            )}
          />
        )}
      </div>

      <div
        style={{
          transform: pull ? `translateY(${pull}px)` : undefined,
          transition: pull ? undefined : "transform 0.22s ease",
        }}
      >
        {children}
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {refreshing ? "Refreshing" : ""}
      </span>
    </div>
  );
}