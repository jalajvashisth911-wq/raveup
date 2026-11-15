import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, CalendarHeart, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { LOGO_URL } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";
import { MIN_AGE, ageFromDate } from "@/lib/onboarding";

// The legal gate a signed-in account passes before the app opens.
//
// It closes two holes that the first-launch welcome screen could not: signing in
// with Google, or landing on the sign-up page directly, skipped the 19+ check
// entirely. So the age check and the Terms acceptance both live here, against the
// account itself rather than the device — and acceptance is stored with the version
// of the documents that was accepted, so a revised version is asked for again.
export default function TermsGate({ children }) {
  const { user, refreshUser } = useAuth();
  const [birthDate, setBirthDate] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  if (!user?.id) return children;

  const storedBirthDate = user?.birth_date || user?.data?.birth_date || "";
  const needsBirthDate = !storedBirthDate;
  const acceptedVersion = user?.terms_accepted_version || user?.data?.terms_accepted_version || "";
  const needsTerms = !user?.data?.terms_accepted_at || acceptedVersion !== LEGAL.termsVersion;

  if (!needsBirthDate && !needsTerms) return children;

  const today = new Date().toISOString().slice(0, 10);
  const typedAge = needsBirthDate ? ageFromDate(birthDate) : null;

  const accept = async () => {
    if (needsBirthDate) {
      if (typedAge === null) {
        setError("Enter the exact date you were born.");
        return;
      }
      if (typedAge < MIN_AGE) {
        setError(`RAVEUP is ${MIN_AGE}+ only. You can come back once the door staff will let you in.`);
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      const patch = {
        terms_accepted_at: new Date().toISOString(),
        terms_accepted_version: LEGAL.termsVersion,
        privacy_accepted_version: LEGAL.privacyVersion,
      };
      if (needsBirthDate) patch.birth_date = birthDate;
      await base44.auth.updateMe(patch);
      await refreshUser();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-10 flex flex-col justify-center">
      <div className="text-center mb-8">
        <img src={LOGO_URL} alt="RAVEUP" className="h-20 w-auto mx-auto" />
        <h1 className="font-heading text-2xl font-bold mt-3">Before you jump in</h1>
        <p className="text-sm text-muted-foreground mt-2">
          RAVEUP is a social app for meeting people at events. Two quick things so we can let you in.
        </p>
      </div>

      <div className="bg-card rounded-2xl border border-border p-5 space-y-4">
        {needsBirthDate && (
          <div className="rounded-xl bg-secondary/50 border border-border/50 p-3.5">
            <p className="text-sm font-semibold flex items-center gap-1.5">
              <CalendarHeart className="w-4 h-4 text-primary" aria-hidden="true" />
              The day you crash-landed on Earth
            </p>
            <p className="text-[11px] text-muted-foreground mt-1 mb-2.5">
              RAVEUP is {MIN_AGE}+. Bouncers, promoters and the law all want to know — give us the real date.
            </p>
            <Input
              type="date"
              max={today}
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="h-11"
            />
          </div>
        )}

        <div className="flex items-start gap-2">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <p className="text-sm text-muted-foreground">
            The Terms cover your account, events, tickets, crews and chat, location sharing and safety.
            The Privacy Policy explains what we collect, who sees it and how to get it deleted.
          </p>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Link to="/terms" className="text-sm text-primary font-medium">
            Read the Terms and Conditions
          </Link>
          <Link to="/privacy" className="text-sm text-primary font-medium">
            Read the Privacy Policy
          </Link>
        </div>

        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-fuchsia-500"
          />
          <span className="text-sm">
            I am {MIN_AGE} or older, and I have read and agree to the RAVEUP Terms and Conditions and
            Privacy Policy.
          </span>
        </label>

        {error && <p className="text-xs text-destructive">{error}</p>}

        <Button
          className="w-full gradient-primary text-white border-0"
          disabled={!accepted || saving}
          onClick={accept}
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            "Accept and continue"
          )}
        </Button>
      </div>
    </div>
  );
}