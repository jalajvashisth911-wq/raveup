import { LOGO_URL } from "@/lib/brand";

// Shown while the app boots and while we check who is signed in: the RAVEUP mark
// breathing over a slowly turning halo, instead of an empty screen.
export default function LogoLoader() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background">
      <div className="relative w-56 h-56 flex items-center justify-center">
        <div className="splash-halo absolute inset-0 rounded-full" />
        <img src={LOGO_URL} alt="RAVEUP" className="splash-logo relative h-40 w-auto" />
      </div>
    </div>
  );
}