import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MEETUP_MAX, meetupPhrase } from "@/lib/meetupPoints";

// The confirmation step before anything reaches the crew: a tapped card only
// selects a spot, and the message is sent when Send is pressed here.
export default function MeetupConfirmDialog({ picker, crewName, sending, onCancel, onConfirm }) {
  const [text, setText] = useState("");
  const isCustom = picker?.kind === "custom";

  useEffect(() => {
    setText("");
  }, [picker]);

  const description = isCustom ? meetupPhrase(text) : meetupPhrase(picker?.label);
  const canSend = !!description && !sending;

  return (
    <Dialog open={!!picker} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            Send to {crewName || "your crew"}?
          </DialogTitle>
          <DialogDescription>
            {isCustom
              ? "Describe where you are in your own words."
              : "Your crew gets this in their chat right away."}
          </DialogDescription>
        </DialogHeader>

        {isCustom ? (
          <div>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MEETUP_MAX))}
              placeholder="I'm beside the red lighting structure."
              rows={3}
              autoFocus
            />
            <p className="text-[11px] text-muted-foreground text-right mt-1">
              {text.length}/{MEETUP_MAX}
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-secondary border border-border/50 px-3 py-2.5 text-sm">
            {picker?.label}
          </div>
        )}

        <div className="rounded-2xl bg-accent/10 border border-accent/30 px-3 py-2.5">
          <p className="text-[10px] font-bold tracking-widest uppercase text-accent mb-1">
            📍 Meetup location
          </p>
          <p className="text-sm leading-snug">
            {description || "Tell your crew where you are."} Come meet me here!
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onCancel} disabled={sending}>
            Cancel
          </Button>
          <Button
            className="flex-1 gradient-primary text-white border-0"
            onClick={() => onConfirm(description)}
            disabled={!canSend}
          >
            {sending ? "Sending..." : "Send"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}