import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Image } from "@/components/ui/image";
import EventCard from "@/components/EventCard";
import CrewCard from "@/components/CrewCard";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { getDisplayName } from "@/lib/userUtils";
import { LOGO_URL } from "@/lib/brand";
import useLiveEvents from "@/lib/useLiveEvents";
import PullToRefresh from "@/components/PullToRefresh";

export default function Home() {
  const { user } = useAuth();
  const [featuredEvents, setFeaturedEvents] = useState([]);
  const [myCrews, setMyCrews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const loadData = async () => {
    try {
      // The public feed comes from the server-side Toronto eligibility gate, so the
      // homepage can never surface an unverified or out-of-region event.
      const feed = await base44.functions.invoke("getTorontoEvents", {});
      const eligible = feed.data?.events || [];
      // Every verified event reaches this row, imported ones included. Events an
      // admin marked as featured lead; the rest follow in the feed's date order.
      setFeaturedEvents(
        [
          ...eligible.filter((event) => event.featured),
          ...eligible.filter((event) => !event.featured),
        ].slice(0, 10)
      );

      if (user) {
        const memberships = await base44.entities.CrewMembership.filter(
          { $or: [{ user_id: user.id }, { created_by_id: user.id }], status: "accepted" },
          { sort: "-created_date", limit: 5 }
        );
        if (memberships.items.length > 0) {
          const crewIds = memberships.items.map((m) => m.crew_id);
          const crews = await base44.entities.Crew.filter({ id: { $in: crewIds } }, { limit: 5 });
          setMyCrews(crews.items);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  // A published or edited event reaches this row without a reload.
  useLiveEvents(loadData);

  const needsProfile = user && !user.data?.display_name;

  return (
    <PullToRefresh onRefresh={loadData}>
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 gradient-hero" />
        <img
          src="https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/50 to-background" />
        <div className="relative px-3 pt-6 pb-8">
          <div className="mb-3">
            <Image
              src={LOGO_URL}
              alt="RAVEUP"
              fittingType="fit"
              className="h-16 w-16"
            />
          </div>
          <h1 className="font-heading text-4xl font-bold leading-tight text-glow">
            Going to a rave alone?
          </h1>
          <p className="mt-3 text-muted-foreground text-lg leading-relaxed">
            Find your people. Build your crew. Enjoy the event together.
          </p>
          <Link to="/events">
            <Button className="mt-6 gradient-primary text-white border-0 glow-primary" size="lg">
              Find Your Crew
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      <div className="px-3 space-y-8 pb-6">
        {needsProfile && (
          <Link
            to="/profile"
            className="block p-4 rounded-2xl bg-accent/10 border border-accent/30 flex items-center gap-3"
          >
            <Image
              src={LOGO_URL}
              alt="RAVEUP"
              fittingType="fit"
              className="h-10 w-10 shrink-0"
            />
            <div>
              <p className="text-sm font-medium">Complete your profile</p>
              <p className="text-xs text-muted-foreground">Help others find and connect with you</p>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground ml-auto" />
          </Link>
        )}

        {/* Featured Events */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-xl font-bold">Featured Events</h2>
            <Link
              to="/events"
              className="inline-flex items-center gap-1 px-3 py-1.5 -mr-1 rounded-full bg-primary/10 text-sm font-semibold text-primary active:scale-95 transition-transform"
            >
              See all
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
          {loading ? (
            <div className="flex gap-3 overflow-hidden">
              {[1, 2].map((i) => (
                <div key={i} className="w-72 h-44 rounded-2xl bg-card animate-pulse shrink-0" />
              ))}
            </div>
          ) : featuredEvents.length === 0 ? (
            <div className="p-4 rounded-2xl bg-card border border-border/50">
              <p className="text-sm text-muted-foreground">
                No verified Toronto events yet. Events appear here once their venue, artwork and official
                ticket link have been confirmed.
              </p>
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-3 px-3">
              {featuredEvents.map((event) => (
                <EventCard key={event.id} event={event} variant="featured" />
              ))}
            </div>
          )}
        </section>

        {/* My Crews */}
        {myCrews.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading text-xl font-bold">My Crews</h2>
              <Link
                to="/crew"
                className="inline-flex items-center gap-1 px-3 py-1.5 -mr-1 rounded-full bg-primary/10 text-sm font-semibold text-primary active:scale-95 transition-transform"
              >
                See all
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="space-y-3">
              {myCrews.map((crew) => (
                <CrewCard key={crew.id} crew={crew} memberCount={crew.member_ids?.length || 0} />
              ))}
            </div>
          </section>
        )}

        {/* Find • Join • Connect */}
        <section>
          <h2 className="font-heading text-xl font-bold mb-4">Find • Join • Connect</h2>
          <div className="grid grid-cols-3 gap-2">
            <Link to="/events" className="block p-4 rounded-2xl bg-card border border-border/50 text-center transition-transform active:scale-95 hover:border-primary/40">
              <p className="font-heading font-bold text-primary text-lg">Find</p>
            </Link>
            <Link to="/crew?tab=find" className="block p-4 rounded-2xl bg-card border border-border/50 text-center transition-transform active:scale-95 hover:border-primary/40">
              <p className="font-heading font-bold text-primary text-lg">Join</p>
            </Link>
            <Link to="/crew?tab=mine" className="block p-4 rounded-2xl bg-card border border-border/50 text-center transition-transform active:scale-95 hover:border-primary/40">
              <p className="font-heading font-bold text-primary text-lg">Connect</p>
            </Link>
          </div>
        </section>
      </div>
    </div>
    </PullToRefresh>
  );
}