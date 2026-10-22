import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Check, X, CalendarDays, UserPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { respondToFriendRequest } from "@/lib/friends";
import UserAvatar from "@/components/UserAvatar";
import ReleaseNotice from "@/components/ReleaseNotice";
import { latestRelease, isLatestReleaseUnseen, markReleaseSeen } from "@/lib/appReleases";
import { format } from "date-fns";

// One place for everything that needs the person's attention: who asked to stay
// friends, and what has just been added to the event feed.
export default function NotificationBell() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState([]);
  const [events, setEvents] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [showRelease, setShowRelease] = useState(() => isLatestReleaseUnseen());

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;

    const load = async () => {
      const [req, ev] = await Promise.all([
        base44.entities.FriendRequest.filter(
          { recipient_id: user.id, status: "pending" },
          { sort: "-created_date", limit: 10 }
        ),
        base44.entities.Event.filter(
          { publication_status: "published", date: { $gte: new Date().toISOString() } },
          { sort: "-created_date", limit: 4 }
        ),
      ]);
      if (!alive) return;
      setRequests(req.items || []);
      setEvents(ev.items || []);
    };
    load().catch(() => {});

    // A request lands on screen wherever the person is in the app.
    const unsubRequests = base44.entities.FriendRequest.subscribe((event) => {
      if (event.type !== "create") return;
      const req = event.data;
      if (!req || req.recipient_id !== user.id || req.status !== "pending") return;
      setRequests((prev) => (prev.some((r) => r.id === req.id) ? prev : [req, ...prev]));

      // The pop carries their face and a one-tap accept, so a request can be
      // settled without opening anything.
      const popup = toast({
        duration: 8000,
        title: (
          <span className="flex items-center gap-2">
            <UserAvatar name={req.requester_name} size="sm" />
            <span className="truncate">{req.requester_name || "A raver"}</span>
          </span>
        ),
        description: "Wants to stay friends for future raves.",
        action: (
          <button
            type="button"
            onClick={async () => {
              await respond(req, "accepted");
              popup.dismiss();
            }}
            className="shrink-0 px-3 py-1.5 rounded-lg gradient-primary text-white text-xs font-semibold"
          >
            Accept
          </button>
        ),
      });
    });

    const unsubEvents = base44.entities.Event.subscribe((event) => {
      if (event.type !== "create") return;
      const ev = event.data;
      if (!ev || ev.publication_status !== "published") return;
      setEvents((prev) => (prev.some((e) => e.id === ev.id) ? prev : [ev, ...prev].slice(0, 4)));
      toast({ title: "New event just dropped", description: ev.title });
    });

    return () => {
      alive = false;
      unsubRequests();
      unsubEvents();
    };
  }, [user?.id]);

  const respond = async (req, status) => {
    setBusyId(req.id);
    try {
      await respondToFriendRequest(req.id, status);
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
      if (status === "accepted") {
        toast({
          title: `You and ${req.requester_name || "they"} are friends`,
          description: "Sort the next rave together from your profile.",
        });
      }
    } catch (e) {
      toast({ title: "Could not update the request", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const count = requests.length + (showRelease ? 1 : 0);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
      >
        <Bell className="w-5 h-5" />
        {count > 0 && (
          <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full gradient-primary text-white text-[10px] font-bold flex items-center justify-center">
            {count}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 z-50 w-[min(88vw,340px)] rounded-2xl bg-popover border border-border/60 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border/60">
              <p className="font-heading text-sm font-bold">Notifications</p>
            </div>

            <div className="max-h-[60vh] overflow-y-auto">
              {showRelease && (
                <ReleaseNotice
                  release={latestRelease()}
                  onDismiss={() => {
                    markReleaseSeen();
                    setShowRelease(false);
                  }}
                />
              )}
              <div className="px-4 pt-3 pb-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Friend requests
                </p>
              </div>
              {requests.length === 0 ? (
                <p className="px-4 py-3 text-xs text-muted-foreground">
                  No requests right now. Add crew members as friends and they'll show up here.
                </p>
              ) : (
                requests.map((req) => (
                  <div key={req.id} className="flex items-center gap-2.5 px-3 py-2">
                    <UserAvatar name={req.requester_name} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{req.requester_name || "A raver"}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {req.context || "Wants to stay friends"}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Accept request"
                      disabled={busyId === req.id}
                      onClick={() => respond(req, "accepted")}
                      className="p-1.5 rounded-lg bg-primary/20 text-primary hover:bg-primary/30 disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Decline request"
                      disabled={busyId === req.id}
                      onClick={() => respond(req, "declined")}
                      className="p-1.5 rounded-lg bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}

              <div className="px-4 pt-3 pb-1 border-t border-border/60 mt-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  New on RAVEUP
                </p>
              </div>
              {events.length === 0 ? (
                <p className="px-4 py-3 text-xs text-muted-foreground">Nothing new in the event feed yet.</p>
              ) : (
                events.map((ev) => (
                  <Link
                    key={ev.id}
                    to={`/events/${ev.id}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 hover:bg-secondary/60"
                  >
                    <CalendarDays className="w-4 h-4 text-accent shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{ev.title}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {ev.date ? format(new Date(ev.date), "EEE, MMM d") : "Date TBA"}
                        {ev.venue ? ` · ${ev.venue}` : ""}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>

            <Link
              to="/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-1.5 px-4 py-3 border-t border-border/60 text-xs font-medium text-primary"
            >
              <UserPlus className="w-3.5 h-3.5" />
              See your friends
            </Link>
          </div>
        </>
      )}
    </div>
  );
}