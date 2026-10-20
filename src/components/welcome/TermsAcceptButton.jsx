import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

// The agreement step: nothing goes further until this button has been pressed.
export default function TermsAcceptButton({ accepted, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={accepted}
      className={cn(
        "w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors",
        accepted ? "border-primary/60 bg-primary/10" : "border-border/60 hover:border-border"
      )}
    >
      <span
        className={cn(
          "w-5 h-5 rounded-md border flex items-center justify-center shrink-0",
          accepted ? "bg-primary border-primary" : "border-muted-foreground/50"
        )}
      >
        {accepted && <Check className="w-3.5 h-3.5 text-primary-foreground" aria-hidden="true" />}
      </span>
      <span className="text-sm">
        Accept <span className="text-primary font-medium">Terms &amp; Conditions</span>
        <span className="block text-xs text-muted-foreground">
          {accepted ? "Accepted" : "Required to continue"}
        </span>
      </span>
    </button>
  );
}