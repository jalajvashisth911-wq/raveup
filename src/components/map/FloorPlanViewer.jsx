import { useState, useRef, useEffect, useCallback } from "react";
import { ZoomIn, ZoomOut, Maximize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { venueColor, venueEmoji, venueLabel } from "@/components/map/venueIcons";
import { getCharacter } from "@/lib/characters";
import { cn } from "@/lib/utils";

// Interactive viewer for one event's own official map: zoom, pan, and markers
// anchored to the image itself. Positions are stored relative to the image, so
// markers stay exactly where they were placed at any screen size, zoom level or
// device rotation.
//
// Two kinds of marker share the image: the venue's own verified places (read
// only, filled with their category colour, tap to read them) and the crew's pins
// (outlined, selectable, dropped by tapping the map once arming is on).
const MIN_SCALE = 1;
const MAX_SCALE = 6;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export default function FloorPlanViewer({
  src,
  alt,
  pins = [],
  markers = [],
  meetups = [],
  selectedPinId,
  onSelectPin,
  onSelectMeetup,
  placing,
  placingLabel,
  onPlace,
  onCancelPlacing,
  onFailure,
}) {
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [fit, setFit] = useState(null);
  const [activeMarker, setActiveMarker] = useState(null);
  const containerRef = useRef(null);
  const layerRef = useRef(null);
  const imgRef = useRef(null);
  const pointers = useRef(new Map());
  const dragStart = useRef(null);
  const pinchStart = useRef(null);
  const dragged = useRef(false);

  const reset = () => {
    setScale(1);
    setPos({ x: 0, y: 0 });
  };

  // Fit the image inside the frame so the marker layer sits exactly over the
  // painted image and fractions stay truthful at any container size.
  const measure = useCallback(() => {
    const el = containerRef.current;
    const img = imgRef.current;
    if (!el || !img || !img.naturalWidth) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight);
    const width = img.naturalWidth * ratio;
    const height = img.naturalHeight * ratio;
    setFit({ width, height, left: (rect.width - width) / 2, top: (rect.height - height) / 2 });
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, src]);

  const onWheel = (e) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.0015;
    setScale((s) => clamp(s * (1 + delta), MIN_SCALE, MAX_SCALE));
  };

  const onPointerDown = (e) => {
    containerRef.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragged.current = false;
    if (pointers.current.size === 1) {
      dragStart.current = { x: e.clientX, y: e.clientY, posX: pos.x, posY: pos.y };
    } else if (pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()];
      pinchStart.current = { dist: Math.hypot(p2.x - p1.x, p2.y - p1.y), scale };
      dragStart.current = null;
    }
  };

  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchStart.current) {
      const [p1, p2] = [...pointers.current.values()];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      setScale(clamp(pinchStart.current.scale * (dist / pinchStart.current.dist), MIN_SCALE, MAX_SCALE));
    } else if (pointers.current.size === 1 && dragStart.current) {
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      if (Math.hypot(dx, dy) > 6) dragged.current = true;
      setPos({ x: dragStart.current.posX + dx, y: dragStart.current.posY + dy });
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) dragStart.current = null;
  };

  const handleMapTap = (e) => {
    if (!placing || dragged.current) return;
    const layer = layerRef.current;
    if (!layer) return;
    const rect = layer.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    onPlace?.(Number(x.toFixed(4)), Number(y.toFixed(4)));
  };

  return (
    <div className="relative">
      <div
        ref={containerRef}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={cn(
          "relative w-full rounded-2xl overflow-hidden bg-black/50 border border-border/50 select-none",
          placing ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"
        )}
        style={{ height: "55vh", minHeight: "320px", touchAction: "none" }}
      >
        <div
          ref={layerRef}
          onClick={handleMapTap}
          className="absolute origin-center"
          style={{
            left: fit?.left ?? 0,
            top: fit?.top ?? 0,
            width: fit?.width ?? "100%",
            height: fit?.height ?? "100%",
            transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
          }}
        >
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            draggable={false}
            onLoad={measure}
            onError={() => onFailure?.()}
            className="w-full h-full object-contain pointer-events-none"
          />

          {/* The venue's own verified places, from the venue's map or its record */}
          {markers.map((marker) => {
            const color = venueColor(marker.type);
            const active = activeMarker?.id === marker.id;
            return (
              <button
                key={marker.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMarker(active ? null : marker);
                }}
                title={marker.label || venueLabel(marker.type)}
                className={cn(
                  "absolute flex items-center justify-center rounded-full border-2 border-white/90 z-20 text-[13px]",
                  active && "z-30"
                )}
                style={{
                  left: `${clamp(Number(marker.x) || 0, 0, 1) * 100}%`,
                  top: `${clamp(Number(marker.y) || 0, 0, 1) * 100}%`,
                  transform: `translate(-50%, -50%) scale(${1 / scale})`,
                  width: active ? 32 : 28,
                  height: active ? 32 : 28,
                  background: color,
                  boxShadow: `0 0 12px ${color}`,
                }}
              >
                {venueEmoji(marker.type)}
              </button>
            );
          })}

          {/* Meetup points shared in the crew chat, drawn so they stand apart
              from ordinary pins and open their photo and guidance. */}
          {meetups.map((point) => (
            <button
              key={point.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectMeetup?.(point);
              }}
              title={point.meetup_title || "Meetup point"}
              className="absolute flex items-center justify-center rounded-full border-2 border-accent bg-background/90 z-40 text-[14px]"
              style={{
                left: `${clamp(Number(point.meetup_x) || 0, 0, 1) * 100}%`,
                top: `${clamp(Number(point.meetup_y) || 0, 0, 1) * 100}%`,
                transform: `translate(-50%, -50%) scale(${1 / scale})`,
                width: 36,
                height: 36,
                boxShadow: "0 0 16px hsl(var(--accent) / 0.9)",
              }}
            >
              📍
            </button>
          ))}

          {/* The crew's own pins */}
          {pins.map((pin) => {
            const selected = pin.id === selectedPinId;
            const color = venueColor(pin.type);
            // The pin is drawn as the avatar its member picked, so a crew mate's
            // spot on the map looks like them and not a generic marker.
            const character = getCharacter(pin.user_avatar);
            const size = selected ? 40 : 34;
            return (
              <button
                key={pin.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPin?.(pin.id);
                }}
                title={pin.label || venueLabel(pin.type)}
                className={cn(
                  "absolute rounded-full overflow-hidden border-2 bg-card/90 flex items-center justify-center text-[13px]",
                  selected ? "z-40" : "z-30"
                )}
                style={{
                  left: `${clamp(Number(pin.x) || 0, 0, 1) * 100}%`,
                  top: `${clamp(Number(pin.y) || 0, 0, 1) * 100}%`,
                  transform: `translate(-50%, -50%) scale(${1 / scale})`,
                  width: size,
                  height: size,
                  borderColor: color,
                  boxShadow: `0 0 12px ${color}`,
                }}
              >
                {character?.image ? (
                  <img src={character.image} alt="" className="w-full h-full object-cover" />
                ) : (
                  venueEmoji(pin.type)
                )}
              </button>
            );
          })}
        </div>

        <div className="absolute top-2 right-2 flex flex-col gap-1.5 z-50">
          <Button size="icon" variant="secondary" onClick={() => setScale((s) => clamp(s * 1.3, MIN_SCALE, MAX_SCALE))} aria-label="Zoom in">
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button size="icon" variant="secondary" onClick={() => setScale((s) => clamp(s / 1.3, MIN_SCALE, MAX_SCALE))} aria-label="Zoom out">
            <ZoomOut className="w-4 h-4" />
          </Button>
          <Button size="icon" variant="secondary" onClick={reset} aria-label="Reset view">
            <Maximize2 className="w-4 h-4" />
          </Button>
        </div>

        {/* Tapping a venue place names it, with the venue's own description */}
        {activeMarker && (
          <div className="absolute inset-x-2 bottom-2 z-50 rounded-xl bg-card/95 border border-border/60 px-3 py-2">
            <div className="flex items-start gap-2">
              <span className="text-base">{venueEmoji(activeMarker.type)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate">
                  {activeMarker.label || venueLabel(activeMarker.type)}
                </p>
                <p className="text-[11px]" style={{ color: venueColor(activeMarker.type) }}>
                  {venueLabel(activeMarker.type)}
                </p>
                {activeMarker.description && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">{activeMarker.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveMarker(null)}
                aria-label="Close"
                className="p-1 rounded-full text-muted-foreground hover:bg-secondary"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {placing && (
          <div className="absolute inset-x-0 top-0 z-50 flex items-center justify-between gap-2 bg-primary/90 px-3 py-2 text-primary-foreground">
            <span className="text-xs font-medium">{placingLabel || "Tap the map to drop your pin"}</span>
            <button
              type="button"
              onClick={onCancelPlacing}
              aria-label="Cancel"
              className="p-1 rounded-full hover:bg-black/20"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}