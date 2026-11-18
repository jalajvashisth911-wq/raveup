import { Sparkles, X } from "lucide-react";
import { APP_VERSION } from "@/lib/appReleases";

// The "a new version is here" note at the top of the bell.
export default function ReleaseNotice({ release, onDismiss }) {
  if (!release) return null;

  return (
    <div className="px-3 pt-3">
      <div className="rounded-xl border border-primary/30 bg-primary/10 p-3">
        <div className="flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-primary mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              New version · v{release.version || APP_VERSION}
            </p>
            <p className="text-sm font-medium mt-0.5">{release.title}</p>
            <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">{release.notes}</p>
          </div>
          <button
            type="button"
            aria-label="Dismiss update note"
            onClick={onDismiss}
            className="tap-target relative p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}