import { useState, useEffect, useCallback, useRef } from "react";
import { MapContainer, TileLayer, ZoomControl } from "react-leaflet";
import { Search, List, Map as MapIcon, AlertTriangle, Moon } from "lucide-react";
import { isTonight } from "@/lib/eventStatus";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { MAPBOX_TILE_URL, MAPBOX_ATTRIBUTION, isMapboxConfigured } from "@/lib/mapboxConfig";
import MapClusterLayer from "@/components/map/MapClusterLayer";
import MapViewportWatcher from "@/components/map/MapViewportWatcher";
import VisibleEventsPanel from "@/components/map/VisibleEventsPanel";

import SelectedEventCard from "@/components/map/SelectedEventCard";
import EventCard from "@/components/EventCard";
import FilterDrawer from "@/components/FilterDrawer";
import useEventFilters from "@/lib/useEventFilters";
import "leaflet/dist/leaflet.css";

const GENRES = ["Techno", "House", "Trance", "Drum & Bass", "Dubstep", "Hardstyle", "EDM", "Psytrance", "Underground", "Mixed"];
const DATE_PRESETS = [
  { value: "all", label: "All upcoming" },
  { value: "next-30", label: "Next 30 days" },
  { value: "next-90", label: "Next 90 days" },
];

// Markers only ever use coordinates verified to be inside the City of Toronto,
// so the map is centred there.
const TORONTO_POSITION = [43.73, -79.45];

export default function EventMap() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState("map");
  const { search, genre, datePreset, setSearch, setGenre, setDatePreset } = useEventFilters();
  const [selectedId, setSelectedId] = useState(null);
  const [bounds, setBounds] = useState(null);
  const [tonightOnly, setTonightOnly] = useState(false);
  const reloadTimer = useRef(null);
  const handleViewport = useCallback((next) => setBounds(next), []);

  // Same server-side records, same eligibility rules, same expiration rules as
  // the event list — markers can never disagree with the cards.
  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("getTorontoEvents", {
        genre,
        search,
        datePreset,
      });
      const items = res.data?.events || [];
      const seen = new Map();
      for (const item of items) seen.set(item.id, item);
      setEvents([...seen.values()]);
    } catch (e) {
      setError("We couldn't load the event map right now. Please try again.");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [search, genre, datePreset]);

  useEffect(() => {
    const timer = setTimeout(loadEvents, 350);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  // An event that is imported, edited, cancelled or removed shows up here on its
  // own: the feed is re-read from the server, which is the only place the
  // publication rules are applied, so a cancelled event leaves the map too.
  useEffect(() => {
    const unsubscribe = base44.entities.Event.subscribe(() => {
      clearTimeout(reloadTimer.current);
      reloadTimer.current = setTimeout(loadEvents, 800);
    });
    return () => {
      clearTimeout(reloadTimer.current);
      unsubscribe();
    };
  }, [loadEvents]);

  // The night filter narrows both the pins and the list, so the two always agree.
  const mapEvents = tonightOnly ? events.filter(isTonight) : events;

  const selected = mapEvents.find((event) => event.id === selectedId) || null;

  // Only the events the map is actually looking at, so the list beside it matches
  // the pins on screen. Before the map has reported a view, everything is listed.
  const visibleEvents = bounds
    ? mapEvents.filter(
        (event) =>
          typeof event.lat === "number" &&
          typeof event.lng === "number" &&
          event.lat >= bounds.south &&
          event.lat <= bounds.north &&
          event.lng >= bounds.west &&
          event.lng <= bounds.east
      )
    : mapEvents;

  const configured = isMapboxConfigured();
  const tileUrl = configured
    ? MAPBOX_TILE_URL
    : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  const tileAttribution = configured ? MAPBOX_ATTRIBUTION : "&copy; OpenStreetMap &copy; CARTO";

  return (
    <div className="px-5 pt-12 pb-6">
      <h1 className="font-heading text-2xl font-bold mb-1">Toronto Event Map</h1>
      <p className="text-sm text-muted-foreground mb-4">
        Verified RaveUp events across the City of Toronto, each placed at its real venue.
      </p>

      <div className="space-y-3 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, artists or venues..."
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <FilterDrawer
            label="All genres"
            value={genre}
            options={[{ value: "", label: "All genres" }, ...GENRES.map((g) => ({ value: g, label: g }))]}
            onChange={setGenre}
          />
          <FilterDrawer
            label="Date range"
            value={datePreset}
            options={DATE_PRESETS}
            onChange={setDatePreset}
          />
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <Button size="sm" variant={mode === "map" ? "default" : "secondary"} onClick={() => setMode("map")}>
          <MapIcon className="w-4 h-4 mr-1.5" />
          Map
        </Button>
        <Button size="sm" variant={mode === "list" ? "default" : "secondary"} onClick={() => setMode("list")}>
          <List className="w-4 h-4 mr-1.5" />
          List
        </Button>
        <Button
          size="sm"
          variant={tonightOnly ? "default" : "secondary"}
          onClick={() => setTonightOnly((value) => !value)}
          className="ml-auto"
        >
          <Moon className="w-4 h-4 mr-1.5" />
          Tonight
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="text-center py-14 px-4 rounded-2xl bg-card border border-border/50">
          <AlertTriangle className="w-5 h-5 text-amber-500 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={loadEvents}>
            Try again
          </Button>
        </div>
      ) : mapEvents.length === 0 ? (
        <div className="text-center py-16 rounded-2xl bg-card border border-border/50 px-4">
          <p className="text-sm text-muted-foreground">
            {tonightOnly
              ? "Nothing on tonight in Toronto with these filters. Turn off Tonight to see the rest of the calendar."
              : "No verified Toronto events match these filters, so there is nothing to map yet."}
          </p>
        </div>
      ) : mode === "list" ? (
        <div className="space-y-3">
          {mapEvents.map((ev) => (
            <EventCard key={ev.id} event={ev} />
          ))}
        </div>
      ) : (
        <>
          <div
            className="rounded-2xl overflow-hidden border border-border/50"
            style={{ height: "60vh", minHeight: "380px" }}
          >
            <MapContainer
              center={TORONTO_POSITION}
              zoom={11}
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
              <MapViewportWatcher onChange={handleViewport} />
              <MapClusterLayer
                events={mapEvents}
                selectedId={selectedId}
                onSelect={(event) => setSelectedId(event.id)}
              />
            </MapContainer>
          </div>

          <SelectedEventCard event={selected} onClose={() => setSelectedId(null)} />

          <VisibleEventsPanel
            events={visibleEvents}
            total={mapEvents.length}
            selectedId={selectedId}
            onSelect={(event) => setSelectedId(event.id)}
          />
        </>
      )}
    </div>
  );
}