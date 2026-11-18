import { useState } from "react";
import { Plus, X, Trash2, MapPin, ChevronDown, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VENUE_CATEGORIES, venueEmoji, venueLabel, venueColor } from "@/components/map/venueIcons";
import { cn } from "@/lib/utils";

// Legend and controls for the crew's own markers on an event map.
//
// The list below the controls is the legend: it names every category actually on
// this map, and only those, so it always describes exactly what is visible. A pin
// in the "Meeting Points" category is the crew's designated meetup point and is
// called out at the top.
export default function CrewMapPanel({
  pins = [],
  selectedPinId,
  onSelect,
  onEdit,
  onDelete,
  canPin,
  placing,
  onStartPlacing,
  onCancelPlacing,
  draftType,
  onDraftTypeChange,
  draftLabel,
  onDraftLabelChange,
  currentUserId,
  mapKind = "floor",
}) {
  const [open, setOpen] = useState(true);
  const meetup = pins.find((pin) => pin.type === "meeting");

  return (
    <div className="mt-4 p-4 rounded-2xl bg-card border border-border/50">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="w-full flex items-center gap-2 text-left"
        aria-expanded={open}
      >
        <MapPin className="w-4 h-4 text-primary" />
        <span className="font-heading text-sm font-bold flex-1">Legend · crew pins</span>
        <span className="text-xs text-muted-foreground">
          {pins.length} pin{pins.length === 1 ? "" : "s"}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <>
          {meetup && (
            <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
              <p className="text-xs font-semibold text-amber-200">
                📍 Crew meetup point: {meetup.label || venueLabel(meetup.type)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Marked by {meetup.user_name || "a crew member"} · tap it below to bring it up on the map.
              </p>
            </div>
          )}

          {pins.length === 0 && (
            <p className="text-xs text-muted-foreground mt-3">
              Nothing marked on this map yet
              {canPin ? " — drop the first pin below." : "."}
            </p>
          )}

          {pins.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {pins.map((pin) => (
                <div
                  key={pin.id}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-2.5 py-2",
                    pin.id === selectedPinId ? "border-primary/60 bg-primary/10" : "border-border/50"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(pin.id)}
                    className="flex-1 min-w-0 flex items-center gap-2 text-left"
                  >
                    <span className="text-base">{venueEmoji(pin.type)}</span>
                    <span className="min-w-0">
                      <span className="block text-sm truncate">{pin.label || venueLabel(pin.type)}</span>
                      <span className="block text-xs text-muted-foreground truncate">
                        <span style={{ color: venueColor(pin.type) }}>{venueLabel(pin.type)}</span>
                        {pin.user_name ? ` · ${pin.user_name}` : ""}
                      </span>
                    </span>
                  </button>
                  {pin.pending ? (
                    <span className="px-2 py-0.5 rounded-full border border-amber-500/30 bg-amber-500/15 text-amber-200 text-[12px] font-bold tracking-wide shrink-0">
                      PENDING
                    </span>
                  ) : (
                    onEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(pin)}
                        aria-label="Edit pin"
                        title="Edit pin"
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-muted-foreground hover:bg-secondary"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(pin)}
                    aria-label="Remove pin"
                    title="Remove pin"
                    className="tap-target relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-destructive hover:bg-destructive/15"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {canPin ? (
            <div className="mt-4 pt-3 border-t border-border/50">
              <p className="text-xs uppercase tracking-wide font-semibold text-muted-foreground mb-2">
                What is it?
              </p>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {VENUE_CATEGORIES.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => onDraftTypeChange(c.key)}
                    className={cn(
                      "px-2.5 py-1.5 rounded-full text-xs border flex items-center gap-1.5 transition-all",
                      draftType === c.key
                        ? "border-primary/50 bg-primary/15 text-foreground"
                        : "border-border/50 bg-secondary text-muted-foreground"
                    )}
                  >
                    <span>{c.emoji}</span>
                    {c.label}
                  </button>
                ))}
              </div>

              <Input
                value={draftLabel}
                onChange={(e) => onDraftLabelChange(e.target.value)}
                placeholder="Label (optional) — e.g. Meet by the smoking area"
                maxLength={60}
                className="mb-3"
              />

              <Button
                onClick={placing ? onCancelPlacing : onStartPlacing}
                variant={placing ? "secondary" : "default"}
                className={cn("w-full", !placing && "gradient-primary text-white border-0")}
              >
                {placing ? (
                  <>
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    {mapKind === "street" ? "Drop a meetup pin" : "Drop a pin on the map"}
                  </>
                )}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground mt-3">
              Open this map from your crew to drop pins together.
            </p>
          )}

          {pins.some((pin) => pin.pending) && (
            <p className="text-xs text-amber-200 mt-2">
              PENDING pins are saved on this device and upload as soon as you're back online.
            </p>
          )}

          <p className="text-xs text-muted-foreground mt-3">
            {mapKind === "street"
              ? "Only your crew can see these pins and meetup points."
              : "The venue's own key is printed on the map itself — zoom in to read it."}
          </p>
        </>
      )}
    </div>
  );
}