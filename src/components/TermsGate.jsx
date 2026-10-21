import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { LOGO_URL } from "@/lib/brand";

// The app opens for a signed-in person only once their account has accepted the
// Terms and Conditions — whether they signed up with an email or continued with
// Google. Acceptance is stored on the account, so it is asked once per person.
export default function TermsGate({ children }) {
  const { user, refreshUser } = useAuth();
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  if (!user?.id || user?.data?.terms_accepted_at) return children;

  const accept = async () => {
    setSaving(true);
    setError(null);
    try {
      await base44.auth.updateMe({ terms_accepted_at: new Date().toISOString() });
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
          RAVEUP is a social app for meeting people at events. Please read and accept the Terms and
          Conditions to continue.
        </p>
      </div>

      <div className="bg-card rounded-2xl border border-border p-5 space-y-4">
        <div className="flex items-start gap-2">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <p className="text-sm text-muted-foreground">
            The Terms cover your account, event information, tickets, crews and chat, location sharing
            and safety.
          </p>
        </div>

        <Link to="/terms" className="block text-sm text-primary font-medium">
          Read the full Terms and Conditions
        </Link>

        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-fuchsia-500"
          />
          <span className="text-sm">
            I have read and agree to the RAVEUP Terms and Conditions.
          </span>
        </label>

        {error && <p className="text-xs text-destructive">{error}</p>}

        <Button
          className="w-full gradient-primary text-white border-0"
          disabled={!accepted || saving}
          onClick={accept}
        >
          {saving ? "Saving..." : "Accept and continue"}
        </Button>
      </div>
    </div>
  );
}