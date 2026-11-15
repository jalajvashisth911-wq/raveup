import { useEffect, useState } from "react";
import { ChevronLeft, Compass, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import useDeviceHeading from "@/hooks/useDeviceHeading";
import useOwnPosition from "@/hooks/useOwnPosition";
import { lookupAreaName } from "@/lib/reverseGeocode";
import { formatAccuracy } from "@/lib/compass";
import CompassRose from "@/components/compass/CompassRose";
import CompassStatusChip from "@/components/compass/CompassStatusChip";
import CompassGpsPanel from "@/components/compass/CompassGpsPanel";

// The standalone compass.
//
// It needs nothing but the phone: no crew, no friend, no pin, no account call and
// no internet. Heading comes straight from the device orientation sensor through
// useDeviceHeading; GPS is optional and only starts when the person asks for it.
// Nothing is uploaded, and with no sensor it says so instead of showing a guess.
export default function StandaloneCompass({ onClose, onPosition }) {
  const { heading, accuracy, permission, supported, requestAccess } = useDeviceHeading({ active: true });
  const [gpsOn, setGpsOn] = useState(false);
  const { position, error: gpsError } = useOwnPosition(gpsOn);
  const [areaName, setAreaName] = useState(null);
  const [areaState, setAreaState] = useState("idle");

  const live = Number.isFinite(heading);

  // Full screen: the page behind must not scroll, and Escape backs out on a laptop.
  useEffect(() => {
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

  // A fix found here is also handed to BUDDY, so the map can use it if the person
  // goes back without asking again.
  useEffect(() => {
    if (position) onPosition?.(position);
  }, [position, onPosition]);

  // Area name, only while online. Offline the compass still shows the coordinates.
  useEffect(() => {
    if (!position) return undefined;
    let cancelled = false;
    setAreaState("loading");
    const timer = setTimeout(async () => {
      try {
        const name = await lookupAreaName(position.lat, position.lng);
        if (cancelled) return;
        setAreaName(name);
        setAreaState(name ? "found" : "none");
      } catch (e) {
        if (!cancelled) setAreaState(e.message === "offline" ? "offline" : "failed");
      }
    }, 1200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [position?.lat, position?.lng]);

  const sensorChip =
    permission === "denied"
      ? { tone: "bad", label: "Compass denied" }
      : permission === "prompt"
      ? { tone: "warn", label: "Compass off" }
      : !supported
      ? { tone: "bad", label: "No sensor" }
      : live
      ? { tone: "on", label: accuracy !== null ? `Compass ±${accuracy}°` : "Compass live" }
      : { tone: "warn", label: "Compass…" };

  const gpsChip = !gpsOn
    ? { tone: "off", label: "GPS off" }
    : gpsError
    ? { tone: "bad", label: "GPS off" }
    : position
    ? { tone: "on", label: `GPS ±${formatAccuracy(position.accuracy) || "?"}` }
    : { tone: "warn", label: "GPS…" };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-background">
      <div className="pointer-events-none absolute inset-0 gradient-hero opacity-90" />

      <header className="relative flex items-center justify-between gap-2 px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 rounded-xl border border-border/60 bg-secondary/70 px-2.5 py-2 text-sm font-medium text-foreground"
        >
          <ChevronLeft className="w-4 h-4" />
          Buddy
        </button>
        <div className="flex items-center gap-1.5">
          <CompassStatusChip tone={sensorChip.tone}>{sensorChip.label}</CompassStatusChip>
          <CompassStatusChip tone={gpsChip.tone}>{gpsChip.label}</CompassStatusChip>
        </div>
      </header>

      <main className="relative flex-1 overflow-y-auto px-4 pb-8 flex flex-col items-center gap-4">
        <div className="w-full pt-1">
          <CompassRose heading={heading} />
        </div>

        {permission === "prompt" && (
          <Button
            onClick={requestAccess}
            className="w-full gradient-primary text-white border-0 glow-primary"
          >
            <Compass className="w-4 h-4 mr-2" />
            Turn on the compass
          </Button>
        )}

        {permission === "denied" && (
          <div className="w-full flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3">
            <TriangleAlert className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <p className="text-xs text-red-100">
              Compass access was denied. Allow Motion &amp; Orientation access for this site in your
              phone's settings, then open the compass again.
            </p>
          </div>
        )}

        {!supported && permission !== "denied" && (
          <div className="w-full flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3">
            <TriangleAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-100">
              This device isn't reporting a compass sensor, so no heading is shown rather than a
              guess. Phones have one; most laptops don't.
            </p>
          </div>
        )}

        <CompassGpsPanel
          enabled={gpsOn}
          onEnable={() => setGpsOn(true)}
          position={position}
          error={gpsError}
          areaName={areaName}
          areaState={areaState}
        />

        <p className="text-[10px] leading-relaxed text-muted-foreground text-center max-w-[300px]">
          Direction comes from this phone's own sensors and works offline. Your coordinates stay on
          the device — nothing here is shared with anyone or saved to RAVEUP.
        </p>
      </main>
    </div>
  );
}