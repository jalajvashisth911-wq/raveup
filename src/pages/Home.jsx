import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Users, PartyPopper, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import EventCard from "@/components/EventCard";
import CrewCard from "@/components/CrewCard";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { getDisplayName } from "@/lib/userUtils";
import { COUNTRY, ALL_CITIES } from "@/lib/canada";

const STEPS = [
  { icon: Search, title: "Find an event", desc: "Browse upcoming events and pick your next one" },
  { icon: Users, title: "Join a crew", desc: "Create or join a crew of like-minded ravers" },
  { icon: PartyPopper, title: "Connect & vibe", desc: "Chat, coordinate, and enjoy the event together" },
];

export default function Home() {
  const { user } = useAuth();
  const [featuredEvents, setFeaturedEvents] = useState([]);
  const [nearbyEvents, setNearbyEvents] = useState([]);
  const [myCrews, setMyCrews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const loadData = async () => {
    try {
      const events = await base44.entities.Event.filter(
        { status: "upcoming", featured: true, country: COUNTRY },
        { sort: "date", limit: 10 }
      );
      setFeaturedEvents(events.items);

      const userCity = ALL_CITIES.includes(user?.data?.city) ? user.data.city : "";
      if (userCity) {
        const nearby = await base44.entities.Event.filter(
          { status: "upcoming", country: COUNTRY, city: userCity },
          { sort: "date", limit: 5 }
        );
        setNearbyEvents(nearby.items);
      }

      if (user) {
        const memberships = await base44.entities.CrewMembership.filter(
          { created_by_id: user.id, status: "accepted" },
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

  const needsProfile = user && !user.data?.display_name;

  return (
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
        <div className="relative px-5 pt-16 pb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-medium text-primary mb-5">
            <Sparkles className="w-3 h-3" />
            RAVEUP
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

      <div className="px-5 space-y-10 pb-6">
        {needsProfile && (
          <Link
            to="/profile"
            className="block p-4 rounded-2xl bg-accent/10 border border-accent/30 flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-accent" />
            </div>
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
            <Link to="/events" className="text-xs text-primary font-medium">
              See all
            </Link>
          </div>
          {loading ? (
            <div className="flex gap-3 overflow-hidden">
              {[1, 2].map((i) => (
                <div key={i} className="w-72 h-44 rounded-2xl bg-card animate-pulse shrink-0" />
              ))}
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-5 px-5">
              {featuredEvents.map((event) => (
                <EventCard key={event.id} event={event} variant="featured" />
              ))}
            </div>
          )}
        </section>

        {/* Near You */}
        {nearbyEvents.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading text-xl font-bold">Near You in {user.data.city}</h2>
              <Link to="/events" className="text-xs text-primary font-medium">
                See all
              </Link>
            </div>
            <div className="space-y-3">
              {nearbyEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>
        )}

        {/* My Crews */}
        {myCrews.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading text-xl font-bold">My Crews</h2>
              <Link to="/crew" className="text-xs text-primary font-medium">
                See all
              </Link>
            </div>
            <div className="space-y-3">
              {myCrews.map((crew) => (
                <CrewCard key={crew.id} crew={crew} memberCount={crew.member_ids?.length || 0} />
              ))}
            </div>
          </section>
        )}

        {/* How It Works */}
        <section>
          <h2 className="font-heading text-xl font-bold mb-4">How It Works</h2>
          <div className="space-y-3">
            {STEPS.map((step, i) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-2xl bg-card border border-border/50">
                <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center shrink-0">
                  <step.icon className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="font-medium text-sm">{step.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{step.desc}</p>
                </div>
                <span className="ml-auto text-2xl font-heading font-bold text-border">{i + 1}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}