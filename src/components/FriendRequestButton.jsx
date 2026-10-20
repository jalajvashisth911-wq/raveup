import { UserPlus, Check, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const CHIP = "flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium shrink-0";

// One small control per crew member: ask to stay friends, accept a request they
// already sent, or show the state so nobody asks twice.
export default function FriendRequestButton({ state, busy, onAdd, onAccept }) {
  if (state === "friends") {
    return (
      <span className={cn(CHIP, "bg-accent/10 text-accent")}>
        <Check className="w-3 h-3" />
        Friends
      </span>
    );
  }

  if (state === "outgoing") {
    return (
      <span className={cn(CHIP, "bg-secondary text-muted-foreground")}>
        <Clock className="w-3 h-3" />
        Asked
      </span>
    );
  }

  if (state === "incoming") {
    return (
      <button
        type="button"
        onClick={onAccept}
        disabled={busy}
        className={cn(CHIP, "gradient-primary text-white disabled:opacity-50")}
      >
        <UserPlus className="w-3 h-3" />
        Accept
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={busy}
      className={cn(CHIP, "bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-50")}
    >
      <UserPlus className="w-3 h-3" />
      Add
    </button>
  );
}