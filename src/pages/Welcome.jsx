import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ChevronRight, Mail, CalendarHeart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LOGO_URL } from "@/lib/brand";
import { acceptTerms, ageFromDate, hasAcceptedTerms, MIN_AGE, rememberSignup } from "@/lib/onboarding";
import SafeAreaPage from "@/components/SafeAreaPage";

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const today = new Date().toISOString().slice(0, 10);

// First launch on a device: RAVEUP asks for an email address, the day the person
// landed on Earth (the door staff needs it), and a promise that all of it is true.
// Once that is done on this device the gate steps aside and sign-up takes over.
export default function Welcome() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [arrival, setArrival] = useState("");
  const [honest, setHonest] = useState(false);
  const [error, setError] = useState("");

  if (hasAcceptedTerms()) {
    return <Navigate to="/login" replace />;
  }

  const contact = email.trim();
  const emailOk = isEmail(contact);
  const age = ageFromDate(arrival);
  const ready = emailOk && age !== null && honest;

  const handleContinue = () => {
    if (age === null) {
      setError("Pick the exact day you arrived on this planet.");
      return;
    }
    if (age < MIN_AGE) {
      setError("Not yet, legend. Come back when the door staff will actually let you in.");
      return;
    }
    setError("");
    rememberSignup({ email: contact, birthDate: arrival });
    acceptTerms();
    navigate(`/register?email=${encodeURIComponent(contact)}`);
  };

  return (
    <SafeAreaPage center className="px-5">
      <div className="w-full max-w-md py-10">
        <div className="text-center mb-8">
          <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
            <div className="splash-halo absolute inset-0 rounded-full opacity-70" />
            <img src={LOGO_URL} alt="RAVEUP" className="splash-logo relative h-24 w-auto" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-2">Welcome to RAVEUP</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Find your crew for the next night out. Two things before we let you in.
          </p>
        </div>

        <div className="bg-card rounded-2xl border border-border p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
              Where we send the good stuff
            </p>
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
            <p className="text-[11px] text-muted-foreground mt-1.5">
              Your first name comes from this, so no long form later.
            </p>
          </div>

          <div className="rounded-xl bg-secondary/50 border border-border/50 p-3.5">
            <p className="text-sm font-semibold flex items-center gap-1.5">
              <CalendarHeart className="w-4 h-4 text-primary" aria-hidden="true" />
              The day you crash-landed on Earth
            </p>
            <p className="text-[11px] text-muted-foreground mt-1 mb-2.5">
              Bouncers, promoters and the law all want to know you're {MIN_AGE}+. Give us the real date,
              we promise we can tell when the maths doesn't add up.
            </p>
            <Input
              type="date"
              max={today}
              value={arrival}
              onChange={(e) => setArrival(e.target.value)}
              className="h-11"
            />
          </div>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={honest}
              onChange={(e) => setHonest(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-fuchsia-500"
            />
            <span className="text-[11px] leading-relaxed text-muted-foreground">
              Everything above is true and legal: my real email, my real arrival date, no burner nonsense.
              I've read the{" "}
              <Link to="/terms" className="text-primary font-medium">
                Terms and Conditions
              </Link>{" "}
              and the{" "}
              <Link to="/privacy" className="text-primary font-medium">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          {error && (
            <p className="text-xs text-destructive bg-destructive/10 border border-destructive/30 rounded-lg p-2.5">
              {error}
            </p>
          )}

          <Button className="w-full h-11" disabled={!ready} onClick={handleContinue}>
            Let me in
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Already have an account?{" "}
          <Link to="/login" className="text-primary font-medium">
            Log in
          </Link>
        </p>
      </div>
    </SafeAreaPage>
  );
}