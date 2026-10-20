import { CalendarDays, MapPin, Ticket, User } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import EventImage from "@/components/EventImage";
import { eventDateLong, eventTime, isValidExternalUrl } from "@/lib/eventStatus";

// How the event will look inside the app, rendered from the values on screen so
// an admin can check a new event before it ever reaches the live feed.
export default function EventPreviewDialog({ open, onOpenChange, event }) {
  const ticketUrl = isValidExternalUrl(event?.ticket_url) ? event.ticket_url : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">Event preview</DialogTitle>
          <DialogDescription>Exactly how this event will read in RAVEUP once published.</DialogDescription>
        </DialogHeader>

        <div className="rounded-2xl overflow-hidden border border-border/60 bg-card">
          <EventImage event={event} className="w-full h-40" />
          <div className="p-4 space-y-2">
            <p className="text-[11px] font-semibold text-primary uppercase tracking-wider">{event?.genre}</p>
            <h3 className="font-heading text-lg font-bold leading-tight">{event?.title || "Untitled event"}</h3>
            {event?.date && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5" />
                {eventDateLong(event.date)} · {eventTime(event.date)}
                {event.end_date ? ` – ${eventTime(event.end_date)}` : ""}
              </p>
            )}
            {event?.venue && (
              <p className="text-xs text-muted-foreground flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>
                  {event.venue}
                  {event.address ? ` · ${event.address}` : ""}
                </span>
              </p>
            )}
            {event?.organizer && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                {event.organizer}
              </p>
            )}
            {event?.age_restriction && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                {event.age_restriction}
              </p>
            )}
            {event?.description && (
              <p className="text-xs text-foreground/80 whitespace-pre-line pt-1">{event.description}</p>
            )}
            {ticketUrl && (
              <Button asChild size="sm" className="w-full mt-2">
                <a href={ticketUrl} target="_blank" rel="noopener noreferrer">
                  <Ticket className="w-4 h-4 mr-1.5" />
                  Tickets
                </a>
              </Button>
            )}
          </div>
        </div>

        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Close preview
        </Button>
      </DialogContent>
    </Dialog>
  );
}