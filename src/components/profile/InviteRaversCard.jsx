import { useState } from "react";
import { Share2, Copy, Check, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

const INVITE_LINK = `${window.location.origin}/welcome`;

// The more ravers join, the better the crews get — this is the link that brings
// them in.
export default function InviteRaversCard() {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(INVITE_LINK);
      setCopied(true);
      toast({ title: "Invite link copied", description: "Paste it anywhere and bring more ravers in." });
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      toast({ title: "Could not copy the link", variant: "destructive" });
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join me on RAVEUP",
          text: "Find your crew for the next rave.",
          url: INVITE_LINK,
        });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    copy();
  };

  return (
    <div className="mb-6 p-4 rounded-2xl bg-gradient-to-br from-primary/15 to-accent/10 border border-primary/30">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-primary/20">
          <UserPlus className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-heading text-base font-bold">Invite more ravers</p>
          <p className="text-xs text-muted-foreground mt-1">
            Send your link to friends who need a crew for the next night out.
          </p>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <Button className="flex-1 h-10 gradient-primary text-white border-0" onClick={share}>
          <Share2 className="w-4 h-4 mr-2" />
          Share invite
        </Button>
        <Button variant="secondary" className="h-10 px-3" onClick={copy} aria-label="Copy invite link">
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        </Button>
      </div>
    </div>
  );
}