import { useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The one back control every nested screen uses.
 *
 * It goes back in history when there is somewhere to go back to, and otherwise
 * opens the screen's parent (`fallback`) — so a deep link, a refresh, or a screen
 * opened from a notification can still be left. 44px tall for thumbs.
 */
export default function BackButton({ fallback = "/", label = "Back", className }) {
  const navigate = useNavigate();

  const goBack = () => {
    // React Router keeps an index in history state; without one (deep link,
    // refreshed tab) there is no previous screen inside the app.
    const index = window.history.state?.idx;
    const hasHistory = typeof index === "number" ? index > 0 : false;
    if (hasHistory) navigate(-1);
    else navigate(fallback, { replace: true });
  };

  return (
    <button
      type="button"
      onClick={goBack}
      className={cn(
        "tap-target relative inline-flex items-center gap-1 -ml-1 pl-1 pr-2 min-h-[44px] rounded-xl text-sm font-medium text-muted-foreground active:text-foreground active:bg-secondary/60 transition-colors",
        className
      )}
    >
      <ChevronLeft className="w-5 h-5" aria-hidden="true" />
      {label}
    </button>
  );
}