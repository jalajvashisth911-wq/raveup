import { useState } from "react";
import { ChevronDown, CheckCircle2, XCircle, ImageOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import EventImage from "@/components/EventImage";
import EventReviewForm from "@/components/admin/EventReviewForm";
import { eventDateLong } from "@/lib/eventStatus";
import { cn } from "@/lib/utils";

// One row in the admin review queue. Shows exactly why the server's publication
// gate is blocking the record, and the actions an admin can take.
export default function AdminEventReviewCard({ event, onChanged }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const reasons = event.eligibility?.reasons || [];
  const blockers = reasons.filter((reason) => reason !== "Not published yet");
  const canPublish = blockers.length === 0;

  const update = async (patch, message) => {
    setBusy(true);
    try {
      await base44.entities.Event.update(event.id, patch);
      toast({ title: message });
      onChanged?.();
    } catch (e) {
      toast({ title: "Update failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const confirmArtwork = () =>
    update(
      { artwork_verified: true, image_status: "found" },
      "Artwork confirmed as genuine event artwork"
    );

  const publish = () =>
    update(
      { publication_status: "published", source_verified_at: new Date().toISOString() },
      "Event published"
    );

  const findImage = async () => {
    setBusy(true);
    try {
      await base44.functions.invoke("findEventImage", { event_id: event.id, force: true });
      toast({ title: "Artwork search finished" });
      onChanged?.();
    } catch (e) {
      toast({ title: "Artwork search failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl bg-card border border-border/50 overflow-hidden">
      <div className="flex gap-3 p-3">
        <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
          <EventImage event={event} className="w-full h-full" imgClassName="w-full h-full object-cover" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading font-semibold text-sm leading-tight truncate">{event.title}</h3>
            {canPublish ? (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                Ready
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-400 shrink-0">
                <XCircle className="w-3 h-3" />
                Blocked
              </span>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
            {event.venue || "No venue"} · {event.city || "No city"}
            {event.province ? `, ${event.province}` : ""}
          </p>
          <p className="text-[11px] text-muted-foreground">{eventDateLong(event.date)}</p>
          <p className="text-[10px] text-muted-foreground mt-1">
            {event.publication_status || "no publication status"} · {event.status || "no status"}
            {event.artwork_verified ? " · artwork confirmed" : " · artwork unconfirmed"}
          </p>
        </div>
      </div>

      {reasons.length > 0 && (
        <div className="px-3 pb-3">
          <ul className="space-y-1">
            {reasons.map((reason) => (
              <li key={reason} className="text-[11px] text-amber-300/90 flex items-start gap-1.5">
                <XCircle className="w-3 h-3 shrink-0 mt-0.5" />
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="px-3 pb-3 flex flex-wrap items-center gap-2">
        {!event.artwork_verified && (
          <Button size="sm" variant="secondary" onClick={confirmArtwork} disabled={busy}>
            Confirm artwork
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={findImage} disabled={busy}>
          <ImageOff className="w-3.5 h-3.5 mr-1.5" />
          Re-run artwork search
        </Button>
        <Button
          size="sm"
          className="gradient-primary text-white border-0"
          onClick={publish}
          disabled={busy || !canPublish || event.publication_status === "published"}
        >
          Publish
        </Button>
        {event.publication_status === "published" && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => update({ publication_status: "pending_review" }, "Event unpublished")}
            disabled={busy}
          >
            Unpublish
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => update({ publication_status: "archived" }, "Event archived")}
          disabled={busy || event.publication_status === "archived"}
        >
          Archive
        </Button>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="ml-auto flex items-center gap-1 text-[11px] text-primary font-medium"
        >
          {open ? "Close" : "Edit details"}
          <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", open && "rotate-180")} />
        </button>
      </div>

      {open && (
        <div className="border-t border-border/50 p-3">
          <EventReviewForm event={event} onSaved={onChanged} />
        </div>
      )}
    </div>
  );
}