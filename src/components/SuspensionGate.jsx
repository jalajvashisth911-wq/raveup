import { useEffect, useState } from "react";
import { format } from "date-fns";
import { ShieldAlert, Loader2, LogOut, Mail, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { LEGAL } from "@/lib/legal";
import { useToast } from "@/components/ui/use-toast";

// What a suspended or banned account sees instead of the app.
//
// The server refuses the restricted actions on its own (chat, crew joining, map
// pins, location sharing, friend requests, event interest), so this screen is the
// honest explanation rather than the only defence. The appeal box is here because a
// blocked member cannot reach their Profile, and every appeal has to stay reachable.
export default function SuspensionGate({ children }) {
  const { user, suspension, logout } = useAuth();
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!suspension || !user?.id) return;
    let cancelled = false;
    base44.entities.Appeal.filter({ created_by_id: user.id, status: "open" }, { limit: 1 })
      .then((res) => {
        if (!cancelled) setSent((res.items || []).length > 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [suspension?.id, user?.id]);

  if (!suspension || !user?.id) return children;

  const isBan = suspension.type === "ban";
  const ends = suspension.expires_at ? new Date(suspension.expires_at) : null;

  const submitAppeal = async () => {
    if (!message.trim()) return;
    setSending(true);
    try {
      await base44.entities.Appeal.create({
        user_id: user.id,
        user_name: getDisplayName(user),
        action_id: suspension.id,
        message: message.trim(),
        status: "open",
      });
      setSent(true);
      setMessage("");
      toast({ title: "Appeal submitted", description: "The RAVEUP team will review it." });
    } catch (e) {
      toast({ title: "Could not submit", description: e.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-[80vh] px-4 py-10 flex flex-col justify-center">
      <div className="text-center mb-6">
        <ShieldAlert className="w-12 h-12 text-destructive mx-auto" aria-hidden="true" />
        <h1 className="font-heading text-2xl font-bold mt-3">
          {isBan ? "Your account is closed" : "Your account is suspended"}
        </h1>
        <p className="text-sm text-muted-foreground mt-2">
          Crew chats, crews, maps, friend requests and showing interest in events are turned off for
          this account. You can still send an appeal below.
        </p>
      </div>

      <div className="bg-card rounded-2xl border border-border p-5 space-y-4">
        {suspension.reason && (
          <div className="rounded-xl bg-secondary/50 border border-border/50 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
              Reason on file
            </p>
            <p className="text-sm">{suspension.reason}</p>
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          {ends
            ? `Access returns on ${format(ends, "d MMMM yyyy 'at' h:mm a")}.`
            : isBan
            ? "This closure has no end date."
            : "There is no end date on this suspension."}
        </p>

        {sent ? (
          <div className="flex items-start gap-2 rounded-xl bg-primary/10 border border-primary/30 p-3.5">
            <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm">
              Your appeal is with the moderation team. You will see the answer on your profile.
            </p>
          </div>
        ) : (
          <>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell the moderation team why you think this is a mistake"
              rows={4}
              maxLength={1000}
            />
            <Button
              onClick={submitAppeal}
              disabled={!message.trim() || sending}
              className="w-full h-11 gradient-primary text-white border-0"
            >
              {sending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                  Sending...
                </>
              ) : (
                "Submit appeal"
              )}
            </Button>
          </>
        )}

        <a
          href={`mailto:${LEGAL.contactEmail}`}
          className="flex items-center justify-center gap-1.5 text-sm text-primary font-medium min-h-[44px]"
        >
          <Mail className="w-4 h-4" aria-hidden="true" />
          Contact support
        </a>

        <Button
          variant="ghost"
          onClick={() => logout("/welcome")}
          className="w-full h-11 text-muted-foreground"
        >
          <LogOut className="w-4 h-4 mr-2" aria-hidden="true" />
          Sign out
        </Button>
      </div>
    </div>
  );
}