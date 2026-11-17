import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import BottomNav from "@/components/BottomNav";
import AppTopBar from "@/components/AppTopBar";
import TermsGate from "@/components/TermsGate";
import SuspensionGate from "@/components/SuspensionGate";
import RouteTransition from "@/components/RouteTransition";
import { base44 } from "@/api/base44Client";
import { clearPendingPhone, getPendingPhone } from "@/lib/onboarding";
import NotificationAlerts from "@/components/notifications/NotificationAlerts";

export default function AppLayout() {
  // A number left at the welcome gate rides along until the person is signed in,
  // then it lands on their account as their contact number.
  useEffect(() => {
    const phone = getPendingPhone();
    if (!phone) return;
    base44.auth.updateMe({ contact_phone: phone }).then(() => clearPendingPhone());
  }, []);

  // A signed-in session counts as one active user for the day; the server keeps
  // it to one record per account per day, so opening the app twice is one person.
  useEffect(() => {
    base44.functions.invoke("trackActivity", { action: "login" }).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <AppTopBar />
      <main className="min-h-screen pb-24">
        <div className="mx-auto w-full max-w-3xl overflow-x-hidden">
          <SuspensionGate>
            <TermsGate>
              <RouteTransition>
                <Outlet />
              </RouteTransition>
            </TermsGate>
          </SuspensionGate>
        </div>
      </main>
      <BottomNav />
      <NotificationAlerts />
    </div>
  );
}