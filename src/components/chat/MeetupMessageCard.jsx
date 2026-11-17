import { useState } from "react";
import { MapPin } from "lucide-react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { readMeetup } from "@/lib/meetupPoints";

// A meetup point shared by a crew member: its own card in the chat, never mixed
// in with ordinary messages. Tapping it opens the full description.
export default function MeetupMessageCard({ msg, eventTitle, isMine, onRespond, responding }) {
  const [open, setOpen] = useState(false);
  const { body } = readMeetup(msg.text);
  const sentAt = msg.created_date ? format(new Date(msg.created_date), "h:mm a") : "";
  const who = isMine ? "You" : msg.user_name || "A crew member";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "w-full text-left rounded-2xl border p-3 transition-colors",
          isMine
            ? "border-primary/60 bg-primary/15 hover:bg-primary/20"
            : "border-accent/50 bg-accent/10 hover:bg-accent/15",
          msg._pending && "opacity-60"
        )}
      >
        <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-widest uppercase text-accent">
          <MapPin className="w-3 h-3" />
          Meet Here
        </span>
        <p className="mt-1.5 text-sm font-medium leading-snug">{body}</p>
        <p className="mt-1.5 text-[11px] text-muted-foreground leading-snug">
          {[who, eventTitle, sentAt].filter(Boolean).join(" · ")}
        </p>
      </button>

      {!isMine && onRespond && (
        <button
          type="button"
          onClick={onRespond}
          disabled={responding}
          className="mt-1.5 px-2.5 py-1 rounded-full bg-accent/15 border border-accent/40 text-[11px] font-semibold text-accent disabled:opacity-50"
        >
          On my way! 🏃
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <MapPin className="w-4 h-4 text-accent" />
              Meet Here
            </DialogTitle>
            <DialogDescription>Meetup point shared in this crew chat.</DialogDescription>
          </DialogHeader>

          <p className="text-base leading-snug">{body}</p>

          <div className="text-xs text-muted-foreground space-y-1">
            <p>Shared by {who}</p>
            {eventTitle && <p>{eventTitle}</p>}
            {sentAt && <p>{sentAt}</p>}
          </div>

          {!isMine && onRespond && (
            <Button
              variant="secondary"
              onClick={() => {
                setOpen(false);
                onRespond();
              }}
              disabled={responding}
            >
              On my way! 🏃
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}