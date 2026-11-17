import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/nav/BackButton";
import { ShieldAlert, RefreshCw, MapPinned, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import VenueMapEditor from "@/components/admin/VenueMapEditor";
import MapReviewQueue from "@/components/admin/MapReviewQueue";
import MapSubmissionsQueue from "@/components/admin/MapSubmissionsQueue";
import VenueLibrarySummary from "@/components/admin/VenueLibrarySummary";
import { cn } from "@/lib/utils";

// The venue map library, for admins.
//
// One verified map per venue, shared by every event held there, so a club with
// twenty-six events is mapped once instead of twenty-six times. The list is the
// app's real venue catalogue: the venues its events are actually held at, plus any
// venue record already created, with the map status of each shown plainly so a
// missing map is a diagnosis rather than a surprise.
export default function AdminVenues() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [venuesRes, namesRes, countsRes] = await Promise.all([
        base44.entities.Venue.list({ limit: 300 }),
        base44.entities.Event.list({ distinct: "venue", limit: 500 }),
        base44.entities.Event.aggregate({
          query: { publication_status: "published" },
          groupBy: "venue",
        }),
      ]);

      const counts = Object.fromEntries((countsRes.rows || []).map((row) => [row.venue, row.count]));
      const records = Object.fromEntries((venuesRes.items || []).map((venue) => [venue.name, venue]));
      const names = new Set([
        ...(namesRes.items || []),
        ...(venuesRes.items || []).map((venue) => venue.name),
      ]);

      setRows(
        [...names]
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b))
          .map((name) => ({ name, count: counts[name] || 0, venue: records[name] || null }))
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  // A venue with no record yet is prefilled from an event held there, so the
  // address and coordinates never have to be typed twice.
  const openVenue = async (row) => {
    if (row.venue) {
      setActive({ name: row.name, initial: row.venue });
      return;
    }
    setActive({ name: row.name, initial: { name: row.name } });
    const res = await base44.entities.Event.filter(
      { venue: row.name },
      {
        sort: "-created_date",
        limit: 1,
        fields: ["address", "city", "province", "lat", "lng", "source_venue_id"],
      }
    );
    const event = res.items[0];
    if (!event) return;
    setActive((current) =>
      current?.name === row.name
        ? {
            name: row.name,
            initial: {
              name: row.name,
              address: event.address || "",
              city: event.city || "",
              province: event.province || "",
              lat: event.lat,
              lng: event.lng,
              source_venue_id: event.source_venue_id || "",
            },
          }
        : current
    );
  };

  if (!isAdmin) {
    return (
      <div className="px-5 pt-12 pb-6">
        <div className="text-center py-16 px-4 rounded-2xl bg-card border border-border/50">
          <ShieldAlert className="w-6 h-6 text-destructive mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">This page is restricted to administrators.</p>
          <Link to="/events" className="inline-block mt-4 text-xs text-primary font-medium">
            Back to events
          </Link>
        </div>
      </div>
    );
  }

  const statusOf = (row) => {
    if (!row.venue) {
      return {
        label: "No venue record",
        className: "bg-secondary text-muted-foreground",
        hint: "Events here use the geographic map of their verified address.",
      };
    }
    if (row.venue.map_image_url) {
      return {
        label: row.venue.verification_status === "verified" ? "Detailed map verified" : "Detailed map on file",
        className: "bg-emerald-500/15 text-emerald-300",
        hint: row.venue.map_source_url
          ? `Published at ${row.venue.map_source_url}`
          : "Shared by every event at this venue.",
      };
    }
    if (!row.venue.address || typeof row.venue.lat !== "number" || typeof row.venue.lng !== "number") {
      return {
        label: "Venue data needs correction",
        className: "bg-amber-500/15 text-amber-300",
        hint: "Add the verified address and coordinates before attaching a map.",
      };
    }
    if (row.venue.floor_plan_needed) {
      return {
        label: "Floor plan required",
        className: "bg-amber-500/15 text-amber-300",
        hint: row.venue.notes || "Flagged for a verified floor plan. Events here use the venue's geographic map.",
      };
    }
    return {
      label: "Geographic fallback active",
      className: "bg-secondary text-muted-foreground",
      hint: "No published floor plan is attached yet.",
    };
  };

  return (
    <div className="px-5 pt-12 pb-6">
      <BackButton fallback="/profile" className="mb-1" />
      <div className="flex items-start justify-between gap-3 mb-1">
        <h1 className="font-heading text-2xl font-bold">Venue Maps</h1>
        <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>
      <p className="text-xs text-muted-foreground mb-5">
        One verified map per venue, reused by every event held there. Only maps published by the venue, the
        organiser or an authorised source are attached, and the places positioned on a map are the venue's own.
      </p>

      {!loading && rows.length > 0 && <VenueLibrarySummary venues={rows} />}

      {!loading && <MapSubmissionsQueue onChanged={load} />}

      {!loading && <MapReviewQueue onChanged={load} />}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-card animate-pulse" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="text-center py-14 px-4 rounded-2xl bg-card border border-border/50">
          <MapPinned className="w-5 h-5 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No venues yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => {
            const status = statusOf(row);
            return (
              <button
                key={row.name}
                type="button"
                onClick={() => openVenue(row)}
                className="w-full text-left p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{row.name}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {row.count} published event{row.count === 1 ? "" : "s"}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-medium", status.className)}>
                        {status.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1.5 truncate">{status.hint}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Dialog open={!!active} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading">{active?.name}</DialogTitle>
            <DialogDescription>
              The map attached here is shown to every event at this venue that has no map of its own.
            </DialogDescription>
          </DialogHeader>
          {active && (
            <VenueMapEditor
              key={active.name}
              initial={active.initial}
              onSaved={load}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}