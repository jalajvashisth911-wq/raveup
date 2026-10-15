import { useState, useEffect, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, ZoomControl } from "react-leaflet";
import { Link } from "react-router-dom";
import { Search, List, Map as MapIcon, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { MAPBOX_TILE_URL, MAPBOX_ATTRIBUTION, isMapboxConfigured } from "@/lib/mapboxConfig";
import { eventIcon } from "@/components/map/venueIcons";
import { PROVINCES, getCities } from "@/lib/canada";
import EventCard from "@/components/EventCard";
import { format } from "date-fns";
import "leaflet/dist/leaflet.css";

const GENRES = ["Techno", "House", "Trance", "Drum & Bass", "Dubstep", "Hardstyle", "EDM", "Underground", "Mixed"];
const DATE_PRESETS = [
  { value: "all", label: "All upcoming" },
  { value: "next-30", label: "Next 30 days" },
  { value: "next-90", label: "Next 90 days" },
];

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

function buildQuery({ search, province, city, genre, datePreset, withCoords }) {
  const q = { status: "upcoming" };
  q.lat = withCoords ? { $exists: true } : { $exists: false };
  if (province) q.province = province;
  if (city) q.city = city;
  if (genre) q.genre = genre;
  if (search.trim()) q.title = { $regex: search.trim(), $options: "i" };
  if (datePreset !== "all") {
    const now = new Date();
    const days = datePreset === "next-30" ? 30 : 90;
    q.date = { $gte: now.toISOString(), $lt: new Date(now.getTime() + days * 86400000).toISOString() };
  }
  return q;
}

export default function EventMap() {
  const [events, setEvents] = useState([]);
  const [missingCount, setMissingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("map");
  const [search, setSearch] = useState("");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [genre, setGenre] = useState("");
  const [datePreset, setDatePreset] = useState("all");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await base44.entities.Event.filter(
        buildQuery({ search, province, city, genre, datePreset, withCoords: true }),
        { sort: "date", limit: 100 }
      );
      // Dedupe by event id so no event has duplicate markers.
      const seen = new Map();
      for (const ev of res.items) seen.set(ev.id, ev);
      setEvents([...seen.values()]);

      // Only count missing-coord events when no filters are active — avoids an
      // extra SDK call on every search keystroke.
      const hasFilters = search.trim() || province || city || genre || datePreset !== "all";
      if (hasFilters) {
        setMissingCount(0);
      } else {
        const mc = await base44.entities.Event.count(
          buildQuery({ search, province, city, genre, datePreset, withCoords: false })
        ).catch(() => 0);
        setMissingCount(mc);
      }
    } catch (e) {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [search, province, city, genre, datePreset]);

  useEffect(() => {
    const timer = setTimeout(loadEvents, 350);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  const configured = isMapboxConfigured();
  const tileUrl = configured
    ? MAPBOX_TILE_URL
    : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  const tileAttribution = configured ? MAPBOX_ATTRIBUTION : "&copy; OpenStreetMap &copy; CARTO";
  const cities = getCities(province);

  return (
    <div className="px-5 pt-12 pb-6">
      <h1 className="font-heading text-2xl font-bold mb-1">Events Across Canada</h1>
      <p className="text-sm text-muted-foreground mb-4">
        Browse every RaveUp event on the map or as a list.
      </p>

      {/* Filters */}
      <div className="space-y-3 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events..."
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              setCity("");
            }}
            className={SELECT_CLASS}
          >
            <option value="">All provinces</option>
            {PROVINCES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          <select value={city} onChange={(e) => setCity(e.target.value)} className={SELECT_CLASS}>
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select value={genre} onChange={(e) => setGenre(e.target.value)} className={SELECT_CLASS}>
            <option value="">All genres</option>
            {GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value)}
            className={SELECT_CLASS}
          >
            {DATE_PRESETS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-2 mb-4">
        <Button
          size="sm"
          variant={mode === "map" ? "default" : "secondary"}
          onClick={() => setMode("map")}
        >
          <MapIcon className="w-4 h-4 mr-1.5" />
          Map
        </Button>
        <Button
          size="sm"
          variant={mode === "list" ? "default" : "secondary"}
          onClick={() => setMode("list")}
        >
          <List className="w-4 h-4 mr-1.5" />
          List
        </Button>
      </div>

      {missingCount > 0 && (
        <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-200">
            {missingCount} event{missingCount === 1 ? "" : "s"} hidden — missing location data.
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-16 rounded-2xl bg-card border border-border/50">
          <p className="text-sm text-muted-foreground">No events match your filters.</p>
        </div>
      ) : mode === "list" ? (
        <div className="space-y-3">
          {events.map((ev) => (
            <EventCard key={ev.id} event={ev} />
          ))}
        </div>
      ) : (
        <>
          {!configured && (
            <div className="mb-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-200">
                Showing free map tiles. Add a Mapbox public token in <code>src/lib/mapboxConfig.js</code> to
                switch to Mapbox.
              </p>
            </div>
          )}
          <div
            className="rounded-2xl overflow-hidden border border-border/50 mb-3"
            style={{ height: "60vh", minHeight: "380px" }}
          >
            <MapContainer
              center={[56.13, -106.35]}
              zoom={4}
              scrollWheelZoom
              zoomControl={false}
              style={{ height: "100%", width: "100%", background: "#0d0d1a" }}
            >
              <TileLayer
                url={tileUrl}
                attribution={tileAttribution}
                tileSize={configured ? 512 : 256}
                zoomOffset={configured ? -1 : 0}
              />
              <ZoomControl position="bottomright" />
              {events.map(
                (ev) =>
                  ev.lat &&
                  ev.lng && (
                    <Marker key={ev.id} position={[ev.lat, ev.lng]} icon={eventIcon}>
                      <Popup>
                        <div style={{ minWidth: "200px", color: "#333" }}>
                          {ev.image_url && (
                            <img
                              src={ev.image_url}
                              alt=""
                              style={{
                                width: "100%",
                                height: "80px",
                                objectFit: "cover",
                                borderRadius: "8px",
                                marginBottom: "6px",
                              }}
                            />
                          )}
                          <strong style={{ fontSize: "13px" }}>{ev.title}</strong>
                          <div style={{ fontSize: "11px", color: "#666", marginTop: "2px" }}>
                            {format(new Date(ev.date), "EEE, MMM d, yyyy")}
                          </div>
                          <div style={{ fontSize: "11px", color: "#666" }}>
                            {ev.venue} · {ev.city}
                          </div>
                          <Link
                            to={`/events/${ev.id}`}
                            style={{
                              display: "inline-block",
                              marginTop: "6px",
                              fontSize: "11px",
                              color: "#7c3aed",
                              fontWeight: 600,
                            }}
                          >
                            View Event →
                          </Link>
                        </div>
                      </Popup>
                    </Marker>
                  )
              )}
            </MapContainer>
          </div>
          <p className="text-xs text-muted-foreground">
            {events.length} event{events.length === 1 ? "" : "s"} shown. Tap a marker for a preview.
          </p>
        </>
      )}
    </div>
  );
}