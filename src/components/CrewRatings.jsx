import { useState, useEffect, useCallback } from "react";
import { Star, Lock } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

export default function CrewRatings({ crew, members, avatars, currentUser }) {
  const { toast } = useToast();
  const [ratings, setRatings] = useState({}); // rated_user_id -> { id, rating }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({}); // rated_user_id -> bool

  const loadRatings = useCallback(async () => {
    if (!crew?.id || !currentUser?.id) return;
    try {
      const res = await base44.entities.CrewRating.filter(
        { crew_id: crew.id, created_by_id: currentUser.id },
        { limit: 100 }
      );
      const map = {};
      (res.items || []).forEach((r) => {
        map[r.rated_user_id] = { id: r.id, rating: r.rating };
      });
      setRatings(map);
    } finally {
      setLoading(false);
    }
  }, [crew?.id, currentUser?.id]);

  useEffect(() => {
    loadRatings();
  }, [loadRatings]);

  // Only rate accepted members other than yourself
  const rateable = (members || []).filter(
    (m) => m.status === "accepted" && m.created_by_id !== currentUser?.id
  );

  const handleRate = async (member, value) => {
    const existing = ratings[member.created_by_id];
    setRatings((prev) => ({
      ...prev,
      [member.created_by_id]: { id: existing?.id, rating: value },
    }));
    setSaving((prev) => ({ ...prev, [member.created_by_id]: true }));
    try {
      if (existing?.id) {
        await base44.entities.CrewRating.update(existing.id, { rating: value });
      } else {
        const created = await base44.entities.CrewRating.create({
          crew_id: crew.id,
          event_id: crew.event_id,
          rated_user_id: member.created_by_id,
          rated_user_name: member.user_name,
          rating: value,
        });
        setRatings((prev) => ({
          ...prev,
          [member.created_by_id]: { id: created.id, rating: value },
        }));
      }
    } catch (e) {
      toast({ title: "Could not save rating", description: e.message, variant: "destructive" });
      setRatings((prev) => ({
        ...prev,
        [member.created_by_id]: existing,
      }));
    } finally {
      setSaving((prev) => ({ ...prev, [member.created_by_id]: false }));
    }
  };

  if (loading) {
    return (
      <div className="py-6 text-center">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
      </div>
    );
  }

  if (rateable.length === 0) {
    return (
      <div className="rounded-2xl bg-card border border-border/50 p-4 text-center text-sm text-muted-foreground">
        No other members to rate in this crew.
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-1 text-xs text-muted-foreground">
        <Lock className="w-3 h-3" />
        Private — only you can see the ratings you give.
      </div>
      <div className="space-y-2">
        {rateable.map((mem) => {
          const current = ratings[mem.created_by_id]?.rating || 0;
          const isSaving = saving[mem.created_by_id];
          return (
            <div
              key={mem.id}
              className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border/50"
            >
              <UserAvatar name={mem.user_name} avatar_url={avatars[mem.created_by_id]} size="md" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{mem.user_name}</p>
                <div className="flex items-center gap-1 mt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleRate(mem, star)}
                      aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                      className="p-0.5 disabled:opacity-50"
                    >
                      <Star
                        className={cn(
                          "w-5 h-5 transition-colors",
                          star <= current
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-muted-foreground hover:text-yellow-400/70"
                        )}
                      />
                    </button>
                  ))}
                  {isSaving && (
                    <span className="text-xs text-muted-foreground ml-2">saving…</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}