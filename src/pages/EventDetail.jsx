import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MapPin, CalendarDays, Clock, Users, User, Compass, Plus, Check, AlertTriangle, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import CreateCrewDialog from "@/components/CreateCrewDialog";
import RsvpButtons from "@/components/RsvpButtons";
import CrewLockBanner from "@/components/CrewLockBanner";
import { isCrewLocked } from "@/lib/crewLock";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import EventImage from "@/components/EventImage";
import EventEntryTerms from "@/components/EventEntryTerms";
import EventTicketButton from "@/components/EventTicketButton";
import TicketmasterAttribution from "@/components/TicketmasterAttribution";
import InterestButton from "@/components/InterestButton";
import { registerInterest, useEventInterest } from "@/lib/interestStore";
import EventVenueLegend from "@/components/EventVenueLegend";
import MapStatusBadge from "@/components/map/MapStatusBadge";
import { deriveMapStatus } from "@/lib/mapStatus";
import useLiveEvents from "@/lib/useLiveEvents";
import { findVenueForEvent } from "@/lib/venueMatch";
import {
  eventDateLong,
  eventTime,
  eventStatusNotice,
  isEventFinished,
  mapsUrl,
  priceLabel,
  ticketCta,
  ticketStatusLabel,
} from "@/lib/eventStatus";

const GOING_OPTIONS = [
  { value: "with-friends", icon: Users, title: "I'm going with friends", desc: "Create a crew and invite your group" },
  { value: "alone", icon: User, title: "I'm going alone", desc: "Find a crew or start your own" },
  { value: "looking-for-crew", icon: Compass, title: "I'm looking for a crew", desc: "Browse open crews and join one" },
];

