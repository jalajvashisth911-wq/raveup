import { useCallback, useEffect, useState } from "react";
import { Sparkles, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

// Maps the automation found for an event whose venue has no map in the library yet.
//
// Nothing here is unverified: each map was published by the venue or the organiser,
// the page was fetched, and the image itself was confirmed to be a real image
// rather than a logo or a poster before it was stored. What is left for an admin is
// the one judgement the automation must not make alone: whether this map describes
// the whole venue and can therefore be shared with every event held there.
//
// Adding it creates the venue's library entry, so the venue is mapped once instead
// of once per event. Rejecting it removes the map from the event, which is left
// with its verified geographic map, and the automation leaves that venue's map
// alone for a week.

const REVIEW_LIMIT = 6;
const CANDIDATE_SAMPLE = 40;

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export default function MapReviewQueue({ onChanged }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    const [eventsRes, venuesRes] = await Promise.all([
      base44.entities.Event.filter(
        { publication_status: "published", map_status: "found" },
        {
          sort: "date",
          limit: CANDIDATE_SAMPLE,
          fields: [
            "id",
            "title",
            "venue",
            "address",
            "city",
            "province",
            "date",
            "lat",
            "lng",
            "floor_plan_image_url",
            "venue_map_url",
            "map_attribution",
            "map_type",
            "source_venue_id",
          ],
        }
      ),
      base44.entities.Venue.list({ limit: 300, fields: ["name", "map_image_url"] }),
    ]);

    const inLibrary = new Set(
      (venuesRes.items || []).filter((venue) => venue.map_image_url).map((venue) => venue.name)
    );
    const seen = new Set();
    const queue = [];

    for (const event of eventsRes.items || []) {
      if (!event.venue || !event.floor_plan_image_url) continue;
      if (inLibrary.has(event.venue) || seen.has(event.venue)) continue;
      seen.add(event.venue);
      queue.push(event);
      if (queue.length === REVIEW_LIMIT) break;
    }

    setItems(queue);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addToLibrary = async (event) => {
    setBusy(event.id);
    try {
      const now = new Date().toISOString();
      await base44.entities.Venue.create({
        name: event.venue,
        address: event.address || "",
        city: event.city || "",
        province: event.province || "",
        lat: event.lat,
        lng: event.lng,
        source_venue_id: event.source_venue_id || "",
        map_type: event.map_type || "floor_plan",
        map_image_url: event.floor_plan_image_url,
        map_source_url: event.venue_map_url || "",
        map_attribution: event.map_attribution || "",
        verification_status: "verified",
        verified_at: now,
        last_checked_at: now,
        notes: "Verified from the map published for this venue's events.",
      });
      await load();
      onChanged?.();
    } finally {
      setBusy(null);
    }
  };

  const rejectSuggestion = async (event) => {
    setBusy(event.id);
    try {
      const now = new Date().toISOString();
      await base44.entities.Event.update(event.id, {
        floor_plan_image_url: "",
        venue_map_url: "",
        map_source: "",
        map_type: "",
        map_attribution: "",
        map_status: "not_found",
        map_updated_date: now,
        map_checked_at: now,
      });
      await load();
      onChanged?.();
    } finally {
      setBusy(null);
    }
  };

  if (items.length === 0) return null;

  return (
    <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles className="w-4 h-4 text-primary" />
        <h2 className="font-heading text-sm font-bold flex-1">Discovered maps to review</h2>
        <span className="text-[11px] text-muted-foreground">{items.length}</span>
      </div>
      <p className="text-[11px] text-muted-foreground mb-3">
        Each of these was published by the venue or the organiser and confirmed to be a real map image. Add one to the
        library to share it with every event held at that venue, or reject it if it does not describe the venue.
      </p>

      <div className="space-y-2">
        {items.map((event) => (
          <div key={event.id} className="p-3 rounded-xl bg-secondary/60 border border-border/50">
            <p className="text-sm font-medium truncate">{event.venue}</p>
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
              {event.title}
              {event.date ? ` · ${new Date(event.date).toLocaleDateString()}` : ""}
            </p>
            <p className="text-[11px] text-muted-foreground truncate mt-1">
              {event.map_type === "site_map" ? "Site map" : "Floor plan"} ·{" "}
              {hostOf(event.venue_map_url || event.floor_plan_image_url) || "official source"}
            </p>
            <div className="flex flex-wrap gap-2 mt-2.5">
              <Button size="sm" disabled={busy === event.id} onClick={() => addToLibrary(event)}>
                <Check className="w-3.5 h-3.5 mr-1.5" />
                Add to venue library
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy === event.id}
                onClick={() => rejectSuggestion(event)}
              >
                <X className="w-3.5 h-3.5 mr-1.5" />
                Not this venue's map
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}