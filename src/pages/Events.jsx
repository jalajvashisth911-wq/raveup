import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Search, CalendarDays, AlertTriangle, Map as MapIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import EventCard from "@/components/EventCard";
import FilterDrawer from "@/components/FilterDrawer";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import useEventFilters from "@/lib/useEventFilters";
import { cn } from "@/lib/utils";
import useLiveEvents from "@/lib/useLiveEvents";
import PullToRefresh from "@/components/PullToRefresh";

const GENRES = [
  "All",
  "Techno",
  "House",
  "Trance",
  "Drum & Bass",
  "Dubstep",
  "Hardstyle",
  "EDM",
  "Psytrance",
  "Underground",
  "Mixed",
];

const DATE_PRESETS = [
  { value: "all", label: "All upcoming" },
  { value: "next-30", label: "Next 30 days" },
  { value: "next-90", label: "Next 90 days" },
];

export default function Events() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { search, genre, datePreset, setSearch, setGenre, setDatePreset } = useEventFilters({
    genre: "All",
  });

  // Every result comes from the server-side Toronto eligibility gate, so search
  // and filters can never surface an unverified, expired or out-of-region event.
  const loadEvents = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("getTorontoEvents", {
        genre: genre === "All" ? "" : genre,
        search,
        datePreset,
      });
      setEvents(res.data?.events || []);
    } catch (e) {
      setError("We couldn't load events right now. Please try again.");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [genre, search, datePreset]);

  useEffect(() => {
    const timer = setTimeout(loadEvents, 300);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  // An event added, edited, published or removed shows up here on its own —
  // nobody has to reload the app to see it.
  useLiveEvents(() => loadEvents(true));

  const filtered = !!(search || genre !== "All" || datePreset !== "all");

  return (
    <PullToRefresh onRefresh={() => loadEvents(true)}>
    <div className="px-3 pt-12 pb-6">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h1 className="font-heading text-2xl font-bold mb-1">Toronto Events</h1>
          <p className="text-xs text-muted-foreground">
            Verified electronic music events inside the City of Toronto
          </p>
        </div>
        <Button asChild size="sm" variant="secondary" className="shrink-0">
          <Link to="/map">
            <MapIcon className="w-4 h-4 mr-1.5" />
            Explore Map
          </Link>
        </Button>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search events, artists or venues..."
          className="pl-10"
        />
      </div>

      <div className="mb-4">
        <FilterDrawer
          label="All upcoming"
          value={datePreset}
          icon={CalendarDays}
          options={DATE_PRESETS}
          onChange={setDatePreset}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 mb-5 pb-1">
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
            <div key={i} className="h-[68px] rounded-2xl bg-card animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-14 px-4 rounded-2xl bg-card border border-border/50">
          <AlertTriangle className="w-5 h-5 text-amber-500 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => loadEvents()}>
            Try again
          </Button>
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-14 px-4 rounded-2xl bg-card border border-border/50">
          <p className="text-sm text-muted-foreground">
            {filtered
              ? "No upcoming events match these filters."
              : "No verified Toronto events are available yet."}
          </p>
          {!filtered && (
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
              An event is published only once its venue is confirmed to be inside Toronto, its artwork is
              genuine event artwork, and an official event or ticket page is on file.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground text-center mt-6 leading-relaxed">
        Listings and artwork supplied by{" "}
        <a
          href="https://www.ticketmaster.ca"
          target="_blank"
          rel="noreferrer"
          className="text-accent font-medium hover:underline"
        >
          Ticketmaster
        </a>{" "}
        remain theirs. RAVEUP is not the ticket seller.
      </p>
    </div>
    </PullToRefresh>
  );
}