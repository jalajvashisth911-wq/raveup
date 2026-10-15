import { Link, useNavigate } from "react-router-dom";
import { MapPin, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import EventImage from "@/components/EventImage";
import EventTicketButton from "@/components/EventTicketButton";
import { eventDateShort } from "@/lib/eventStatus";

const GENRE_STYLES = {
  Techno: "bg-fuchsia-500/20 text-fuchsia-300",
  House: "bg-cyan-500/20 text-cyan-300",
  Trance: "bg-blue-500/20 text-blue-300",
  "Drum & Bass": "bg-emerald-500/20 text-emerald-300",
  Dubstep: "bg-orange-500/20 text-orange-300",
  Hardstyle: "bg-red-500/20 text-red-300",
  EDM: "bg-pink-500/20 text-pink-300",
  Underground: "bg-zinc-500/20 text-zinc-300",
  Mixed: "bg-violet-500/20 text-violet-300",
};

export default function EventCard({ event, variant = "default" }) {
  const navigate = useNavigate();
  const genreStyle = GENRE_STYLES[event.genre] || GENRE_STYLES.Mixed;

  if (variant === "featured") {
    return (
      <Link to={`/events/${event.id}`} className="shrink-0 w-72 group">
        <div className="relative h-44 rounded-2xl overflow-hidden">
          <EventImage
            event={event}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <span className={cn("absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-sm", genreStyle)}>
            {event.genre}
          </span>
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <h3 className="font-heading font-bold text-white text-lg leading-tight">{event.title}</h3>
            <div className="flex items-center justify-between gap-2 mt-1.5">
              <div className="flex items-center gap-3 text-xs text-white/80">
                <span className="flex items-center gap-1">
                  <CalendarDays className="w-3 h-3" />
                  {eventDateShort(event.date)}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {event.city}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <EventTicketButton event={event} asButton />
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(`/events/${event.id}/map`);
                  }}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/15 text-white border border-white/30 backdrop-blur-sm hover:bg-white/25 transition-colors"
                >
                  <MapPin className="w-3 h-3" />
                  Map
                </button>
              </div>
            </div>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link to={`/events/${event.id}`} className="flex gap-3 p-3 rounded-2xl bg-card border border-border/50 hover:border-primary/30 transition-colors">
      <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
        <EventImage event={event} className="w-full h-full" imgClassName="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-heading font-semibold text-sm leading-tight truncate">{event.title}</h3>
          <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0", genreStyle)}>
            {event.genre}
          </span>
        </div>
        <p className="text-xs text-muted-foreground mt-1 truncate">{event.venue}</p>
        <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <CalendarDays className="w-3 h-3" />
            {eventDateShort(event.date)}
          </span>
          <span className="flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3" />
            {event.city}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-2">
          <EventTicketButton event={event} asButton />
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              navigate(`/events/${event.id}/map`);
            }}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition-colors"
          >
            <MapPin className="w-3 h-3" />
            Map
          </button>
        </div>
      </div>
    </Link>
  );
}