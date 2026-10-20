import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";
import {
  COUNTRY,
  PROVINCES,
  ALL_CITIES,
  getCities,
  getProvinceForCity,
} from "@/lib/canada";

const GENRES = ["Techno", "House", "Trance", "Drum & Bass", "Dubstep", "Hardstyle", "EDM", "Underground", "Mixed"];

function formFromUser(user) {
  const savedCity = ALL_CITIES.includes(user?.data?.city) ? user.data.city : "";
  return {
    display_name: user?.data?.display_name || "",
    bio: user?.data?.bio || "",
    city: savedCity,
    province: user?.data?.province || getProvinceForCity(savedCity),
    favorite_genres: user?.data?.favorite_genres || [],
  };
}

// Compared after trimming, because the saved account holds the trimmed values.
const normalize = (f) => ({
  display_name: (f.display_name || "").trim(),
  bio: (f.bio || "").trim(),
  city: f.city || "",
  province: f.province || "",
  favorite_genres: f.favorite_genres || [],
});

const same = (a, b) => {
  const x = normalize(a);
  const y = normalize(b);
  return (
    x.display_name === y.display_name &&
    x.bio === y.bio &&
    x.city === y.city &&
    x.province === y.province &&
    x.favorite_genres.join("|") === y.favorite_genres.join("|")
  );
};

const payloadFrom = (f) => ({
  display_name: (f.display_name || "").trim(),
  bio: (f.bio || "").trim(),
  country: COUNTRY,
  province: f.province,
  city: f.city,
  favorite_genres: f.favorite_genres || [],
});

// The profile details save themselves: a moment after you stop typing, what you
// changed is written to your account, and anything still pending is written when
// you close the form. So the profile you open the app with is always the one you left.
export default function ProfileDetailsForm() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState(() => formFromUser(user));
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");

  // Latest values, readable from the close handler without re-subscribing.
  const formRef = useRef(form);
  formRef.current = form;
  const userRef = useRef(user);
  userRef.current = user;

  const save = useCallback(
    async (values) => {
      setStatus("saving");
      setErrorMessage("");
      try {
        await base44.auth.updateMe(payloadFrom(values));
        await refreshUser();
        setStatus("saved");
      } catch (e) {
        setStatus("error");
        setErrorMessage(e.message || "Could not save your profile.");
      }
    },
    [refreshUser]
  );

  useEffect(() => {
    if (same(form, formFromUser(user))) {
      setStatus((prev) => (prev === "saved" || prev === "error" ? prev : "idle"));
      return;
    }
    setStatus("saving");
    const timer = setTimeout(() => save(form), 600);
    return () => clearTimeout(timer);
  }, [form, user, save]);

  // Closing the form counts as done: write whatever is still unsaved.
  useEffect(
    () => () => {
      if (!same(formRef.current, formFromUser(userRef.current))) {
        base44.auth.updateMe(payloadFrom(formRef.current)).catch(() => {});
      }
    },
    []
  );

  const toggleGenre = (g) => {
    setForm((prev) => ({
      ...prev,
      favorite_genres: prev.favorite_genres.includes(g)
        ? prev.favorite_genres.filter((x) => x !== g)
        : [...prev.favorite_genres, g],
    }));
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Display Name</Label>
        <Input
          value={form.display_name}
          onChange={(e) => setForm((p) => ({ ...p, display_name: e.target.value }))}
          placeholder="Your name"
          maxLength={30}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Bio</Label>
        <Textarea
          value={form.bio}
          onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
          placeholder="Tell other ravers about yourself..."
          maxLength={200}
          rows={3}
        />
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label>Country</Label>
          <div className="flex items-center gap-2 h-9 px-3 rounded-md border border-border/50 bg-secondary text-sm">
            <span>🇨🇦</span>
            {COUNTRY}
          </div>
          <p className="text-xs text-muted-foreground">RAVEUP is available in {COUNTRY} only for now.</p>
        </div>

        <div className="space-y-1.5">
          <Label>Province</Label>
          <select
            value={form.province}
            onChange={(e) => setForm((p) => ({ ...p, province: e.target.value, city: "" }))}
            className="w-full h-9 px-3 rounded-md border border-input bg-card text-sm appearance-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Select a province</option>
            {PROVINCES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label>City</Label>
          <select
            value={form.city}
            onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            className="w-full h-9 px-3 rounded-md border border-input bg-card text-sm appearance-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Select a city</option>
            {getCities(form.province).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Favorite Genres</Label>
        <div className="flex flex-wrap gap-2">
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => toggleGenre(g)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                form.favorite_genres.includes(g)
                  ? "gradient-primary text-white"
                  : "bg-secondary text-muted-foreground"
              )}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 min-h-5 text-xs">
        {status === "saving" && (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            <span className="text-muted-foreground">Saving...</span>
          </>
        )}
        {status === "saved" && (
          <>
            <Check className="w-3.5 h-3.5 text-primary" />
            <span className="text-muted-foreground">Saved to your account</span>
          </>
        )}
        {status === "error" && <span className="text-destructive">{errorMessage}</span>}
        {status === "idle" && (
          <span className="text-muted-foreground">Changes save automatically</span>
        )}
      </div>
    </div>
  );
}