import { base44 } from "@/api/base44Client";
import { mapVenueKey } from "@/lib/mapStatus";

// Attaching an approved map to its event.
//
// The map is written onto the event itself and marked verified, with the venue key
// recorded so the automatic map sweep stops re-searching it. The venue library is
// left alone: an organiser's map for one night is not the venue's permanent layout,
// so it never becomes the default for every other event held there.

export async function approveSubmission(submission) {
  const event = await base44.entities.Event.get(submission.event_id);
  const now = new Date().toISOString();
  const kind = submission.map_type === "site_map" ? "site_map" : "floor_plan";

  await base44.entities.Event.update(event.id, {
    floor_plan_image_url: submission.image_url,
    venue_map_url: submission.source_url || "",
    map_type: kind,
    map_attribution: submission.attribution || "",
    map_source: `Organiser-approved ${kind === "site_map" ? "site map" : "floor plan"}${
      submission.area_label ? ` · ${submission.area_label}` : ""
    }`,
    map_status: "found",
    map_verified: true,
    map_verified_at: now,
    map_updated_date: now,
    map_checked_at: now,
    map_venue_key: mapVenueKey(event),
  });

  await base44.entities.MapSubmission.update(submission.id, { status: "approved", reviewed_at: now });
  return event;
}

export async function rejectSubmission(submission, note) {
  await base44.entities.MapSubmission.update(submission.id, {
    status: "rejected",
    reviewed_at: new Date().toISOString(),
    review_notes: note || "This map could not be confirmed for this event.",
  });
}