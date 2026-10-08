import { useState, useEffect, useCallback } from "react";
import { Search, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import EventCard from "@/components/EventCard";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { COUNTRY, PROVINCES, ALL_CITIES, getCities, getProvinceForCity } from "@/lib/canada";
import { cn } from "@/lib/utils";

const GENRES = ["All", "Techno", "House", "Trance", "Drum & Bass", "Dubstep", "Hardstyle", "EDM", "Underground", "Mixed"];

export default function Events() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("All");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");

  useEffect(() => {
    const savedCity = ALL_CITIES.includes(user?.data?.city) ? user.data.city : "";
    setProvince(user?.data?.province || getProvinceForCity(savedCity));
    setCity(savedCity);
  }, [user?.id]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const query = {
        status: "upcoming",
        country: COUNTRY,
        ...(genre !== "All" && { genre }),
        ...(province && { province }),
        ...(city && { city }),
        ...(search && {
          $or: [
            { title: { $regex: search, $options: "i" } },
            { venue: { $regex: search, $options: "i" } },
            { city: { $regex: search, $options: "i" } },
          ],
        }),
      };
      const res = await base44.entities.Event.filter(query, { sort: "date", limit: 50 });
      setEvents(res.items);
    } finally {
      setLoading(false);
    }
  }, [genre, search, province, city]);

  useEffect(() => {
    const timer = setTimeout(loadEvents, 300);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  return (
    <div className="px-5 pt-12 pb-6">
      <h1 className="font-heading text-2xl font-bold mb-1">Events</h1>
      <p className="text-xs text-muted-foreground mb-5">Showing events across {COUNTRY} 🇨🇦</p>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search events..."
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
          <select
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              setCity("");
            }}
            className="w-full h-9 pl-9 pr-3 rounded-md border border-input bg-card text-sm appearance-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">All provinces</option>
            {PROVINCES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="w-full h-9 px-3 rounded-md border border-input bg-card text-sm appearance-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">All cities</option>
          {getCities(province).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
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
          <p className="text-muted-foreground text-sm">
            No events found in {COUNTRY}. Try a different city, search, or genre.
          </p>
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