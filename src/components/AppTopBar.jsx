import { Link } from "react-router-dom";
import { LOGO_URL } from "@/lib/brand";
import NotificationBell from "@/components/NotificationBell";

// A slim bar that stays on screen so requests and new events are always one tap
// away, on every page of the app.
export default function AppTopBar() {
  return (
    <header
      className="sticky top-0 z-40 pt-safe bg-background/90 backdrop-blur-md border-b border-border/60"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="mx-auto w-full max-w-3xl h-14 px-3 flex items-center justify-between">
        <Link to="/" aria-label="RAVEUP home" className="tap-target relative inline-flex items-center">
          <img src={LOGO_URL} alt="RAVEUP" className="h-7 w-auto" />
        </Link>
        <NotificationBell />
      </div>
    </header>
  );
}