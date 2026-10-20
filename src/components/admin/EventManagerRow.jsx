import { Link } from "react-router-dom";
import { Eye, Pencil, Send, Undo2, Users, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import EventImage from "@/components/EventImage";
import { eventDateShort, eventTime, eventLifecycle, eventEndDate } from "@/lib/eventStatus";
import { cn } from "@/lib/utils";

const BADGE_STYLES = {
  active: "bg-emerald-500/15 text-emerald-300",
  draft: "bg-secondary text-muted-foreground",
  expired: "bg-amber-500/15 text-amber-200",
};

// One event in the manager: what it is, whether the live feed is showing it, and
// the one action that changes that. An expired event can still be opened and
// reviewed, but it can no longer be published.
export default function EventManagerRow({ row, onEdit, onPreview, onTogglePublished, busy }) {
  const { event, crewCount } = row;
  const lifecycle = eventLifecycle(event);
  const expired = lifecycle.key === "expired";
  const published = event.publication_status === "published";
  const end = eventEndDate(event);
  const hasLocation = typeof event.lat === "number" && typeof event.lng === "number";
  const hasMap = Boolean(event.floor_plan_image_url);

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-3">
      <div className="flex gap-3">
        <EventImage event={event} className="w-16 h-16 rounded-xl shrink-0 overflow-hidden" />

        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2">
            <p className="text-sm font-semibold leading-tight flex-1 line-clamp-2">{event.title}</p>
            <span
              className={cn(
                "shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide",
                BADGE_STYLES[lifecycle.key]
              )}
            >
              {lifecycle.label}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1 truncate">
            {event.date ? `${eventDateShort(event.date)} · ${eventTime(event.date)}` : "No date"}
            {end ? ` – ${eventTime(end)}` : ""} · {event.venue}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
            <Users className="w-3 h-3" />
            {crewCount} {crewCount === 1 ? "crew" : "crews"} attached
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {hasLocation ? "Location verified" : "Location missing"} · {hasMap ? "event map attached" : "no event map"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 mt-3">
        <Button size="sm" variant="secondary" onClick={() => onEdit(event)} disabled={busy}>
          <Pencil className="w-3.5 h-3.5 mr-1" />
          Edit
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onPreview(event)} disabled={busy}>
          <Eye className="w-3.5 h-3.5 mr-1" />
          Preview
        </Button>
        {expired ? (
          <span className="text-[11px] text-muted-foreground px-2">Finished — cannot be republished</span>
        ) : published ? (
          <Button size="sm" variant="ghost" onClick={() => onTogglePublished(event)} disabled={busy}>
            <Undo2 className="w-3.5 h-3.5 mr-1" />
            Unpublish
          </Button>
        ) : (
          <Button size="sm" onClick={() => onTogglePublished(event)} disabled={busy}>
            <Send className="w-3.5 h-3.5 mr-1" />
            Publish
          </Button>
        )}
        {published && (
          <Link to={`/events/${event.id}`} className="text-[11px] text-primary font-medium ml-auto">
            Open page
          </Link>
        )}
      </div>
    </div>
  );
}