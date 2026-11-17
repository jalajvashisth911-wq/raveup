import { useState } from "react";
import { Link } from "react-router-dom";
import { Beer, MapPin, Music, Pencil, PenLine, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { hasCustomPoints, pointsForEvent } from "@/lib/meetupPoints";
import MeetupConfirmDialog from "@/components/meetup/MeetupConfirmDialog";
import EditMeetupPointsDialog from "@/components/meetup/EditMeetupPointsDialog";

const GROUP_ICONS = { stage: Music, bar: Beer, general: MapPin };

// Finding your crew without an indoor map: pick the wording that matches where
// you are standing, confirm it, and it lands in that crew's chat. Every send
// goes through the crew chat function, which checks membership itself.
export default function MeetupPointsPanel({ event, crew, user, closed, onEventUpdated }) {
  const [picker, setPicker] = useState(null);
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);
  const { toast } = useToast();

  const groups = pointsForEvent(event);
  const isAdmin = user?.role === "admin";
  const canSend = !!crew && !closed;

  const pick = (point) => {
    if (!canSend) return;
    setPicker(point);
  };

  const send = async (description) => {
    if (!canSend || !description) return;
    setSending(true);
    try {
      // Membership, the crew's member list and the message shape are all written
      // by the server, so this can only ever reach the crew it belongs to.
      await base44.functions.invoke("crewChat", {
        action: "send",
        crew_id: crew.id,
        type: "meetup",
        text: description,
      });
      setPicker(null);
      toast({
        title: `Sent to ${crew.name || "your crew"}`,
        description: "They can see where you are now.",
      });
    } catch (e) {
      toast({
        title: "Couldn't send your spot",
        description: e?.response?.data?.error || e.message,
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-heading text-2xl font-extrabold tracking-tight">FIND YOUR CREW</h2>
          <p className="text-sm text-muted-foreground mt-1 leading-snug">
            Can't find your friends? Choose a meetup point and let your crew know where you are.
          </p>
        </div>
        {isAdmin && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditing(true)}
            className="shrink-0 text-muted-foreground"
          >
            <Pencil className="w-3.5 h-3.5 mr-1" />
            Edit
          </Button>
        )}
      </div>

      {!crew ? (
        <div className="mt-4 p-3 rounded-2xl bg-card border border-border/50">
          <p className="text-sm font-medium">You're not in a crew for this event yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Join or create a crew first, then your meetup point goes straight into that crew's chat.
          </p>
          <Link to={`/events/${event.id}`}>
            <Button size="sm" variant="secondary" className="mt-2.5">
              <Users className="w-4 h-4 mr-1.5" />
              Find a crew
            </Button>
          </Link>
        </div>
      ) : closed ? (
        <div className="mt-4 p-3 rounded-2xl bg-card border border-border/50">
          <p className="text-sm font-medium">This crew chat has closed</p>
          <p className="text-xs text-muted-foreground mt-1">
            Meetup points can't be shared after the event has finished.
          </p>
        </div>
      ) : (
        <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-[11px] min-w-0">
          <Users className="w-3 h-3 text-primary shrink-0" />
          <span className="truncate">Sends to {crew.name || "your crew"} chat</span>
        </div>
      )}

      <div className="mt-4 space-y-4">
        {groups.map((group) => {
          const Icon = GROUP_ICONS[group.key] || MapPin;
          return (
            <section key={group.key}>
              <p className="text-[11px] font-bold tracking-widest text-muted-foreground mb-2">
                {group.label}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {group.points.map((point) => (
                  <button
                    key={point.label}
                    type="button"
                    onClick={() => pick({ kind: "point", label: point.label })}
                    disabled={!canSend}
                    className="flex items-start gap-2 p-3 min-h-[56px] rounded-2xl bg-card border border-border/60 text-left text-sm leading-snug hover:border-primary/60 hover:bg-primary/5 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100"
                  >
                    <Icon className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{point.label}</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}

        <button
          type="button"
          onClick={() => pick({ kind: "custom" })}
          disabled={!canSend}
          className="w-full flex items-center gap-2 p-3.5 min-h-[56px] rounded-2xl bg-secondary/60 border border-dashed border-primary/40 text-left text-sm font-semibold hover:border-primary hover:bg-primary/10 active:scale-[0.99] transition-all disabled:opacity-50 disabled:active:scale-100"
        >
          <PenLine className="w-4 h-4 text-primary shrink-0" />
          WRITE MY OWN LOCATION
        </button>
      </div>

      <p className="text-[11px] text-muted-foreground mt-3 leading-snug">
        {hasCustomPoints(event)
          ? "Points set for this event. Still plain-language directions, not a tracked position."
          : "Suggested wordings, not verified venue locations. Not every venue has a stage, bar or washroom where these say."}
      </p>

      <MeetupConfirmDialog
        picker={picker}
        crewName={crew?.name}
        sending={sending}
        onCancel={() => setPicker(null)}
        onConfirm={send}
      />

      <EditMeetupPointsDialog
        event={event}
        open={editing}
        onClose={() => setEditing(false)}
        onSaved={(points) => onEventUpdated?.(points)}
      />
    </div>
  );
}