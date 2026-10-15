import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { getDisplayName } from "@/lib/userUtils";
import { submitReport } from "@/lib/safety";
import { cn } from "@/lib/utils";

const REASONS = [
  { value: "harassment", label: "Harassment or abuse" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "spam", label: "Spam or advertising" },
  { value: "impersonation", label: "Impersonation / fake profile" },
  { value: "threats", label: "Threats or safety risk" },
  { value: "no_show", label: "Didn't show up" },
  { value: "other", label: "Something else" },
];

export default function ReportUserDialog({ open, onOpenChange, reportedUser, context }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState("");
  const [evidence, setEvidence] = useState("");
  const [sending, setSending] = useState(false);

  const reset = () => {
    setReason(null);
    setDetails("");
    setEvidence("");
  };

  const submit = async () => {
    if (!reason || !reportedUser) return;
    setSending(true);
    try {
      const { updated } = await submitReport({
        reportedUser: { ...reportedUser, reporterId: user.id },
        reason,
        details,
        evidence,
        context: context || "crew",
        reporterName: getDisplayName(user),
      });
      toast({
        title: updated ? "Report updated" : "Report sent",
        description: updated
          ? "We updated your existing report. Only one report per person counts."
          : "Our team will review it. Thanks for keeping RAVEUP safe.",
      });
      reset();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not send report", description: e.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">Report {reportedUser?.name}</DialogTitle>
          <DialogDescription>
            Reports are private. Only RAVEUP admins can see them, and the person you report is never
            told it was you.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {REASONS.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => setReason(r.value)}
              className={cn(
                "w-full text-left px-3.5 py-2.5 rounded-xl border text-sm transition-all",
                reason === r.value
                  ? "border-primary bg-primary/10"
                  : "border-border/50 hover:border-border"
              )}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="report-details">Details (optional)</Label>
          <Textarea
            id="report-details"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="What happened?"
            rows={3}
            maxLength={500}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="report-evidence">Evidence (optional)</Label>
          <Textarea
            id="report-evidence"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            placeholder="e.g. quote the message, or where/when it happened"
            rows={2}
            maxLength={500}
          />
          <p className="text-[11px] text-muted-foreground">
            Describe what you saw — this helps admins review but isn't verified automatically.
          </p>
        </div>

        <Button
          onClick={submit}
          disabled={!reason || sending}
          className="w-full gradient-primary text-white border-0"
        >
          {sending ? "Sending..." : "Submit Report"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}