import { useState, useRef } from "react";
import { ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Zoomable / pannable viewer for an official festival floor-plan image.
// Preserves the original image, its labels and legend. No fake interactive
// overlays are drawn on the image — marker positions are only accurate on the
// street-map view, so we keep this purely a zoom/pan image viewer.
const MIN_SCALE = 1;
const MAX_SCALE = 6;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export default function FloorPlanViewer({ src, alt }) {
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef(null);
  const pointers = useRef(new Map());
  const dragStart = useRef(null);
  const pinchStart = useRef(null);

  const reset = () => {
    setScale(1);
    setPos({ x: 0, y: 0 });
  };

  const zoomBy = (factor) => setScale((s) => clamp(s * factor, MIN_SCALE, MAX_SCALE));

  const onWheel = (e) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.0015;
    setScale((s) => clamp(s * (1 + delta), MIN_SCALE, MAX_SCALE));
  };

  const onPointerDown = (e) => {
    containerRef.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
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
      setPos({
        x: dragStart.current.posX + (e.clientX - dragStart.current.x),
        y: dragStart.current.posY + (e.clientY - dragStart.current.y),
      });
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) dragStart.current = null;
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
        className="w-full rounded-2xl overflow-hidden bg-black/40 border border-border/50 cursor-grab active:cursor-grabbing select-none"
        style={{ height: "55vh", minHeight: "320px", touchAction: "none" }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="w-full h-full object-contain pointer-events-none origin-center"
          style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})` }}
        />
      </div>
      <div className="absolute top-2 right-2 flex flex-col gap-1.5">
        <Button size="icon" variant="secondary" onClick={() => zoomBy(1.3)} aria-label="Zoom in">
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button size="icon" variant="secondary" onClick={() => zoomBy(1 / 1.3)} aria-label="Zoom out">
          <ZoomOut className="w-4 h-4" />
        </Button>
        <Button size="icon" variant="secondary" onClick={reset} aria-label="Reset view">
          <Maximize2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}