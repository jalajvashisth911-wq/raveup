import { useEffect, useRef } from "react";
import { CalendarDays, MapPin } from "lucide-react";
import EventImage from "@/components/EventImage";
import { eventDateShort, eventTime } from "@/lib/eventStatus";
import { cn } from "@/lib/utils";

// The events the map is currently showing. Selecting one picks the same event a
// marker tap picks, so the list and the pins never disagree, and the chosen row
// is scrolled into view when a marker is tapped.
export default function VisibleEventsPanel({ events, total, selectedId, onSelect }) {
  const selectedRow = useRef(null);

  useEffect(() => {
    selectedRow.current?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  return (
    <div className="mt-4 rounded-2xl bg-card border border-border/50 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/50">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Events in this area
        </p>
        <span className="text-xs text-muted-foreground shrink-0">
          {events.length} of {total}
        </span>
      </div>

      {events.length === 0 ? (
        <p className="px-4 py-6 text-xs text-muted-foreground text-center leading-relaxed">
          No events where the map is looking right now. Pan the map or zoom out to find more.
        </p>
      ) : (
        <ul className="max-h-[44vh] overflow-y-auto divide-y divide-border/50">
          {events.map((event) => {
            const active = event.id === selectedId;
            return (
              <li key={event.id} ref={active ? selectedRow : null}>
                <button
                  type="button"
                  onClick={() => onSelect(event)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors",
                    active ? "bg-primary/10" : "hover:bg-secondary/60"
                  )}
                >
                  <EventImage
                    event={event}
                    className="w-12 h-12 rounded-lg shrink-0"
                    imgClassName="w-12 h-12 object-cover rounded-lg"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold leading-snug truncate">{event.title}</p>
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                      <CalendarDays className="w-3 h-3 shrink-0" />
                      {eventDateShort(event.date)} · {eventTime(event.date)}
                    </p>
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{event.venue}</span>
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}