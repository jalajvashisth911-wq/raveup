import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import BottomNav from "@/components/BottomNav";
import { base44 } from "@/api/base44Client";
import { clearPendingPhone, getPendingPhone } from "@/lib/onboarding";

export default function AppLayout() {
  // A number left at the welcome gate rides along until the person is signed in,
  // then it lands on their account as their contact number.
  useEffect(() => {
    const phone = getPendingPhone();
    if (!phone) return;
    base44.auth.updateMe({ contact_phone: phone }).then(() => clearPendingPhone());
  }, []);

  return (
    <div className="min-h-screen bg-background flex justify-center lg:items-center lg:py-10">
      <div className="w-full max-w-md relative lg:w-[390px] lg:rounded-[2.75rem] lg:border lg:border-border/70 lg:bg-card lg:overflow-hidden lg:shadow-[0_0_90px_-25px_hsl(var(--primary)/0.55)]">
        <main className="min-h-screen pb-24 lg:min-h-0 lg:h-[780px] lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto no-scrollbar">
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  );
}