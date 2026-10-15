import { useState } from "react";
import { Sparkles, Loader2, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";

// Admin-only controls to find, replace, or remove an event's cover image.
// The actual web search runs in the findEventImage backend function (admin-gated).
export default function EventImageManager({ event, onUpdated }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [removing, setRemoving] = useState(false);
  if (!event) return null;

  const findImage = async () => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke("findEventImage", {
        event_id: event.id,
        force: !!event.image_url,
      });
      const data = res.data || {};
      if (data.found && data.image_url) {
        toast({
          title: "Event image found ✨",
          description: data.image_source_url ? "Saved from the official source." : undefined,
        });
      } else {
        toast({
          title: "No suitable image found",
          description: "Showing the RaveUp placeholder. Retry later or upload one manually.",
        });
      }
      onUpdated?.();
    } catch (e) {
      toast({ title: "Image search failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const removeImage = async () => {
    setRemoving(true);
    try {
      await base44.entities.Event.update(event.id, {
        image_url: "",
        image_status: "removed",
      });
      toast({ title: "Image removed" });
      onUpdated?.();
    } catch (e) {
      toast({ title: "Could not remove", description: e.message, variant: "destructive" });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Admin: search the organizer's official site or ticketing page for this event's promotional
        cover image. Only matched artwork is saved; otherwise the RaveUp placeholder is shown.
      </p>
      <div className="flex gap-2">
        <Button
          onClick={findImage}
          disabled={loading || removing}
          variant="secondary"
          size="sm"
          className="flex-1"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4 mr-2" />
          )}
          {loading
            ? "Searching…"
            : event.image_url
            ? "Replace Image (AI)"
            : "Find Image (AI)"}
        </Button>
        {event.image_url && (
          <Button
            onClick={removeImage}
            disabled={loading || removing}
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
          >
            {removing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
            Remove
          </Button>
        )}
      </div>
      {event.image_source_url && (
        <a
          href={event.image_source_url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 text-[11px] text-accent hover:underline truncate"
        >
          <ExternalLink className="w-3 h-3 shrink-0" />
          <span className="truncate">Image source</span>
        </a>
      )}
      {event.image_attribution && (
        <p className="text-[11px] text-muted-foreground">Credit: {event.image_attribution}</p>
      )}
    </div>
  );
}