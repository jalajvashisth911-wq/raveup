import { Link } from "react-router-dom";
import { Users, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const VIBE_STYLES = {
  Energetic: "bg-orange-500/20 text-orange-300",
  Chill: "bg-cyan-500/20 text-cyan-300",
  Party: "bg-pink-500/20 text-pink-300",
  Explorers: "bg-emerald-500/20 text-emerald-300",
  "First-Timers": "bg-violet-500/20 text-violet-300",
  "Music Lovers": "bg-fuchsia-500/20 text-fuchsia-300",
};

export default function CrewCard({ crew, memberCount = 0 }) {
  const vibeStyle = VIBE_STYLES[crew.vibe] || VIBE_STYLES.Party;

  return (
    <Link
      to={`/crew/${crew.id}`}
      className="block p-4 rounded-2xl bg-card border border-border/50 hover:border-primary/30 transition-colors"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-heading font-semibold text-sm leading-tight">{crew.name}</h3>
        <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0", vibeStyle)}>
          {crew.vibe}
        </span>
      </div>
      {crew.description && (
        <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">{crew.description}</p>
      )}
      <div className="flex items-center justify-between mt-3">
        <span className="text-xs text-muted-foreground truncate pr-2">{crew.event_title}</span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
          <Users className="w-3 h-3" />
          {memberCount}/{crew.max_members}
        </span>
      </div>
      {crew.status === "open" && (
        <div className="flex items-center gap-1 mt-2 text-[11px] text-accent font-medium">
          <Sparkles className="w-3 h-3" />
          Open for new members
        </div>
      )}
    </Link>
  );
}