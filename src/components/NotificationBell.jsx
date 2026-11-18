import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Check, X, CalendarDays, UserPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { respondToFriendRequest } from "@/lib/friends";
import UserAvatar from "@/components/UserAvatar";
import ReleaseNotice from "@/components/ReleaseNotice";
import CrewRequestList from "@/components/notifications/CrewRequestList";
import NotificationList, { NotificationCentreActions } from "@/components/notifications/NotificationList";
import { loadCrewRequests, respondToCrewRequest } from "@/lib/crewRequests";
import { latestRelease, isLatestReleaseUnseen, markReleaseSeen } from "@/lib/appReleases";
import { format } from "date-fns";

// One place for everything that needs the person's attention: who asked to stay
// friends, and what has just been added to the event feed.
export default function NotificationBell() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState([]);
  const [crewRequests, setCrewRequests] = useState([]);
  const [events, setEvents] = useState([]);
  const [busyId, setBusyId] = useState(null);
  // The durable feed: records the server created for this person from verified events.
  const [feed, setFeed] = useState([]);
  const [showRelease, setShowRelease] = useState(() => isLatestReleaseUnseen());
  // Read state lives in the database, so it is the same on every device.
  const [readKeys, setReadKeys] = useState([]);
  const [readRecordId, setReadRecordId] = useState(null);
  const panelRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;

    const load = async () => {
      const [req, crewReq, ev, reads, notes] = await Promise.all([
        base44.entities.FriendRequest.filter(
          { recipient_id: user.id, status: "pending" },
          { sort: "-created_date", limit: 10 }
        ),
        loadCrewRequests(user.id),
        base44.entities.Event.filter(
          { publication_status: "published", date: { $gte: new Date().toISOString() } },
          { sort: "-created_date", limit: 4 }
        ),
        base44.entities.NotificationRead.list({ limit: 1 }),
        base44.entities.Notification.filter(
          { user_id: user.id },
          { sort: "-created_date", limit: 20 }
        ),
      ]);
      if (!alive) return;
      setRequests(req.items || []);
      setCrewRequests(crewReq || []);
      setEvents(ev.items || []);
      setFeed(notes.items || []);
      const record = (reads.items || [])[0];
      setReadRecordId(record?.id || null);
      setReadKeys(Array.isArray(record?.keys) ? record.keys : []);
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

    // Join requests for crews this person leads, answered straight from the bell.
    const unsubCrew = base44.entities.CrewMembership.subscribe((event) => {
      const mem = event.data;
      if (!mem || mem.crew_leader_id !== user.id) return;
      if (event.type === "create") {
        if (mem.status !== "pending") return;
        setCrewRequests((prev) => (prev.some((m) => m.id === mem.id) ? prev : [mem, ...prev]));
        return;
      }
      // Answered here or on the crew page: either way it leaves the list.
      if (event.type === "delete" || mem.status !== "pending") {
        setCrewRequests((prev) => prev.filter((m) => m.id !== mem.id));
      }
    });

    const unsubEvents = base44.entities.Event.subscribe((event) => {
      if (event.type !== "create") return;
      const ev = event.data;
      if (!ev || ev.publication_status !== "published") return;
      setEvents((prev) => (prev.some((e) => e.id === ev.id) ? prev : [ev, ...prev].slice(0, 4)));
      toast({ title: "New event just dropped", description: ev.title });
    });

    const unsubFeed = base44.entities.Notification.subscribe((event) => {
      if (event.type !== "create") return;
      const note = event.data;
      if (!note || note.user_id !== user.id) return;
      setFeed((prev) => (prev.some((n) => n.id === note.id) ? prev : [note, ...prev].slice(0, 20)));
    });

    return () => {
      alive = false;
      unsubRequests();
      unsubCrew();
      unsubEvents();
      unsubFeed();
    };
  }, [user?.id]);

  // Tapping anywhere outside the panel closes it, and that same tap still
  // reaches whatever the person was aiming at (find, join, a card, a link).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      if (triggerRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const markRead = (keys) => {
    const fresh = keys.filter((key) => !readKeys.includes(key));
    if (fresh.length === 0) return;
    const next = [...readKeys, ...fresh];
    setReadKeys(next);
    const save = readRecordId
      ? base44.entities.NotificationRead.update(readRecordId, { keys: next })
      : base44.entities.NotificationRead.create({ keys: next }).then((rec) => {
          if (rec?.id) setReadRecordId(rec.id);
        });
    save.catch(() => {});
  };

  // Opening the panel marks what is on screen as read. Closing never does.
  const openPanel = () => {
    setOpen(true);
    markRead([
      ...requests.map((req) => `fr:${req.id}`),
      ...crewRequests.map((mem) => `cr:${mem.id}`),
      ...events.map((ev) => `ev:${ev.id}`),
    ]);
  };

  const markFeedRead = () => {
    setFeed((prev) => prev.map((note) => ({ ...note, read: true })));
    base44.entities.Notification.updateMany(
      { user_id: user.id, read: false },
      { $set: { read: true } }
    ).catch(() => {});
  };

  const openNote = (note) => {
    setOpen(false);
    if (note?.read) return;
    setFeed((prev) => prev.map((n) => (n.id === note.id ? { ...n, read: true } : n)));
    base44.entities.Notification.update(note.id, { read: true }).catch(() => {});
  };

  const clearFeed = () => {
    setFeed([]);
    base44.entities.Notification.deleteMany({ user_id: user.id }).catch(() => {});
  };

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

  const respondCrew = async (mem, status) => {
    setBusyId(mem.id);
    try {
      await respondToCrewRequest(mem.id, status);
      setCrewRequests((prev) => prev.filter((m) => m.id !== mem.id));
      if (status === "accepted") {
        toast({
          title: `${mem.user_name || "They"} joined ${mem.crew_name || "your crew"}`,
          description: "They can see the plan and post in the crew chat now.",
        });
      }
    } catch (e) {
      toast({
        title: "Could not answer that request",
        description:
          e?.response?.data?.error || "Please try again from the crew page.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const unreadCount =
    feed.filter((note) => !note.read).length +
    requests.filter((req) => !readKeys.includes(`fr:${req.id}`)).length +
    crewRequests.filter((mem) => !readKeys.includes(`cr:${mem.id}`)).length +
    events.filter((ev) => !readKeys.includes(`ev:${ev.id}`)).length +
    (showRelease ? 1 : 0);

  return (
    <div className="relative">
      <div className="flex items-center gap-1">
        <button
          type="button"
          ref={triggerRef}
          onClick={() => (open ? setOpen(false) : openPanel())}
          aria-label="Notifications"
          className="tap-target relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full gradient-primary text-white text-[11px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>
        {open && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close notifications"
            className="tap-target relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && (
        <>
          <div
            ref={panelRef}
            className="absolute right-0 top-full mt-2 z-50 w-[min(88vw,340px)] rounded-2xl bg-popover border border-border/60 shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-border/60">
              <p className="font-heading text-sm font-bold">Notifications</p>
            </div>

            <div className="max-h-[60vh] overflow-y-auto">
              <NotificationCentreActions
                hasUnread={feed.some((note) => !note.read)}
                onMarkAllRead={markFeedRead}
                onClear={clearFeed}
              />
              <NotificationList items={feed} onOpen={openNote} />
              {showRelease && (
                <ReleaseNotice
                  release={latestRelease()}
                  onDismiss={() => {
                    markReleaseSeen();
                    setShowRelease(false);
                  }}
                />
              )}
              <CrewRequestList
                requests={crewRequests}
                readKeys={readKeys}
                busyId={busyId}
                onRespond={respondCrew}
              />

              <div className="px-4 pt-3 pb-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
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
                      <p
                        className={`text-sm truncate ${
                          readKeys.includes(`fr:${req.id}`) ? "font-medium text-foreground/80" : "font-bold"
                        }`}
                      >
                        {req.requester_name || "A raver"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {req.context || "Wants to stay friends"}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Accept request"
                      disabled={busyId === req.id}
                      onClick={() => respond(req, "accepted")}
                      className="tap-target relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg bg-primary/20 text-primary hover:bg-primary/30 disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Decline request"
                      disabled={busyId === req.id}
                      onClick={() => respond(req, "declined")}
                      className="tap-target relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}

              <div className="px-4 pt-3 pb-1 border-t border-border/60 mt-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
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
                      <p
                        className={`text-sm truncate ${
                          readKeys.includes(`ev:${ev.id}`) ? "font-medium text-foreground/80" : "font-bold"
                        }`}
                      >
                        {ev.title}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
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
              className="flex items-center gap-1.5 px-4 min-h-[44px] py-3 border-t border-border/60 text-xs font-medium text-primary"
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