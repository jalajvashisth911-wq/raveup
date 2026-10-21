import { useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { Home, CalendarDays, Users, MapPin, User } from "lucide-react";
import { cn } from "@/lib/utils";
import AccountSwitcherDialog from "@/components/account/AccountSwitcherDialog";
import ProfileLongPressMenu from "@/components/ProfileLongPressMenu";
import { useAuth } from "@/lib/AuthContext";
import { canSwitchAccounts } from "@/lib/accountSwitcher";

const LONG_PRESS_MS = 500;

const NAV_ITEMS = [
  { to: "/", icon: Home, label: "Home" },
  { to: "/events", icon: CalendarDays, label: "Events" },
  { to: "/crew", icon: Users, label: "My Crew" },
  { to: "/map", icon: MapPin, label: "Map" },
  { to: "/profile", icon: User, label: "Profile" },
];

export default function BottomNav() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const ownerMode = canSwitchAccounts(user);
  const longPressEnabled = isAdmin || ownerMode;
  const [menuOpen, setMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const pressTimer = useRef(null);
  const longPressed = useRef(false);

  const startPress = () => {
    longPressed.current = false;
    clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => {
      longPressed.current = true;
      setMenuOpen(true);
    }, LONG_PRESS_MS);
  };

  const cancelPress = () => clearTimeout(pressTimer.current);

  // Held on the Profile tab: opens the owner menu instead of navigating.
  const profilePressProps = {
    onPointerDown: startPress,
    onPointerUp: cancelPress,
    onPointerLeave: cancelPress,
    onPointerCancel: cancelPress,
    onClick: (event) => {
      if (longPressed.current) {
        event.preventDefault();
        longPressed.current = false;
      }
    },
  };

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 px-3"
      style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto w-full max-w-md glass border border-border/50 rounded-2xl flex items-center justify-around py-2 px-2 shadow-2xl">
        {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            {...(to === "/profile" && longPressEnabled ? profilePressProps : {})}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition-all duration-200",
                isActive ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
              )
            }
          >
            <Icon className="w-5 h-5" />
            <span className="text-[10px] font-medium">{label}</span>
          </NavLink>
        ))}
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