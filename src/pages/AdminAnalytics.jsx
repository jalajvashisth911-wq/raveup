import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2, ShieldAlert, TriangleAlert } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import StatCard from "@/components/analytics/StatCard";
import AnalyticsFilters from "@/components/analytics/AnalyticsFilters";
import ActivityTrendChart from "@/components/analytics/ActivityTrendChart";
import EventPerformanceTable from "@/components/analytics/EventPerformanceTable";

// The owner's dashboard. Every figure on this page comes back from the server
// function, which counts real records inside the chosen window — nothing here is
// a stored sample or a number the browser made up.

function pct(current, previous) {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export default function AdminAnalytics() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [filters, setFilters] = useState({
    range: "30d",
    from: "",
    to: "",
    event_id: "",
    include_admin: false,
  });
  const [data, setData] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    base44.entities.Event.filter({ publication_status: "published" }, { sort: "-date", limit: 100 })
      .then((res) => setEvents(res.items || []))
      .catch(() => setEvents([]));
  }, []);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    if (filters.range === "custom" && (!filters.from || !filters.to)) return;
    setLoading(true);
    setError(null);
    try {
      const payload = {
        range: filters.range,
        include_admin: filters.include_admin,
      };
      if (filters.event_id) payload.event_id = filters.event_id;
      if (filters.range === "custom") {
        payload.from = filters.from;
        payload.to = filters.to;
      }
      const res = await base44.functions.invoke("adminAnalytics", payload);
      setData(res.data);
    } catch (e) {
      setError(e?.message || "Could not load analytics.");
    } finally {
      setLoading(false);
    }
  }, [filters, isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  if (!isAdmin) {
    return (
      <div className="px-4 pt-16 text-center">
        <ShieldAlert className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
        <h1 className="font-heading text-lg font-bold">Admins only</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Analytics are private to the RAVEUP team.
        </p>
      </div>
    );
  }

  const summary = data?.summary;
  const previous = data?.previous;
  const days = data?.range?.days || 30;
  const compareLabel = `vs previous ${days} day${days === 1 ? "" : "s"}`;

  const card = (key, label, options = {}) => ({
    key,
    label,
    value: summary?.[key] ?? 0,
    delta: previous ? pct(summary?.[key] ?? 0, previous[key] ?? 0) : null,
    context: compareLabel,
    ...options,
  });

  const audience = summary
    ? [
        card("users_total", "Total registered users"),
        { key: "dau", label: "Daily active users", value: summary.dau, delta: null, context: "last 24 hours" },
        { key: "wau", label: "Weekly active users", value: summary.wau, delta: null, context: "last 7 days" },
        { key: "mau", label: "Monthly active users", value: summary.mau, delta: null, context: "last 30 days" },
        card("new_registrations", "New registrations"),
        card("returning_users", "Returning users"),
      ]
    : [];

  const eventStats = summary
    ? [
        { key: "events_total", label: "Events listed", value: summary.events_total, delta: null, context: "published" },
        card("event_views", "Event views"),
        card("unique_viewers", "Unique viewers"),
        card("interest_unique", "Interested users"),
        card("interest_clicks", "Interest clicks"),
        card("ticket_clicks", "Ticket link clicks"),
        card("event_interactions", "Event interactions"),
      ]
    : [];

  const crewStats = summary
    ? [
        card("crews_total", "Crews created"),
        card("join_requests", "Crew join requests"),
        card("crew_joins", "Crew joins accepted"),
        card("messages_total", "Messages sent"),
        card("friend_requests_total", "Friend requests"),
        card("profile_complete", "Profiles with a photo"),
      ]
    : [];

  return (
    <div className="px-3 pt-12 pb-8">
      <div className="flex items-center gap-2 mb-1">
        <Link to="/profile" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <h1 className="font-heading text-2xl font-bold">Analytics</h1>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Private to RAVEUP admins. Counted from real records in the selected window.
      </p>

      <AnalyticsFilters
        filters={filters}
        onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
        events={events}
        onRefresh={load}
        refreshing={loading}
      />

      {error && (
        <div className="mt-3 flex items-start gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/30">
          <TriangleAlert className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-xs text-destructive">{error}</p>
            <Button size="sm" variant="secondary" className="mt-2" onClick={load}>
              Try again
            </Button>
          </div>
        </div>
      )}

      {loading && !data && (
        <div className="py-20 flex flex-col items-center gap-2 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
          <p className="text-xs">Counting real records…</p>
        </div>
      )}

      {data && (
        <div className="mt-4 space-y-5">
          <section>
            <h2 className="font-heading text-sm font-bold mb-2">Audience</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {audience.map((item) => (
                <StatCard
                  key={item.key}
                  label={item.label}
                  value={item.value}
                  delta={item.delta}
                  context={item.context}
                />
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-heading text-sm font-bold mb-2">Events</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {eventStats.map((item) => (
                <StatCard
                  key={item.key}
                  label={item.label}
                  value={item.value}
                  delta={item.delta}
                  context={item.context}
                />
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-heading text-sm font-bold mb-2">Crews and social</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {crewStats.map((item) => (
                <StatCard
                  key={item.key}
                  label={item.label}
                  value={item.value}
                  delta={item.delta}
                  context={item.context}
                />
              ))}
              <StatCard
                label="Profile completion"
                value={summary.profile_rate}
                decimals={1}
                suffix="%"
                delta={null}
                context="accounts with a profile photo"
              />
            </div>
          </section>

          <ActivityTrendChart series={data.series} />

          <EventPerformanceTable rows={data.events} />

          <section className="rounded-2xl bg-card border border-border/50 p-4">
            <h2 className="font-heading text-sm font-bold mb-2">What these figures cover</h2>
            <ul className="space-y-1.5 text-[11px] text-muted-foreground">
              <li>
                <span className="text-emerald-300 font-semibold">Exact:</span> user totals, sign-ups,
                views, unique viewers, interests, interest clicks, ticket clicks, crews, join
                requests, crew joins, messages, friend requests, and the per-event table.
              </li>
              <li>
                <span className="text-amber-200 font-semibold">Partial:</span> retention is shown as
                returning users inside the window (not cohort retention); profile completion counts
                accounts with a profile photo; views and sign-ins are only recorded from the moment
                the tracking functions were deployed.
              </li>
              <li>
                <span className="text-muted-foreground font-semibold">Not available:</span> screen
                drop-off inside a page, notification delivery, and anything that happened before
                tracking existed.
              </li>
              {data.coverage?.capped && (
                <li className="text-amber-200">
                  This window holds more than 5,000 activity records, so the figures shown are from
                  the newest 5,000. Narrow the range for a complete count.
                </li>
              )}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}