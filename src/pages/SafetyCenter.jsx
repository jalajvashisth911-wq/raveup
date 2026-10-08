import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Flag, Ban, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const GUIDELINES = [
  {
    title: "Be respectful",
    text: "No harassment, hate speech, or personal attacks — in crews, chat, or ratings.",
  },
  {
    title: "Show up",
    text: "If you request to join a crew, tell them if your plans change.",
  },
  {
    title: "Social, not romantic",
    text: "RAVEUP is for finding people to rave with. It is not a dating app.",
  },
  {
    title: "Protect privacy",
    text: "Never share someone else's precise location, address, or contact details.",
  },
  {
    title: "Stay safe",
    text: "Meet in public areas, tell a friend your plans, and look out for your crew.",
  },
  {
    title: "No selling",
    text: "No ticket scalping, drug sales, or unauthorised promotion.",
  },
];

const REASON_LABELS = {
  harassment: "Harassment or abuse",
  spam: "Spam or advertising",
  fake_profile: "Fake profile",
  no_show: "Didn't show up",
  safety: "Safety concern",
  inappropriate: "Inappropriate content",
  other: "Something else",
};

const STATUS_STYLES = {
  open: "bg-accent/15 text-accent",
  resolved: "bg-primary/15 text-primary",
  dismissed: "bg-secondary text-muted-foreground",
};

export default function SafetyCenter() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [reports, setReports] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      base44.entities.Report.filter({ created_by_id: user.id }, { sort: "-created_date", limit: 50 }),
      base44.entities.Block.filter({ created_by_id: user.id }, { sort: "-created_date", limit: 100 }),
    ])
      .then(([reportRes, blockRes]) => {
        if (!active) return;
        setReports(reportRes.items);
        setBlocks(blockRes.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const unblock = async (block) => {
    try {
      await base44.entities.Block.delete(block.id);
      setBlocks((prev) => prev.filter((b) => b.id !== block.id));
      toast({ title: "User unblocked" });
    } catch (e) {
      toast({ title: "Could not unblock", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="px-5 pt-12 pb-6">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back
      </button>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-11 h-11 rounded-2xl gradient-primary flex items-center justify-center">
          <ShieldCheck className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="font-heading text-2xl font-bold">Safety Center</h1>
          <p className="text-xs text-muted-foreground">Guidelines, your reports, and blocked users</p>
        </div>
      </div>

      {/* Guidelines */}
      <div className="mb-6">
        <h2 className="font-heading text-lg font-bold mb-3">Community Guidelines</h2>
        <div className="space-y-2">
          {GUIDELINES.map((g) => (
            <div key={g.title} className="p-4 rounded-2xl bg-card border border-border/50">
              <p className="text-sm font-semibold">{g.title}</p>
              <p className="text-xs text-muted-foreground mt-1">{g.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* My reports */}
      <div className="mb-6">
        <h2 className="font-heading text-lg font-bold mb-3">My Reports</h2>
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : reports.length === 0 ? (
          <div className="p-6 rounded-2xl bg-card border border-border/50 text-center">
            <Flag className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              You haven't reported anyone. Use the menu on a crew member to report a problem.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {reports.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl bg-card border border-border/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{r.reported_user_name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {REASON_LABELS[r.reason] || r.reason}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide",
                      STATUS_STYLES[r.status] || STATUS_STYLES.dismissed
                    )}
                  >
                    {r.status}
                  </span>
                </div>
                {r.status !== "open" && r.resolution && r.resolution !== "no_action" && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Action taken: {r.resolution}
                  </p>
                )}
                <p className="text-[10px] text-muted-foreground mt-2">
                  {format(new Date(r.created_date), "MMM d, yyyy")}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Blocked users */}
      <div>
        <h2 className="font-heading text-lg font-bold mb-3">Blocked Users</h2>
        {blocks.length === 0 ? (
          <div className="p-6 rounded-2xl bg-card border border-border/50 text-center">
            <Ban className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">You haven't blocked anyone.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {blocks.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-3 p-3.5 rounded-2xl bg-card border border-border/50"
              >
                <Ban className="w-4 h-4 text-destructive shrink-0" />
                <p className="text-sm flex-1 min-w-0 truncate">{b.blocked_user_name}</p>
                <Button onClick={() => unblock(b)} variant="secondary" size="sm">
                  <Check className="w-3.5 h-3.5 mr-1.5" />
                  Unblock
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}