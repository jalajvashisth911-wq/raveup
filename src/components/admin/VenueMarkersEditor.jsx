import { useState } from "react";
import { Trash2, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { VENUE_CATEGORIES, venueEmoji, venueLabel, venueColor } from "@/components/map/venueIcons";
import FloorPlanViewer from "@/components/map/FloorPlanViewer";
import { cn } from "@/lib/utils";

// Places the verified points on a venue's own map image.
//
// A marker is stored as a fraction of the image, never as a screen position, so
// it stays on the same doorway at any zoom, window size or device rotation. Only
// places the venue really has are ever added — there is nothing here that invents
// a washroom or an exit.
export default function VenueMarkersEditor({ venue, markers, onChanged }) {
  const [draftType, setDraftType] = useState("stage");
  const [draftLabel, setDraftLabel] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const addMarker = async (x, y) => {
    setBusy(true);
    try {
      await base44.entities.VenueMarker.create({
        venue_id: venue.id,
        type: draftType,
        label: draftLabel.trim() || venueLabel(draftType),
        description: draftDescription.trim(),
        x,
        y,
      });
      setDraftLabel("");
      setDraftDescription("");
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  const removeMarker = async (marker) => {
    await base44.entities.VenueMarker.delete(marker.id);
    await onChanged();
  };

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-heading text-sm font-bold">Places on this map</h3>
        <span className="text-[11px] text-muted-foreground">
          {markers.length} place{markers.length === 1 ? "" : "s"}
        </span>
      </div>
      <p className="text-[11px] text-muted-foreground mt-1 mb-3">
        Pick a category, tap the map where that place really is, and add the venue's own name for it.
      </p>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {VENUE_CATEGORIES.map((category) => (
          <button
            key={category.key}
            type="button"
            onClick={() => setDraftType(category.key)}
            className={cn(
              "px-2.5 py-1.5 rounded-full text-xs border flex items-center gap-1.5",
              draftType === category.key
                ? "border-primary/50 bg-primary/15 text-foreground"
                : "border-border/50 bg-secondary text-muted-foreground"
            )}
          >
            <span>{category.emoji}</span>
            {category.label}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 gap-2 mb-3">
        <Input
          value={draftLabel}
          onChange={(e) => setDraftLabel(e.target.value)}
          placeholder={`Name (e.g. ${venueLabel(draftType)})`}
          maxLength={60}
        />
        <Input
          value={draftDescription}
          onChange={(e) => setDraftDescription(e.target.value)}
          placeholder="Detail (optional)"
          maxLength={120}
        />
      </div>

      {busy && (
        <p className="text-[11px] text-muted-foreground mb-2 flex items-center gap-1.5">
          <Loader2 className="w-3 h-3 animate-spin" />
          Saving marker
        </p>
      )}

      {venue.map_image_url ? (
        <FloorPlanViewer
          src={venue.map_image_url}
          alt={`${venue.name} map`}
          markers={markers}
          placing
          onPlace={addMarker}
        />
      ) : (
        <div className="rounded-2xl border border-border/50 bg-card p-4 text-xs text-muted-foreground">
          Add a map image above first, then its places can be positioned on it.
        </div>
      )}

      {markers.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {markers.map((marker) => (
            <div
              key={marker.id}
              className="flex items-center gap-2 rounded-xl border border-border/50 px-2.5 py-2"
            >
              <span className="text-base">{venueEmoji(marker.type)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{marker.label || venueLabel(marker.type)}</p>
                <p className="text-[11px]" style={{ color: venueColor(marker.type) }}>
                  {venueLabel(marker.type)}
                  {marker.description ? ` · ${marker.description}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeMarker(marker)}
                aria-label="Remove place"
                className="tap-target relative p-1.5 rounded-lg text-destructive hover:bg-destructive/15"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {markers.length === 0 && venue.map_image_url && (
        <p className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1.5">
          <Plus className="w-3 h-3" />
          No places positioned yet. Tap the map to add the first one.
        </p>
      )}
    </div>
  );
}