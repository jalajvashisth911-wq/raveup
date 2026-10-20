import { useCallback, useEffect, useState } from "react";
import { Sparkles, Check, X, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

// Maps waiting for an admin's judgement, in the two ways that can happen.
//
// 1. A venue whose map the automation already found and stored in the library.
//    The map was published by the venue or the organiser, the page was fetched and
//    the image itself was confirmed to be a real image rather than a logo or a
//    poster. What is left is the one judgement the automation must not make alone:
//    whether this map describes the whole venue and can serve every event held
//    there. Confirming it makes it the venue's default map.
//
// 2. An event whose map is not in the library yet, which is how a map found before
//    the library existed, or one attached by hand, gets shared with the venue.
//
// Nothing unverified is ever shown as a verified map: rejecting one removes it from
// the venue and every event that had borrowed it, so those events keep their honest
// geographic map instead.

const REVIEW_LIMIT = 5;
const CANDIDATE_SAMPLE = 40;
const SHARED_SOURCE_PREFIX = "Venue floor plan · shared by";

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export default function MapReviewQueue({ onChanged }) {
  const [awaiting, setAwaiting] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [venues, setVenues] = useState([]);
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
      base44.entities.Venue.list({ limit: 300 }),
    ]);

    const library = venuesRes.items || [];
    setVenues(library);
    setAwaiting(
      library.filter((venue) => venue.map_image_url && venue.verification_status !== "verified").slice(0, REVIEW_LIMIT)
    );

    const inLibrary = new Set(library.filter((venue) => venue.map_image_url).map((venue) => venue.name));
    const seen = new Set();
    const queue = [];
    for (const event of eventsRes.items || []) {
      if (!event.venue || !event.floor_plan_image_url) continue;
      if (inLibrary.has(event.venue) || seen.has(event.venue)) continue;
      seen.add(event.venue);
      queue.push(event);
      if (queue.length === REVIEW_LIMIT) break;
    }
    setSuggestions(queue);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Confirming a venue's map makes it the default for every event held there.
  const confirmVenue = async (venue) => {
    setBusy(venue.id);
    try {
      const now = new Date().toISOString();
      await base44.entities.Venue.update(venue.id, {
        verification_status: "verified",
        verified_at: now,
        last_checked_at: now,
        floor_plan_needed: false,
      });
      await load();
      onChanged?.();
    } finally {
      setBusy(null);
    }
  };

  // A map that does not describe the venue is removed from the venue and from the
  // events that were showing it because they had no map of their own.
  const rejectVenue = async (venue) => {
    setBusy(venue.id);
    try {
      const now = new Date().toISOString();
      const borrowed = await base44.entities.Event.filter(
        { venue: venue.name, map_source: { $regex: `^${SHARED_SOURCE_PREFIX}` } },
        { limit: 100, fields: ["id"] }
      );
      await base44.entities.Venue.update(venue.id, {
        map_image_url: "",
        map_type: "none",
        map_source_url: "",
        map_attribution: "",
        verification_status: "unverified",
        floor_plan_needed: true,
        last_checked_at: now,
        notes: "The map the automation found does not describe this venue. Add a published floor plan, or leave it flagged.",
      });
      if (borrowed.items?.length) {
        await base44.entities.Event.bulkUpdate(
          borrowed.items.map((event) => ({
            id: event.id,
            floor_plan_image_url: "",
            venue_map_url: "",
            map_source: "",
            map_type: "",
            map_attribution: "",
            map_status: "not_found",
            map_checked_at: now,
            map_updated_date: now,
          }))
        );
      }
      await load();
      onChanged?.();
    } finally {
      setBusy(null);
    }
  };

  // An event's map joins the venue library, so the venue is mapped once instead of
  // once per event. A venue record the automation already created is filled in
  // rather than duplicated.
  const addToLibrary = async (event) => {
    setBusy(event.id);
    try {
      const now = new Date().toISOString();
      const existing = venues.find((venue) => venue.name === event.venue);
      const payload = {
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
        floor_plan_needed: false,
        notes: "Verified from the map published for this venue's events.",
      };
      if (existing) {
        await base44.entities.Venue.update(existing.id, payload);
      } else {
        await base44.entities.Venue.create(payload);
      }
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

  if (awaiting.length === 0 && suggestions.length === 0) return null;

  return (
    <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles className="w-4 h-4 text-primary" />
        <h2 className="font-heading text-sm font-bold flex-1">Maps awaiting verification</h2>
        <span className="text-[11px] text-muted-foreground">{awaiting.length + suggestions.length}</span>
      </div>
      <p className="text-[11px] text-muted-foreground mb-3">
        Each map was published by the venue or the organiser and confirmed to be a real map image. Confirming one makes
        it the map every event at that venue opens on. Rejecting one removes it everywhere and leaves those events on
        their verified location map.
      </p>

      <div className="space-y-2">
        {awaiting.map((venue) => (
          <div key={venue.id} className="p-3 rounded-xl bg-secondary/60 border border-border/50">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" />
              <p className="text-sm font-medium truncate">{venue.name}</p>
            </div>
            <p className="text-[11px] text-muted-foreground truncate mt-1">
              {venue.map_type === "site_map" ? "Site map" : "Floor plan"} ·{" "}
              {hostOf(venue.map_source_url) || "official source"} · found automatically, not yet reviewed
            </p>
            <div className="flex flex-wrap gap-2 mt-2.5">
              <Button size="sm" disabled={busy === venue.id} onClick={() => confirmVenue(venue)}>
                <Check className="w-3.5 h-3.5 mr-1.5" />
                Confirm for this venue
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy === venue.id}
                onClick={() => rejectVenue(venue)}
              >
                <X className="w-3.5 h-3.5 mr-1.5" />
                Not this venue's map
              </Button>
            </div>
          </div>
        ))}

        {suggestions.map((event) => (
          <div key={event.id} className="p-3 rounded-xl bg-secondary/60 border border-border/50">
            <p className="text-sm font-medium truncate">{event.venue}</p>
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
              {event.title}
              {event.date ? ` · ${new Date(event.date).toLocaleDateString()}` : ""}
            </p>
            <p className="text-[11px] text-muted-foreground truncate mt-1">
              {event.map_type === "site_map" ? "Site map" : "Floor plan"} ·{" "}
              {hostOf(event.venue_map_url || event.floor_plan_image_url) || "official source"} · not in the library yet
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