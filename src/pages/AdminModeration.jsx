import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, Flag, Check, X, Gavel, Unlock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";
import { format, add } from "date-fns";

const REASON_LABELS = {
  harassment: "Harassment or abuse",
  inappropriate: "Inappropriate content",
  spam: "Spam or advertising",
  impersonation: "Impersonation / fake profile",
  threats: "Threats or safety risk",
  no_show: "Didn't show up",
  safety: "Safety concern",
  other: "Something else",
};

const SUSPEND_DAYS = 120; // ~4 months

export default function AdminModeration() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [reports, setReports] = useState([]);
  const [actions, setActions] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspending, setSuspending] = useState(false);

  const isAdmin = user?.role === "admin";

  const load = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [repRes, actRes, appRes] = await Promise.all([
        base44.entities.Report.filter({}, { sort: "-created_date", limit: 200 }),
        base44.entities.ModerationAction.filter({ status: "active" }, { sort: "-created_date", limit: 50 }),
        base44.entities.Appeal.filter({ status: "open" }, { sort: "-created_date", limit: 50 }),
      ]);
      setReports(repRes.items);
      setActions(actRes.items);
      setAppeals(appRes.items);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  // Flagged users: 3+ distinct reporters (one report per reporter counts).
  const flaggedMap = new Map();
  for (const r of reports) {
    if (!r.reported_user_id) continue;
    const entry = flaggedMap.get(r.reported_user_id) || {
      reported_user_id: r.reported_user_id,
      reported_user_name: r.reported_user_name || "Unknown",
      reporters: new Set(),
      reasons: [],
      openCount: 0,
    };
    entry.reporters.add(r.created_by_id);
    if (r.reason) entry.reasons.push(REASON_LABELS[r.reason] || r.reason);
    if (r.status === "open") entry.openCount += 1;
    flaggedMap.set(r.reported_user_id, entry);
  }
  const flagged = [...flaggedMap.values()].filter((f) => f.reporters.size >= 3);

  const confirmSuspend = async () => {
    if (!suspendTarget) return;
    setSuspending(true);
    try {
      const now = new Date();
      await base44.entities.ModerationAction.create({
        user_id: suspendTarget.reported_user_id,
        user_name: suspendTarget.reported_user_name,
        type: "suspension",
        reason: suspendReason.trim() || suspendTarget.reasons[0] || "Violated community guidelines",
        reporter_count: suspendTarget.reporters.size,
        starts_at: now.toISOString(),
        expires_at: add(now, { days: SUSPEND_DAYS }).toISOString(),
        status: "active",
      });
      // Resolve all open reports for this user.
      const open = reports.filter((r) => r.reported_user_id === suspendTarget.reported_user_id && r.status === "open");
      await base44.entities.Report.bulkUpdate(
        open.map((r) => ({ id: r.id, status: "resolved", resolution: "suspended_4_months" }))
      );
      toast({
        title: "4-month suspension applied",
        description: `${suspendTarget.reported_user_name} can't create or join crews until ${format(
          add(new Date(), { days: SUSPEND_DAYS }),
          "MMM d, yyyy"
        )}.`,
      });
      setSuspendTarget(null);
      setSuspendReason("");
      await load();
    } catch (e) {
      toast({ title: "Could not suspend", description: e.message, variant: "destructive" });
    } finally {
      setSuspending(false);
    }
  };

  const dismissReport = async (report) => {
    setBusyId(report.id);
    try {
      await base44.entities.Report.update(report.id, { status: "dismissed", resolution: "no_action" });
      toast({ title: "Report dismissed" });
      await load();
    } catch (e) {
      toast({ title: "Could not update", description: e.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const liftAction = async (action) => {
    setBusyId(action.id);
    try {
      await base44.entities.ModerationAction.update(action.id, { status: "overturned" });
      toast({ title: "Suspension lifted", description: "The user can use crews again." });
      await load();
    } catch (e) {
      toast({ title: "Could not update", description: e.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const resolveAppeal = async (appeal) => {
    setBusyId(appeal.id);
    try {
      await base44.entities.Appeal.update(appeal.id, { status: "reviewed", response: "Reviewed by admin" });
      toast({ title: "Appeal marked reviewed" });
      await load();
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

  const openReports = reports.filter((r) => r.status === "open");

  return (
    <div className="px-5 pt-12 pb-6">
      <button onClick={() => navigate(-1)} className="mb-4 text-sm text-muted-foreground hover:text-foreground">
        ← Back
      </button>

      <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-2xl gradient-primary flex items-center justify-center">
          <Shield className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="font-heading text-2xl font-bold">Moderation</h1>
          <p className="text-xs text-muted-foreground">Review reports, approve suspensions, handle appeals</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-7">
          {/* Flagged for review (3+ distinct reporters) */}
          <section>
            <h2 className="font-heading text-lg font-bold mb-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Flagged for review ({flagged.length})
            </h2>
            <p className="text-xs text-muted-foreground mb-3">
              A user appears here when 3 or more different people report them. Review the reports below before
              acting — reports are allegations, not proof.
            </p>
            {flagged.length === 0 ? (
              <div className="p-6 rounded-2xl bg-card border border-border/50 text-center">
                <p className="text-sm text-muted-foreground">No users have reached the 3-report threshold.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {flagged.map((f) => {
                  const alreadySuspended = actions.some(
                    (a) => a.user_id === f.reported_user_id && a.type === "suspension"
                  );
                  return (
                    <div key={f.reported_user_id} className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/30">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{f.reported_user_name}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {f.reporters.size} distinct reporters · {f.openCount} open report
                            {f.openCount === 1 ? "" : "s"}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Reasons: {[...new Set(f.reasons)].slice(0, 4).join(", ")}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-3">
                        <Button
                          onClick={() => setSuspendTarget(f)}
                          disabled={alreadySuspended}
                          size="sm"
                          className="gradient-primary text-white border-0"
                        >
                          <Gavel className="w-3.5 h-3.5 mr-1.5" />
                          {alreadySuspended ? "Already suspended" : "Suspend 4 months"}
                        </Button>
                        <Button
                          onClick={() => dismissReport({ id: `bulk-${f.reported_user_id}`, reported_user_id: f.reported_user_id })}
                          disabled
                          variant="ghost"
                          size="sm"
                        >
                          Dismiss all (manual)
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Active suspensions */}
          <section>
            <h2 className="font-heading text-lg font-bold mb-3">Active Suspensions</h2>
            {actions.filter((a) => a.type === "suspension").length === 0 ? (
              <div className="p-6 rounded-2xl bg-card border border-border/50 text-center">
                <p className="text-sm text-muted-foreground">No active suspensions.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {actions
                  .filter((a) => a.type === "suspension")
                  .map((a) => (
                    <div key={a.id} className="p-4 rounded-2xl bg-card border border-border/50">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{a.user_name}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Until {a.expires_at ? format(new Date(a.expires_at), "MMM d, yyyy") : "—"}
                          </p>
                          {a.reason && <p className="text-xs text-muted-foreground mt-1">{a.reason}</p>}
                        </div>
                        <Button onClick={() => liftAction(a)} disabled={busyId === a.id} variant="secondary" size="sm">
                          <Unlock className="w-3.5 h-3.5 mr-1.5" />
                          Lift
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>

          {/* Appeals */}
          <section>
            <h2 className="font-heading text-lg font-bold mb-3">Appeals ({appeals.length})</h2>
            {appeals.length === 0 ? (
              <div className="p-6 rounded-2xl bg-card border border-border/50 text-center">
                <p className="text-sm text-muted-foreground">No open appeals.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {appeals.map((a) => (
                  <div key={a.id} className="p-4 rounded-2xl bg-card border border-border/50">
                    <p className="text-sm font-semibold truncate">{a.user_name}</p>
                    <p className="text-xs text-muted-foreground mt-1">{a.message}</p>
                    <Button
                      onClick={() => resolveAppeal(a)}
                      disabled={busyId === a.id}
                      variant="secondary"
                      size="sm"
                      className="mt-3"
                    >
                      <Check className="w-3.5 h-3.5 mr-1.5" />
                      Mark reviewed
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* All reports */}
          <section>
            <h2 className="font-heading text-lg font-bold mb-3">Open Reports ({openReports.length})</h2>
            {openReports.length === 0 ? (
              <div className="p-6 rounded-2xl bg-card border border-border/50 text-center">
                <Flag className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No open reports.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {openReports.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl bg-card border border-border/50">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{r.reported_user_name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {REASON_LABELS[r.reason] || r.reason} · {format(new Date(r.created_date), "MMM d")}
                        </p>
                      </div>
                      <button
                        onClick={() => dismissReport(r)}
                        disabled={busyId === r.id}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {r.details && <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{r.details}</p>}
                    {r.evidence && (
                      <p className="text-xs text-muted-foreground mt-1 italic">Evidence: {r.evidence}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Suspend dialog */}
      <Dialog open={!!suspendTarget} onOpenChange={(v) => !v && setSuspendTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">Suspend {suspendTarget?.reported_user_name}?</DialogTitle>
            <DialogDescription>
              This prevents creating or joining crews for 4 months ({SUSPEND_DAYS} days). The user can still browse
              events and edit their profile, and can appeal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="suspend-reason">Reason (shown to the user)</Label>
            <Textarea
              id="suspend-reason"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="e.g. Repeated harassment reported by multiple members"
              rows={3}
              maxLength={500}
            />
          </div>
          <Button
            onClick={confirmSuspend}
            disabled={suspending}
            className="w-full gradient-primary text-white border-0"
          >
            {suspending ? "Applying..." : "Apply 4-month suspension"}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}