import { Ticket } from "lucide-react";
import { cn } from "@/lib/utils";
import { ticketCta } from "@/lib/eventStatus";
import { base44 } from "@/api/base44Client";

// The single ticket call-to-action used by event cards, the map preview and the
// event details page. It only renders a destination that is stored on the event
// record, and never claims a purchase happened inside RaveUp.
//
// `asButton` is used inside cards, where the whole card is already a link and a
// nested anchor would be invalid.
export default function EventTicketButton({ event, asButton = false, size = "sm", className, onClick }) {
  const cta = ticketCta(event);
  if (!cta) return null;

  // Ticket clicks are recorded on the server as their own metric, kept apart
  // from views and interest. The link still opens even if the log fails.
  const trackClick = () => {
    base44.functions
      .invoke("trackActivity", { action: "ticket_click", event_id: event.id })
      .catch(() => {});
  };

  const shared = cn(
    "inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition-colors select-none shrink-0",
    size === "lg" ? "h-11 px-5 text-sm" : "h-7 px-3 text-[11px]",
    cta.disabled
      ? "bg-secondary text-muted-foreground cursor-not-allowed"
      : "gradient-primary text-white hover:opacity-90",
    className
  );

  const label = (
    <>
      <Ticket className="w-3.5 h-3.5" />
      {cta.label}
    </>
  );

  if (cta.disabled) {
    return <span className={shared}>{label}</span>;
  }

  if (asButton) {
    return (
      <button
        type="button"
        className={shared}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          trackClick();
          window.open(cta.url, "_blank", "noopener,noreferrer");
          onClick?.();
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <a
      href={cta.url}
      target="_blank"
      rel="noopener noreferrer"
      className={shared}
      onClick={(e) => {
        e.stopPropagation();
        trackClick();
        onClick?.();
      }}
    >
      {label}
    </a>
  );
}