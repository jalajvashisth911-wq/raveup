import { MapPin } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { positionOf, readMeetupPoint } from "@/lib/meetupPoints";

// A meetup point shared by a crew member: its own card in the chat, never mixed
// in with ordinary messages, with the reference photo when one was attached.
export default function MeetupMessageCard({ msg, eventTitle, isMine, photoUrl, onRespond, responding, onView }) {
  const { title, description, position } = readMeetupPoint(msg);
  const sentAt = msg.created_date ? format(new Date(msg.created_date), "h:mm a") : "";
  const who = isMine ? "You" : msg.user_name || "A crew member";

  return (
    <div className={cn(msg._pending && "opacity-60")}>
      <button
        type="button"
        onClick={() => onView?.()}
        className={cn(
          "w-full text-left rounded-2xl border overflow-hidden transition-colors",
          isMine
            ? "border-primary/60 bg-primary/15 hover:bg-primary/20"
            : "border-accent/50 bg-accent/10 hover:bg-accent/15"
        )}
      >
        {photoUrl ? (
          <img src={photoUrl} alt="Reference photo of the meetup spot" className="w-full h-32 object-cover" />
        ) : null}

        <div className="p-3">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-widest uppercase text-accent">
            <MapPin className="w-3 h-3" />
            Meet Here
          </span>
          <p className="mt-1.5 text-sm font-semibold leading-snug">{title || "Meetup point"}</p>
          {description && (
            <p className="mt-1 text-xs text-muted-foreground leading-snug line-clamp-2">{description}</p>
          )}
          <p className="mt-1.5 text-[11px] text-muted-foreground leading-snug">
            {[who, eventTitle, sentAt].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-accent">VIEW MEETUP →</p>
        </div>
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
    </div>
  );
}