import { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Users, Plus, Clock, Sparkles, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import CrewCard from "@/components/CrewCard";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

export default function MyCrew() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "find" ? "find" : "mine");
  const [myCrews, setMyCrews] = useState([]);
  const [pendingCrews, setPendingCrews] = useState([]);
  const [openCrews, setOpenCrews] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const memRes = await base44.entities.CrewMembership.filter(
        { created_by_id: user.id },
        { sort: "-created_date", limit: 50 }
      );
      const accepted = memRes.items.filter((m) => m.status === "accepted");
      const pending = memRes.items.filter((m) => m.status === "pending");

      if (accepted.length > 0) {
        const crewIds = accepted.map((m) => m.crew_id);
        const crewsRes = await base44.entities.Crew.filter({ id: { $in: crewIds } }, { limit: 50 });
        setMyCrews(crewsRes.items);
      }
      setPendingCrews(pending);

      const openRes = await base44.entities.Crew.filter({ status: "open" }, { sort: "-created_date", limit: 50 });
      setOpenCrews(openRes.items);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="flex items-center justify-between mb-5">
        <h1 className="font-heading text-2xl font-bold">My Crew</h1>
        <Link to="/events">
          <Button size="sm" className="gradient-primary text-white border-0">
            <Plus className="w-4 h-4 mr-1" />
            New Crew
          </Button>
        </Link>
      </div>

      <div className="flex gap-2 p-1 rounded-xl bg-secondary mb-5">
        <button
          onClick={() => setTab("mine")}
          className={cn(
            "flex-1 py-2 rounded-lg text-sm font-medium transition-all",
            tab === "mine" ? "bg-background text-foreground" : "text-muted-foreground"
          )}
        >
          My Crews
        </button>
        <button
          onClick={() => setTab("find")}
          className={cn(
            "flex-1 py-2 rounded-lg text-sm font-medium transition-all",
            tab === "find" ? "bg-background text-foreground" : "text-muted-foreground"
          )}
        >
          Find a Crew
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-card animate-pulse" />
          ))}
        </div>
      ) : tab === "mine" ? (
        <div className="space-y-6">
          {pendingCrews.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Pending Requests
              </h2>
              <div className="space-y-3">
                {pendingCrews.map((mem) => (
                  <div key={mem.id} className="p-4 rounded-2xl bg-card border border-border/50">
                    <h3 className="font-heading font-semibold text-sm">{mem.crew_name}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{mem.event_title}</p>
                    <div className="flex items-center gap-1.5 mt-2 text-xs text-accent">
                      <Clock className="w-3 h-3" />
                      Waiting for approval
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            {myCrews.length === 0 ? (
              <div className="text-center py-16 rounded-2xl bg-card border border-border/50">
                <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground mb-4">
                  You haven't joined any crews yet.
                </p>
                <Link to="/events">
                  <Button className="gradient-primary text-white border-0">
                    Find Your Crew
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {myCrews.map((crew) => (
                  <CrewCard key={crew.id} crew={crew} memberCount={crew.member_ids?.length || 0} />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div>
          <Link
            to="/crew-match"
            className="flex items-center gap-3 p-4 mb-4 rounded-2xl border border-primary/40 bg-primary/10 hover:bg-primary/15 transition-colors"
          >
            <Sparkles className="w-5 h-5 text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Not sure who to join?</p>
              <p className="text-xs text-muted-foreground">
                Let the matchmaker pick a crew for you
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
          </Link>
          {openCrews.length === 0 ? (
            <div className="text-center py-16 rounded-2xl bg-card border border-border/50">
              <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No open crews right now. Create one!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {openCrews.map((crew) => (
                <CrewCard key={crew.id} crew={crew} memberCount={crew.member_ids?.length || 0} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}