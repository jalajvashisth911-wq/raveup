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
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";

const REASONS = [
  { value: "harassment", label: "Harassment or abuse" },
  { value: "spam", label: "Spam or advertising" },
  { value: "fake_profile", label: "Fake profile" },
  { value: "no_show", label: "Didn't show up" },
  { value: "safety", label: "Safety concern" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "other", label: "Something else" },
];

export default function ReportUserDialog({ open, onOpenChange, reportedUser, context }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!reason || !reportedUser) return;
    setSending(true);
    try {
      await base44.entities.Report.create({
        reported_user_id: reportedUser.id,
        reported_user_name: reportedUser.name,
        reporter_name: getDisplayName(user),
        reason,
        details: details.trim(),
        context: context || "crew",
      });
      toast({
        title: "Report sent",
        description: "Our team will review it. Thanks for keeping RAVEUP safe.",
      });
      setReason(null);
      setDetails("");
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not send report", description: e.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">Report {reportedUser?.name}</DialogTitle>
          <DialogDescription>
            Reports are private. Only RAVEUP admins can see them.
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

        <Textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Add details (optional)"
          rows={3}
          maxLength={500}
        />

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