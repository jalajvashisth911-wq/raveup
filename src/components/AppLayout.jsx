import { Outlet } from "react-router-dom";
import BottomNav from "@/components/BottomNav";

export default function AppLayout() {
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