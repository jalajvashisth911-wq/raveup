import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ChevronRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LOGO_URL } from "@/lib/brand";
import { acceptTerms, hasAcceptedTerms } from "@/lib/onboarding";

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// First launch on a device: RAVEUP asks for an email address, then for agreement to
// the Terms & Conditions, before any account is created. Once that is done on this
// device the gate steps aside and the usual sign-up and log-in take over.
export default function Welcome() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");

  if (hasAcceptedTerms()) {
    return <Navigate to="/login" replace />;
  }

  const contact = email.trim();
  const valid = isEmail(contact);

  const handleContinue = () => {
    acceptTerms();
    navigate(`/register?email=${encodeURIComponent(contact)}`);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
            <div className="splash-halo absolute inset-0 rounded-full opacity-70" />
            <img src={LOGO_URL} alt="RAVEUP" className="splash-logo relative h-24 w-auto" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-2">Welcome to RAVEUP</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Find your crew for the next night out. Enter your email to get started.
          </p>
        </div>

        <div className="bg-card rounded-2xl border border-border p-6 space-y-5">
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              placeholder="you@email.com"
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 pl-9"
            />
          </div>
          <Button className="w-full h-11" disabled={!valid} onClick={handleContinue}>
            Continue
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Button>
          <p className="text-[11px] text-muted-foreground text-center">
            You'll be asked to accept the{" "}
            <Link to="/terms" className="text-primary font-medium">
              Terms and Conditions
            </Link>{" "}
            once you are signed in.
          </p>
        </div>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Already have an account?{" "}
          <Link to="/login" className="text-primary font-medium">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}