const GENRE_STYLES = {
  Techno: "bg-fuchsia-500/20 text-fuchsia-300",
  House: "bg-cyan-500/20 text-cyan-300",
  Trance: "bg-blue-500/20 text-blue-300",
  "Drum & Bass": "bg-emerald-500/20 text-emerald-300",
  Dubstep: "bg-orange-500/20 text-orange-300",
  Hardstyle: "bg-red-500/20 text-red-300",
  EDM: "bg-pink-500/20 text-pink-300",
  Underground: "bg-zinc-500/20 text-zinc-300",
  Mixed: "bg-violet-500/20 text-violet-300",
};

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, suspension } = useAuth();
  const { toast } = useToast();
  const [event, setEvent] = useState(null);
  const [crews, setCrews] = useState([]);
  const [myMemberships, setMyMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [goingAs, setGoingAs] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [venue, setVenue] = useState(null);
  const { count: interestedCount, loaded: interestLoaded } = useEventInterest(event?.id);

  useEffect(() => {
    loadData();
  }, [id]);

  // One view per account per event per day — the server deduplicates, so a
  // refresh or a second visit never inflates the count.
  useEffect(() => {
    if (!event?.id || !user) return;
    base44.functions
      .invoke("trackActivity", { action: "event_view", event_id: event.id })
      .catch(() => {});
  }, [event?.id, user?.id]);

  // Opening the event puts this account on its interested list. The server keeps
  // one record per account per event, so coming back never adds a second one.
  useEffect(() => {
    if (!event?.id || !user) return;
    registerInterest(event.id);
  }, [event?.id, user?.id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const evt = await base44.entities.Event.get(id);
      setEvent(evt);

      // The venue record carries the verified floor plan this event may borrow.
      setVenue(await findVenueForEvent(evt).catch(() => null));

      const crewsRes = await base44.entities.Crew.filter({ event_id: id, status: "open" }, { sort: "-created_date", limit: 50 });
      setCrews(crewsRes.items);

      if (user) {
        const memRes = await base44.entities.CrewMembership.filter(
          { $or: [{ user_id: user.id }, { created_by_id: user.id }], event_id: id },
          { limit: 50 }
        );
        setMyMemberships(memRes.items);
      }
    } finally {
      setLoading(false);
    }
  };

  // Admin changes to this event — a new time, venue, status or artwork — land on
  // this screen as they happen. An event that is unpublished or removed stops
  // being readable, which is shown as not found rather than a stale page.
  const refreshEvent = async () => {
    try {
      setEvent(await base44.entities.Event.get(id));
    } catch (e) {
      setEvent(null);
    }
  };

  useLiveEvents(refreshEvent);

  const getMembershipStatus = (crewId) => {
    const mem = myMemberships.find((m) => m.crew_id === crewId);
    return mem?.status;
  };

  const handleJoin = async (crew) => {
    if (!user) return;
    if (suspension) {
      toast({
        title: "You can't join a crew right now",
        description: "Your account is suspended. See your profile for details and to request a review.",
        variant: "destructive",
      });
      return;
    }
    try {
      await base44.functions.invoke("crewMembership", {
        action: "request_join",
        crew_id: crew.id,
        going_as: goingAs || "looking-for-crew",
      });
      toast({ title: "Request sent! 🎉", description: "The crew leader will review your request." });
      loadData();
    } catch (e) {
      toast({ title: "Failed to join", description: e.message, variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!event) {
    return <div className="text-center py-24 text-muted-foreground">Event not found.</div>;
  }

  const crewLocked = isCrewLocked(event.date);
  const eventFinished = isEventFinished(event);
  const hasActiveCrew = myMemberships.some((m) => m.status === "pending" || m.status === "accepted");
  const statusNotice = eventStatusNotice(event);
  const cta = ticketCta(event);
  const price = priceLabel(event);
  const ticketStatus = ticketStatusLabel(event);
  const venueMapsUrl = mapsUrl(event);
  const mapStatus = deriveMapStatus(event, venue);

  return (
    <div>
      {/* Hero */}
      <div className="relative h-56 overflow-hidden">
        <EventImage
          event={event}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover"
          showTitle
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <button
          onClick={() => {
            const index = window.history.state?.idx;
            if (typeof index === "number" && index > 0) navigate(-1);
            else navigate("/events", { replace: true });
          }}
          aria-label="Back to events"
          className="absolute top-12 left-5 w-11 h-11 rounded-full glass border border-border/50 flex items-center justify-center text-lg"
        >
          ←
        </button>
      </div>

      <div className="px-3 -mt-8 relative space-y-6 pb-6">
        <div>
          <span className={cn("inline-block px-2.5 py-1 rounded-full text-xs font-semibold mb-3", GENRE_STYLES[event.genre])}>
            {event.genre}
          </span>
          <h1 className="font-heading text-2xl font-bold leading-tight">{event.title}</h1>
          {event.subtitle && <p className="text-muted-foreground text-sm mt-1">{event.subtitle}</p>}
        </div>

        {statusNotice && (
          <div className={cn("p-3.5 rounded-2xl border flex items-start gap-2", statusNotice.className)}>
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold">{statusNotice.label}</p>
              <p className="text-xs opacity-80 mt-0.5">{statusNotice.message}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarDays className="w-4 h-4 text-primary" />
            {eventDateLong(event.date)}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="w-4 h-4 text-primary" />
            {eventTime(event.date)}
            {event.end_date ? ` – ${eventTime(event.end_date)}` : ""}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="w-4 h-4 text-primary" />
            {event.venue}, {event.city}
          </div>
          {event.organizer && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Users className="w-4 h-4 text-primary" />
              {event.organizer}
            </div>
          )}
          {event.age_restriction && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <User className="w-4 h-4 text-primary" />
              {event.age_restriction}
            </div>
          )}
        </div>

        {/* Venue details */}
        <div className="p-4 rounded-2xl bg-card border border-border/50">
          <div className="flex items-start gap-2">
            <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{event.venue}</p>
              {event.address && (
                <p className="text-xs text-muted-foreground mt-0.5">{event.address}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {event.city}
                {event.province ? `, ${event.province}` : ""}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
                {venueMapsUrl && (
                  <a
                    href={venueMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-accent font-medium hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Directions
                  </a>
                )}
                {event.venue_map_url && (
                  <a
                    href={event.venue_map_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-accent font-medium hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Official venue map
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-border/50">
            <MapStatusBadge status={mapStatus} />
          </div>
        </div>

        {/* The venue's own published places, pinnable for the crew */}
        <EventVenueLegend event={event} />

        {/* Interest — one account counts once, the number is the server's */}
        <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-card border border-border/50">
          <div className="min-w-0">
            <p className="text-sm font-medium">
              {interestLoaded
                ? `${interestedCount} ${interestedCount === 1 ? "person is" : "people are"} interested`
                : "Interested count"}
            </p>
            <p className="text-xs text-muted-foreground">
              Counted once per account, the moment you open the event.
            </p>
          </div>
          <InterestButton event={event} variant="detail" />
        </div>

        {/* Tickets */}
        {(cta || price || ticketStatus || event.ticket_provider) && (
          <div className="p-4 rounded-2xl bg-card border border-border/50">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-sm font-medium">Tickets</p>
                <p className="text-xs text-muted-foreground">
                  {price || ticketStatus || "Ticket information has not been verified yet"}
                </p>
              </div>
              {event.ticket_provider && (
                <span className="text-[10px] text-muted-foreground shrink-0 pt-0.5">{event.ticket_provider}</span>
              )}
            </div>
            {cta ? (
              <>
                <EventTicketButton event={event} size="lg" className="w-full" />
                <p className="text-[11px] text-muted-foreground mt-2">{cta.note}</p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Ticket availability could not be verified. Check the official event page before travelling.
              </p>
            )}
          </div>
        )}

        {/* Required credit for listings that came from Ticketmaster */}
        <TicketmasterAttribution event={event} />

        {/* Entry terms */}
        <EventEntryTerms event={event} onUpdated={loadData} />

        {/* View Event Map */}
        <Button
          onClick={() => navigate(`/events/${event.id}/map`)}
          className="w-full gradient-primary text-white border-0"
          size="lg"
        >
          <MapPin className="w-4 h-4 mr-2" />
          View Event Map
        </Button>

        {event.lineup?.length > 0 && (
          <div>
            <h2 className="font-heading text-lg font-bold mb-3">Lineup</h2>
            <div className="flex flex-wrap gap-2">
              {event.lineup.map((artist, i) => (
                <span key={i} className="px-3 py-1.5 rounded-xl bg-card border border-border/50 text-sm">
                  {artist}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* RSVP */}
        <div>
          <h2 className="font-heading text-lg font-bold mb-3">Are you going?</h2>
          <RsvpButtons eventId={event.id} eventTitle={event.title} user={user} />
        </div>

        {/* Going As Selection */}
        <div>
          <h2 className="font-heading text-lg font-bold mb-3">How are you going?</h2>
          <div className="space-y-2">
            {GOING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setGoingAs(opt.value)}
                className={cn(
                  "w-full flex items-center gap-3 p-3.5 rounded-2xl border transition-all text-left",
                  goingAs === opt.value
                    ? "border-primary bg-primary/10"
                    : "border-border/50 bg-card hover:border-border"
                )}
              >
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                  goingAs === opt.value ? "gradient-primary" : "bg-secondary"
                )}>
                  <opt.icon className={cn("w-5 h-5", goingAs === opt.value ? "text-white" : "text-muted-foreground")} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{opt.title}</p>
                  <p className="text-xs text-muted-foreground">{opt.desc}</p>
                </div>
                {goingAs === opt.value && <Check className="w-5 h-5 text-primary" />}
              </button>
            ))}
          </div>
        </div>

        {/* Crew lock */}
        {crewLocked && <CrewLockBanner eventDate={event.date} />}

        {hasActiveCrew && !crewLocked && (
          <div className="p-4 rounded-2xl bg-accent/10 border border-accent/30 text-sm text-center">
            You're already part of a crew for this event — one crew per event keeps things simple.
          </div>
        )}

        {/* Create Crew */}
        <Button
          onClick={() => setShowCreate(true)}
          disabled={crewLocked || hasActiveCrew || !!suspension || eventFinished}
          className="w-full gradient-primary text-white border-0"
          size="lg"
        >
          <Plus className="w-4 h-4 mr-2" />
          {suspension
            ? "Suspended"
            : eventFinished
            ? "Event has ended"
            : crewLocked
            ? "Crews Locked"
            : hasActiveCrew
            ? "Already in a crew"
            : "Create a Crew"}
        </Button>

        {/* Open Crews */}
        <div>
          <h2 className="font-heading text-lg font-bold mb-3">
            Open Crews {crews.length > 0 && `(${crews.length})`}
          </h2>
          {crews.length === 0 ? (
            <div className="text-center py-8 rounded-2xl bg-card border border-border/50">
              <p className="text-sm text-muted-foreground">No open crews yet. Be the first to create one!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {crews.map((crew) => {
                const status = getMembershipStatus(crew.id);
                const memberCount = crew.member_ids?.length || 0;
                return (
                  <div key={crew.id} className="p-4 rounded-2xl bg-card border border-border/50">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-heading font-semibold text-sm">{crew.name}</h3>
                        {crew.description && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{crew.description}</p>
                        )}
                        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {memberCount}/{crew.max_members}
                          </span>
                          <span>{crew.vibe}</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3">
                      {status === "accepted" ? (
                        <Button
                          onClick={() => navigate(`/crew/${crew.id}`)}
                          variant="secondary"
                          className="w-full"
                          size="sm"
                        >
                          <Check className="w-4 h-4 mr-1.5" />
                          You're in — Open Chat
                        </Button>
                      ) : status === "pending" ? (
                        <Button disabled variant="secondary" className="w-full" size="sm">
                          Requested — Waiting
                        </Button>
                      ) : hasActiveCrew ? (
                        <Button disabled variant="secondary" className="w-full" size="sm">
                          Already in a crew
                        </Button>
                      ) : eventFinished ? (
                        <Button disabled variant="secondary" className="w-full" size="sm">
                          Event has ended
                        </Button>
                      ) : crewLocked ? (
                        <Button disabled variant="secondary" className="w-full" size="sm">
                          Crew Locked
                        </Button>
                      ) : (
                        <Button
                          onClick={() => handleJoin(crew)}
                          className="w-full gradient-primary text-white border-0"
                          size="sm"
                        >
                          Request to Join
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <CreateCrewDialog
        open={showCreate}
        onOpenChange={setShowCreate}
        event={event}
        user={user}
        goingAs={goingAs || "with-friends"}
        onCreated={(crew) => {
          setShowCreate(false);
          navigate(`/crew/${crew.id}`);
        }}
      />
    </div>
  );
}