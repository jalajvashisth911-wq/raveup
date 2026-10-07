import { Outlet } from "react-router-dom";
import BottomNav from "@/components/BottomNav";

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-md relative">
        <main className="min-h-screen pb-24">
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  );
}