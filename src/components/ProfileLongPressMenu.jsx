import { Link } from "react-router-dom";
import { BarChart3, CalendarCog, Shield, MapPin, UsersRound } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// Held on the Profile tab, this menu gives the owner the admin tools and the
// account switcher without hunting through the profile page.
export default function ProfileLongPressMenu({ open, onOpenChange, isAdmin, canSwitch, onSwitchAccount }) {
  // The owner menu (admin tools and account switching) exists only for the owner's
  // own accounts, so nobody else ever sees it.
  if (!canSwitch) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-heading">Owner tools</DialogTitle>
          <DialogDescription>Only you can see this menu.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {isAdmin && (
            <>
              <Button asChild variant="secondary" className="w-full justify-start">
                <Link to="/admin/events" onClick={() => onOpenChange(false)}>
                  <CalendarCog className="w-4 h-4 mr-2" />
                  Event Manager
                </Link>
              </Button>
              <Button asChild variant="secondary" className="w-full justify-start">
                <Link to="/admin/moderation" onClick={() => onOpenChange(false)}>
                  <Shield className="w-4 h-4 mr-2" />
                  Moderation
                </Link>
              </Button>
              <Button asChild variant="secondary" className="w-full justify-start">
                <Link to="/admin/analytics" onClick={() => onOpenChange(false)}>
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Analytics
                </Link>
              </Button>
              <Button asChild variant="secondary" className="w-full justify-start">
                <Link to="/admin/venues" onClick={() => onOpenChange(false)}>
                  <MapPin className="w-4 h-4 mr-2" />
                  Venue maps
                </Link>
              </Button>
            </>
          )}

          {canSwitch && (
            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                onOpenChange(false);
                onSwitchAccount();
              }}
            >
              <UsersRound className="w-4 h-4 mr-2" />
              Switch account
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}