import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, Flag, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const REASON_LABELS = {
  harassment: "Harassment or abuse",
  spam: "Spam or advertising",
  fake_profile: "Fake profile",
  no_show: "Didn't show up",
  safety: "Safety concern",
  inappropriate: "Inappropriate content",
  other: "Something else",
};

const FILTERS = [
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
  { value: "dismissed", label: "Dismissed" },
];

const OUTCOMES = [
  { value: "warned", label: "Warn" },
  { value: "suspended", label: "Suspend 7 days" },
  { value: "banned", label: "Ban" },
];

export default function AdminModeration() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [filter, setFilter] = useState("open");
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    base44.entities.Report
      .filter({ status: filter }, { sort: "-created_date", limit: 100 })
      .then((res) => {
        if (active) setReports(res.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, filter]);

  const refresh = async () => {
    const res = await base44.entities.Report.filter(
      { status: filter },
      { sort: "-created_date", limit: 100 }
    );
    setReports(res.items);
  };

  const act = async (report, outcome) => {
    setBusyId(report.id);
    try {
      await base44.entities.Report.update(report.id, {
        status: "resolved",
        resolution: outcome,
      });
      const patch = { moderation_status: outcome };
      if (outcome === "suspended") {
        patch.suspended_until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      }
      await base44.entities.User.update(report.reported_user_id, patch);
      toast({
        title: "Report resolved",
        description: `${report.reported_user_name} — ${outcome}`,
      });
      await refresh();
    } catch (e) {
      toast({ title: "Could not update", description: e.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const dismiss = async (report) => {
    setBusyId(report.id);
    try {
      await base44.entities.Report.update(report.id, {
        status: "dismissed",
        resolution: "no_action",
      });
      toast({ title: "Report dismissed" });
      await refresh();
    } catch (e) {
      toast({ title: "Could not update", description: e.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="px-5 pt-24 text-center">
        <Shield className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">Admins only.</p>
      </div>
    );
  }

  return (
    <div className="px-5 pt-12 pb-6">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back
      </button>

      <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-2xl gradient-primary flex items-center justify-center">
          <Shield className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="font-heading text-2xl font-bold">Moderation</h1>
          <p className="text-xs text-muted-foreground">Review reports and record outcomes</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-5">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={cn(
              "py-2.5 rounded-xl text-sm font-medium border transition-all",
              filter === f.value
                ? "border-primary bg-primary/10"
                : "border-border/50 bg-card text-muted-foreground hover:border-border"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : reports.length === 0 ? (
        <div className="p-8 rounded-2xl bg-card border border-border/50 text-center">
          <Flag className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No {filter} reports.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="p-4 rounded-2xl bg-card border border-border/50">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{r.reported_user_name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {REASON_LABELS[r.reason] || r.reason}
                    {r.reporter_name ? ` · reported by ${r.reporter_name}` : ""}
                  </p>
                </div>
                <span className="text-[10px] text-muted-foreground shrink-0">
                  {format(new Date(r.created_date), "MMM d")}
                </span>
              </div>

              {r.details && (
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{r.details}</p>
              )}

              {r.status === "open" ? (
                <div className="flex flex-wrap gap-2 mt-3">
                  {OUTCOMES.map((o) => (
                    <Button
                      key={o.value}
                      onClick={() => act(r, o.value)}
                      disabled={busyId === r.id}
                      variant={o.value === "banned" ? "destructive" : "secondary"}
                      size="sm"
                    >
                      {o.label}
                    </Button>
                  ))}
                  <Button
                    onClick={() => dismiss(r)}
                    disabled={busyId === r.id}
                    variant="ghost"
                    size="sm"
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Dismiss
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-primary" />
                  {r.status === "resolved" ? `Action: ${r.resolution}` : "No action taken"}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}