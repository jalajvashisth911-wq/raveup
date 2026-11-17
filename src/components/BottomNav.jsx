import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Compass, MessageCircle, Sparkles, User, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import AccountSwitcherDialog from "@/components/account/AccountSwitcherDialog";
import ProfileLongPressMenu from "@/components/ProfileLongPressMenu";
import { useAuth } from "@/lib/AuthContext";
import { canSwitchAccounts } from "@/lib/accountSwitcher";
import { rememberTabLocation, rememberedTabLocation } from "@/lib/tabStacks";

const DOUBLE_TAP_MS = 320;

// Which tab a screen belongs to. Crew screens belong to Join or Connect by their
// tab, and a crew's own page always belongs to Connect (that is where its chat and
// map are). Anything else (safety, admin) lights no tab.
function tabKeyFor(pathname, tab) {
  if (pathname.startsWith("/crew")) return tab === "find" ? "join" : "connect";
  if (pathname.startsWith("/events") || pathname === "/map") return "explore";
  if (pathname.startsWith("/buddy")) return "buddy";
  if (pathname.startsWith("/profile")) return "profile";
  return null;
}

// The four pillars of RaveUp, plus the account tab. Buddy sits in the middle so
// it is the easiest tab to reach with one thumb, and it never leaves the bar.
const NAV_ITEMS = [
  // Explore means discovering events, so it opens the events listing rather than
  // the homepage. Home stays its own destination, reached from the RAVEUP logo.
  // `root` is the top of each tab's stack: what a tap on it returns to.
  { key: "explore", to: "/events", root: "/events", path: "/events", icon: Sparkles, label: "Explore" },
  { key: "join", to: "/crew?tab=find", root: "/crew?tab=find", path: "/crew", tab: "find", icon: UserPlus, label: "Join" },
  { key: "buddy", to: "/buddy", root: "/buddy", path: "/buddy", icon: Compass, label: "Buddy" },
  { key: "connect", to: "/crew?tab=mine", root: "/crew?tab=mine", path: "/crew", tab: "mine", icon: MessageCircle, label: "Connect" },
  { key: "profile", to: "/profile", root: "/profile", path: "/profile", icon: User, label: "Profile" },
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
  const activeKey = tabKeyFor(pathname, tab);
  const isActive = (item) => item.key === activeKey;

  // Each tab keeps its own place: record where you are, so leaving for another
  // tab and coming back returns you to the same screen.
  useEffect(() => {
    rememberTabLocation(activeKey, { pathname, search });
  }, [activeKey, pathname, search]);

  // Where a tap leads. Tapping the tab you are already on resets it to its root;
  // another tab returns to the screen you last had open in it.
  const linkTarget = (item) =>
    isActive(item) ? item.root : rememberedTabLocation(item.key) || item.to;

  const handleTabClick = (event, item) => {
    // Two quick taps on the Profile tab open the owner menu; a single tap still
    // opens the profile as usual.
    if (item.path === "/profile" && doubleTapEnabled) {
      const now = Date.now();
      if (now - lastTap.current < DOUBLE_TAP_MS) {
        event.preventDefault();
        lastTap.current = 0;
        setMenuOpen(true);
        return;
      }
      lastTap.current = now;
    }

    // Re-selecting the tab you are already on returns to its root; if that root is
    // already on screen, it simply jumps to the top the way a native tab bar does.
    if (!isActive(item)) return;
    if (`${pathname}${search}` === item.root) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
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
              key={item.key}
              to={linkTarget(item)}
              aria-current={active ? "page" : undefined}
              onClick={(event) => handleTabClick(event, item)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-xl transition-all duration-200",
                active
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[11px] font-semibold uppercase tracking-wide">{item.label}</span>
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