import { useState } from "react";
import { Flame, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEventInterest, markInterested } from "@/lib/interestStore";
import { useToast } from "@/components/ui/use-toast";

// "I'm Interested" with the unique count beside it.
//
// The count comes from the server (distinct accounts), never from a stored
// number in the event record, and the button can only move it once per account.
// Inside a card the whole row is already a link, so the press is stopped from
// navigating.
export default function InterestButton({ event, variant = "card", className }) {
  const { count, interested, trending, loaded } = useEventInterest(event?.id);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const press = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (interested || busy || !event?.id) return;
    setBusy(true);
    try {
      await markInterested(event.id);
    } catch (error) {
      toast({
        title: "Could not save your interest",
        description: error?.message || "Try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const size =
    variant === "detail"
      ? "h-11 px-4 text-sm gap-2"
      : "min-h-[44px] min-w-[44px] px-3 text-xs gap-1.5";

  const shared = cn(
    "inline-flex items-center justify-center rounded-full font-semibold shrink-0 border",
    size,
    interested
      ? "gradient-primary text-white border-transparent"
      : "bg-secondary/80 text-foreground border-border/60 hover:border-primary/50 hover:text-primary",
    busy && "opacity-70",
    className
  );

  const inner = (
    <>
      {busy ? (
        <Loader2 className={cn("animate-spin", variant === "detail" ? "w-4 h-4" : "w-3.5 h-3.5")} />
      ) : interested ? (
        <Check className={variant === "detail" ? "w-4 h-4" : "w-3.5 h-3.5"} />
      ) : (
        <Flame
          className={cn(
            variant === "detail" ? "w-4 h-4" : "w-3.5 h-3.5",
            trending ? "text-primary" : "text-muted-foreground"
          )}
        />
      )}
      <span className="whitespace-nowrap">
        {interested ? "Interested" : trending ? "Trending" : "I'm Interested"}
      </span>
      <span className="tabular-nums opacity-80">{loaded ? count : "·"}</span>
    </>
  );

  // Once this account is counted, the pill is a label rather than a button: in a
  // card it stops swallowing taps, so tapping it opens the event as expected.
  if (interested && !busy) {
    return (
      <span className={shared} aria-label={`Interested, ${count} interested`}>
        {inner}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={press}
      disabled={busy}
      aria-pressed={interested}
      aria-label={
        interested
          ? `Interested in ${event?.title || "this event"}, ${count} interested`
          : `Show interest in ${event?.title || "this event"}, ${count} interested`
      }
      className={cn(shared, "transition-colors")}
    >
      {inner}
    </button>
  );
}