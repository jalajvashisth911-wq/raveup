import { useState } from "react";
import { Check, Loader2, XCircle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const RUNNING = ["pending", "running", "in_progress"];

function safeParse(value) {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

// One step the matchmaker took (reading the profile brief, checking open crews…).
// Collapsed to a state line; the raw parameters and result stay behind a tap.
export default function ToolCallCard({ toolCall }) {
  const [expanded, setExpanded] = useState(false);
  const status = String(toolCall?.status || "");
  const resultsText = typeof toolCall?.results === "string" ? toolCall.results : "";
  const failed =
    status === "failed" ||
    status === "error" ||
    /error|failed/i.test(resultsText) ||
    safeParse(toolCall?.results)?.success === false;
  const running = RUNNING.includes(status);

  const projection = toolCall?.display_projection;
  const hidden = projection?.hide_details && projection?.details_redacted;
  const label = hidden
    ? running
      ? projection.active_label
      : failed
      ? projection.error_label
      : projection.label
    : null;
  const name = label || String(toolCall?.name || "Step").replace(/_/g, " ");
  const stateWord = running ? "working" : failed ? "failed" : "done";

  const Icon = running ? Loader2 : failed ? XCircle : Check;

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => !hidden && setExpanded((v) => !v)}
        className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
      >
        <Icon className={cn("w-3.5 h-3.5 shrink-0", running && "animate-spin", failed && "text-destructive")} />
        <span className="capitalize">{name}</span>
        <span className="opacity-70">· {stateWord}</span>
        {!hidden && <ChevronRight className={cn("w-3 h-3 transition-transform", expanded && "rotate-90")} />}
      </button>
      {expanded && !hidden && (
        <div className="mt-1.5 p-2 rounded-lg bg-background/60 border border-border/50 text-[10px] leading-relaxed space-y-1.5">
          <div>
            <p className="text-muted-foreground uppercase tracking-wide">Parameters</p>
            <pre className="whitespace-pre-wrap break-words">
              {JSON.stringify(safeParse(toolCall?.arguments_string) ?? {}, null, 1)}
            </pre>
          </div>
          {toolCall?.results !== undefined && (
            <div>
              <p className="text-muted-foreground uppercase tracking-wide">Result</p>
              <pre className="whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                {JSON.stringify(safeParse(toolCall.results) ?? null, null, 1)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}