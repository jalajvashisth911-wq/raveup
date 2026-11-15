import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Compass, MessageCircle, Sparkles, User, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import AccountSwitcherDialog from "@/components/account/AccountSwitcherDialog";
import ProfileLongPressMenu from "@/components/ProfileLongPressMenu";
import { useAuth } from "@/lib/AuthContext";
import { canSwitchAccounts } from "@/lib/accountSwitcher";

const DOUBLE_TAP_MS = 320;

// The four pillars of RaveUp, plus the account tab. Buddy sits in the middle so
// it is the easiest tab to reach with one thumb, and it never leaves the bar.
const NAV_ITEMS = [
  // Explore means discovering events, so it opens the events listing rather than
  // the homepage. Home stays its own destination, reached from the RAVEUP logo.
  { to: "/events", path: "/events", icon: Sparkles, label: "Explore" },
  { to: "/crew?tab=find", path: "/crew", tab: "find", icon: UserPlus, label: "Join" },
  { to: "/buddy", path: "/buddy", icon: Compass, label: "Buddy" },
  { to: "/crew?tab=mine", path: "/crew", tab: "mine", icon: MessageCircle, label: "Connect" },
  { to: "/profile", path: "/profile", icon: User, label: "Profile" },
];

export default function BottomNav() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const ownerMode = canSwitchAccounts(user);
  const doubleTapEnabled = ownerMode;
  const [menuOpen, setMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const lastTap = useRef(0);
  const { pathname, search } = useLocation();
  const tab = new URLSearchParams(search).get("tab") || "mine";

  // Join and Connect share the crews route, so the tab decides which one is lit
  // rather than the path alone.
  const isActive = (item) => {
    if (item.tab) {
      return pathname.startsWith("/crew") && (item.tab === "find" ? tab === "find" : tab !== "find");
    }
    return pathname === item.path || pathname.startsWith(`${item.path}/`);
  };

  // Two quick taps on the Profile tab open the owner menu; a single tap still
  // opens the profile as usual.
  const profilePressProps = {
    onClick: (event) => {
      const now = Date.now();
      if (now - lastTap.current < DOUBLE_TAP_MS) {
        event.preventDefault();
        lastTap.current = 0;
        setMenuOpen(true);
        return;
      }
      lastTap.current = now;
    },
  };

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 px-3"
      style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto w-full max-w-md glass border border-border/50 rounded-2xl flex items-center justify-around py-2 px-1 shadow-2xl">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              {...(item.path === "/profile" && doubleTapEnabled ? profilePressProps : {})}
              className={cn(
                "flex flex-col items-center gap-1 px-2.5 py-1.5 rounded-xl transition-all duration-200",
                active
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold uppercase tracking-wide">{item.label}</span>
            </Link>
          );
        })}
      </div>

      <ProfileLongPressMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        isAdmin={isAdmin}
        canSwitch={ownerMode}
        onSwitchAccount={() => setSwitcherOpen(true)}
      />

      {ownerMode && <AccountSwitcherDialog open={switcherOpen} onOpenChange={setSwitcherOpen} />}
    </nav>
  );
}