import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, RefreshCw, CalendarClock, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import AdminEventReviewCard from "@/components/admin/AdminEventReviewCard";

const GROUPS = [
  { key: "published", title: "Ready to publish", hint: "Already passing every publication requirement." },
  { key: "needsReview", title: "Needs review", hint: "In the Toronto region but blocked by missing or unverified data." },
  { key: "outsideToronto", title: "Outside Toronto", hint: "Excluded from the feed — the venue is not inside the City of Toronto." },
];

export default function AdminEventReview() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [importing, setImporting] = useState(false);
  const { toast } = useToast();

  const isAdmin = user?.role === "admin";

  const handleImport = async () => {
    setImporting(true);
    try {
      const res = await base44.functions.invoke("importTicketmasterEvents", { pages: 3 });
      const data = res.data || {};
      toast({
        title: `Imported ${data.created ?? 0} new, refreshed ${data.updated ?? 0}`,
        description: `${data.published ?? 0} published · ${data.pendingReview ?? 0} need review · ${
          data.skippedOutsideRegion ?? 0
        } skipped outside Toronto.`,
      });
      await loadQueue();
    } catch (e) {
      toast({
        title: "Import failed",
        description: e.response?.data?.error || e.message,
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  const loadQueue = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("reviewEvents", {});
      setEvents(res.data?.events || []);
      setCounts(res.data?.counts || null);
    } catch (e) {
      setError("We couldn't load the review queue. Please try again.");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  if (!isAdmin) {
    return (
      <div className="px-5 pt-12 pb-6">
        <div className="text-center py-16 px-4 rounded-2xl bg-card border border-border/50">
          <ShieldAlert className="w-6 h-6 text-destructive mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            This page is restricted to administrators.
          </p>
          <Link to="/events" className="inline-block mt-4 text-xs text-primary font-medium">
            Back to events
          </Link>
        </div>
      </div>
    );
  }

  const grouped = {
    published: events.filter((e) => e.eligibility.eligible),
    needsReview: events.filter((e) => !e.eligibility.eligible && !e.eligibility.outsideToronto),
    outsideToronto: events.filter((e) => e.eligibility.outsideToronto),
  };

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h1 className="font-heading text-2xl font-bold">Event Review</h1>
        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" onClick={handleImport} disabled={importing || loading}>
            <Download className="w-3.5 h-3.5 mr-1.5" />
            {importing ? "Importing..." : "Import from Ticketmaster"}
          </Button>
          <Button variant="secondary" size="sm" onClick={loadQueue} disabled={loading}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Refresh
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground mb-5">
        Every event is checked against the same Toronto publication rules the public feed uses.
      </p>

      {counts && (
        <div className="grid grid-cols-3 gap-2 mb-5">
          <div className="p-3 rounded-2xl bg-card border border-border/50 text-center">
            <p className="font-heading text-xl font-bold text-primary">{counts.published}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Published</p>
          </div>
          <div className="p-3 rounded-2xl bg-card border border-border/50 text-center">
            <p className="font-heading text-xl font-bold text-amber-400">{counts.needsReview}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Needs review</p>
          </div>
          <div className="p-3 rounded-2xl bg-card border border-border/50 text-center">
            <p className="font-heading text-xl font-bold text-muted-foreground">{counts.outsideToronto}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Outside Toronto</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-card animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-14 px-4 rounded-2xl bg-card border border-border/50">
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={loadQueue}>
            Try again
          </Button>
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-14 px-4 rounded-2xl bg-card border border-border/50">
          <CalendarClock className="w-5 h-5 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">There are no events to review yet.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {GROUPS.map((group) => (
            <section key={group.key}>
              <div className="mb-3">
                <h2 className="font-heading text-lg font-bold">
                  {group.title} ({grouped[group.key].length})
                </h2>
                <p className="text-[11px] text-muted-foreground mt-0.5">{group.hint}</p>
              </div>
              {grouped[group.key].length === 0 ? (
                <div className="p-4 rounded-2xl bg-card border border-border/50">
                  <p className="text-xs text-muted-foreground">Nothing here right now.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {grouped[group.key].map((event) => (
                    <AdminEventReviewCard key={event.id} event={event} onChanged={loadQueue} />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}