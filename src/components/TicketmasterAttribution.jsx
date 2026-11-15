import { ExternalLink } from "lucide-react";

const TICKETMASTER_HOME = "https://www.ticketmaster.ca";

// Ticketmaster's API terms require the source to be credited and linked wherever
// their event data and artwork are shown. Only listings that came from Ticketmaster
// carry the credit; anything entered by an organiser or an admin carries nothing.
export default function TicketmasterAttribution({ event, className = "" }) {
  if (!event || event.source_name !== "Ticketmaster") return null;

  const href = event.ticket_url || event.event_url || TICKETMASTER_HOME;

  return (
    <p className={`text-[11px] text-muted-foreground leading-relaxed ${className}`}>
      Event data and artwork provided by{" "}
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="text-accent font-medium hover:underline inline-flex items-center gap-0.5"
      >
        Ticketmaster
        <ExternalLink className="w-3 h-3" aria-hidden="true" />
      </a>
      . RAVEUP is not the ticket seller.
    </p>
  );
}