import { Plus, X, Trash2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VENUE_CATEGORIES, venueEmoji, venueLabel } from "@/components/map/venueIcons";
import { cn } from "@/lib/utils";

// Clickable legend for the crew's pins on an event's official map: pick what the
// spot is, drop it on the map, and tap any pin to open it. Only crew members can
// add pins, and only the person who dropped a pin can remove it.
export default function CrewMapPanel({
  pins = [],
  selectedPinId,
  onSelect,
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
}) {
  return (
    <div className="mt-4 p-4 rounded-2xl bg-card border border-border/50">
      <h2 className="font-heading text-sm font-bold flex items-center gap-2">
        <MapPin className="w-4 h-4 text-primary" />
        Crew pins
      </h2>
      <p className="text-xs text-muted-foreground mt-1 mb-3">
        {pins.length
          ? `${pins.length} pin${pins.length === 1 ? "" : "s"} marked on this map`
          : "Nothing marked on this map yet"}
      </p>

      {canPin ? (
        <>
          <p className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-2">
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
                Drop a pin on the map
              </>
            )}
          </Button>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          Open this map from your crew to drop pins together.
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
                  <span className="block text-[11px] text-muted-foreground truncate">
                    {venueLabel(pin.type)}
                    {pin.user_name ? ` · ${pin.user_name}` : ""}
                  </span>
                </span>
              </button>
              {pin.created_by_id === currentUserId && (
                <button
                  type="button"
                  onClick={() => onDelete(pin)}
                  aria-label="Remove pin"
                  className="p-1.5 rounded-lg text-destructive hover:bg-destructive/15"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground mt-3">
        The venue's own key is printed on the map itself — zoom in to read it.
      </p>
    </div>
  );
}