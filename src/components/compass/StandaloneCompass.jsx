import { useEffect } from "react";
import { ChevronLeft, Compass, RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import useDeviceHeading from "@/hooks/useDeviceHeading";
import CompassRose from "@/components/compass/CompassRose";
import CompassStatusChip from "@/components/compass/CompassStatusChip";

// The standalone compass: this phone's orientation sensor and nothing else.
//
// No location permission, no GPS, no map, no crew, no friend, no account call and
// no internet. Heading comes straight from useDeviceHeading. A device that needs
// motion permission is asked once, the grant is remembered, and a device with no
// sensor — or a refused one — is told so instead of being shown a fake heading.
//
// Two shapes, one compass: `embedded` fills a page (the BUDDY tab), otherwise it
// opens as a full-screen overlay with a Back button when `onClose` is given.
export default function StandaloneCompass({ onClose, embedded = false }) {
  const { heading, accuracy, permission, supported, requestAccess } = useDeviceHeading({ active: true });

  const live = Number.isFinite(heading);

  // Overlay only: the page behind must not scroll, and Escape backs out on a laptop.
  useEffect(() => {
    if (!onClose) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const sensorChip =
    permission === "denied"
      ? { tone: "bad", label: "Compass denied" }
      : permission === "prompt"
      ? { tone: "warn", label: "Tap to start" }
      : !supported
      ? { tone: "bad", label: "No sensor" }
      : live
      ? { tone: "on", label: accuracy !== null ? `Compass ±${accuracy}°` : "Compass live" }
      : { tone: "warn", label: "Compass…" };

  return (
    <div
      className={
        embedded
          ? "relative flex flex-col px-3 pt-6 pb-6 min-h-[calc(100dvh-9rem)]"
          : "fixed inset-0 z-[100] flex flex-col bg-background"
      }
    >
      {!embedded && <div className="pointer-events-none absolute inset-0 gradient-hero opacity-90" />}

      <header className="relative flex items-center justify-between gap-2 px-1 pt-1 pb-2">
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-xl border border-border/60 bg-secondary/70 px-2.5 py-2 text-sm font-medium text-foreground"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <Compass className="w-6 h-6 text-primary" />
            <h1 className="font-heading text-2xl font-bold">Compass</h1>
          </div>
        )}
        <CompassStatusChip tone={sensorChip.tone}>{sensorChip.label}</CompassStatusChip>
      </header>

      <main className="relative flex-1 overflow-y-auto px-1 pb-8 flex flex-col items-center gap-4">
        <div className="w-full pt-1">
          <CompassRose heading={heading} />
        </div>

        {permission === "prompt" && (
          <div className="w-full rounded-2xl border border-border/60 bg-card/80 p-3 text-center">
            <Button
              onClick={requestAccess}
              className="w-full gradient-primary text-white border-0 glow-primary"
            >
              <Compass className="w-4 h-4 mr-2" />
              Turn on the compass
            </Button>
            <p className="text-[10px] leading-relaxed text-muted-foreground mt-2">
              iPhone needs one tap before its motion sensor can be read. Allow it once and this site
              keeps it — you won't be asked again.
            </p>
          </div>
        )}

        {permission === "denied" && (
          <div className="w-full flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3">
            <TriangleAlert className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <div className="text-xs text-red-100 space-y-1.5">
              <p className="font-semibold">Sensor access is off, so there is no direction to show.</p>
              <p>
                Turn on Motion &amp; Orientation for this site: on iPhone, Settings → Safari →
                Motion &amp; Orientation. Then open the compass again.
              </p>
              <p className="text-red-200/80">
                No heading is displayed rather than a made-up one. The compass still asks for
                nothing else — never your location.
              </p>
            </div>
          </div>
        )}

        {!supported && permission === "granted" && (
          <div className="w-full rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3">
            <div className="flex items-start gap-2">
              <TriangleAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-100">
                This device isn't reporting a compass sensor, so no heading is shown rather than a
                guess. Phones have one; most laptops don't.
              </p>
            </div>
            <Button variant="secondary" size="sm" className="mt-2 w-full" onClick={requestAccess}>
              <RotateCw className="w-3.5 h-3.5 mr-1.5" />
              Check the sensor again
            </Button>
          </div>
        )}

        {live && (
          <p className="text-[10px] text-muted-foreground text-center max-w-[300px]">
            If the dial drifts, move the phone in a figure eight to settle the sensor.
          </p>
        )}

        <div className="mt-auto pt-2 text-center max-w-[320px]">
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            Compass only. It reads this phone's motion sensor and works offline. It never asks for
            your location, and nothing here is shared or saved.
          </p>
        </div>
      </main>
    </div>
  );
}