import { useState, useEffect, useCallback } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import EventCard from "@/components/EventCard";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

const GENRES = ["All", "Techno", "House", "Trance", "Drum & Bass", "Dubstep", "Hardstyle", "EDM", "Underground", "Mixed"];

export default function Events() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("All");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const query = {
        status: "upcoming",
        ...(genre !== "All" && { genre }),
        ...(search && { title: { $regex: search, $options: "i" } }),
      };
      const res = await base44.entities.Event.filter(query, { sort: "date", limit: 50 });
      setEvents(res.items);
    } finally {
      setLoading(false);
    }
  }, [genre, search]);

  useEffect(() => {
    const timer = setTimeout(loadEvents, 300);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  return (
    <div className="px-5 pt-12 pb-6">
      <h1 className="font-heading text-2xl font-bold mb-5">Events</h1>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search events..."
          className="pl-10"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 mb-5 pb-1">
        {GENRES.map((g) => (
          <button
            key={g}
            onClick={() => setGenre(g)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all shrink-0",
              genre === g
                ? "gradient-primary text-white"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            )}
          >
            {g}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-card animate-pulse" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-muted-foreground text-sm">No events found. Try a different search or genre.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}