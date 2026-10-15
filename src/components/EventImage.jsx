import { useState } from "react";
import { Music2 } from "lucide-react";
import { cn } from "@/lib/utils";

const GENRE_ACCENT = {
  Techno: "#e879f9",
  House: "#22d3ee",
  Trance: "#60a5fa",
  "Drum & Bass": "#34d399",
  Dubstep: "#fb923c",
  Hardstyle: "#f87171",
  EDM: "#f472b6",
  Underground: "#a1a1aa",
  Mixed: "#a78bfa",
};

// Renders an event's cover image with a branded RaveUp fallback when no image is
// available, the image couldn't be found, an admin removed it, or the URL fails
// to load. Never shows a broken image icon or a blank space.
export default function EventImage({ event, className, imgClassName, showTitle = false }) {
  const [errored, setErrored] = useState(false);
  const hasImage =
    !!event?.image_url &&
    event.image_status !== "not_found" &&
    event.image_status !== "removed" &&
    !errored;
  const accent = GENRE_ACCENT[event?.genre] || GENRE_ACCENT.Mixed;

  if (!hasImage) {
    return (
      <div
        className={cn(
          "relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-background via-secondary to-background",
          className
        )}
      >
        <div
          className="absolute inset-0 opacity-50"
          style={{
            background: `radial-gradient(circle at 28% 28%, ${accent}40, transparent 62%), radial-gradient(circle at 72% 72%, ${accent}25, transparent 58%)`,
          }}
        />
        <div className="relative flex flex-col items-center text-center px-3 z-10">
          <Music2 className="w-6 h-6 mb-1" style={{ color: accent }} />
          <span
            className="font-heading text-[11px] font-bold tracking-[0.22em]"
            style={{ color: accent }}
          >
            RAVEUP
          </span>
          {showTitle && event?.title && (
            <span className="mt-1 text-[11px] text-muted-foreground line-clamp-2 max-w-[14rem]">
              {event.title}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={event.image_url}
      alt={event.title || "Event"}
      loading="lazy"
      onError={() => setErrored(true)}
      className={cn(imgClassName)}
    />
  );
}