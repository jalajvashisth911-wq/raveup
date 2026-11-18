import { Link } from "react-router-dom";
import { X, CalendarDays, Clock, MapPin, ArrowRight } from "lucide-react";
import EventImage from "@/components/EventImage";
import EventTicketButton from "@/components/EventTicketButton";
import { eventDateLong, eventTime } from "@/lib/eventStatus";

// The preview shown when an event marker is selected: its verified image, name,
// date and time, venue and ticket link, all without leaving the map.
export default function SelectedEventCard({ event, onClose }) {
  if (!event) return null;

  return (
    <div className="mt-3 p-3 rounded-2xl bg-card border border-primary/40 flex gap-3">
      <EventImage
        event={event}
        className="w-20 h-20 rounded-xl shrink-0"
        imgClassName="w-20 h-20 object-cover rounded-xl"
      />

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold leading-snug line-clamp-2">{event.title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event preview"
            className="tap-target relative p-1 rounded-lg text-muted-foreground hover:bg-secondary shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
          <CalendarDays className="w-3 h-3 text-primary shrink-0" />
          {eventDateLong(event.date)}
        </p>
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Clock className="w-3 h-3 text-primary shrink-0" />
          {eventTime(event.date)}
        </p>
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <MapPin className="w-3 h-3 text-primary shrink-0" />
          <span className="truncate">{event.venue}</span>
        </p>

        <div className="flex items-center gap-3 mt-2 flex-wrap">
          <Link
            to={`/events/${event.id}`}
            className="text-xs font-semibold text-primary inline-flex items-center gap-1 hover:underline"
          >
            Event details
            <ArrowRight className="w-3 h-3" />
          </Link>
          <EventTicketButton event={event} />
        </div>
      </div>
    </div>
  );
}