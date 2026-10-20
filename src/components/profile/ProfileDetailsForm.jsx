import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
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

const same = (a, b) =>
  a.display_name === b.display_name &&
  a.bio === b.bio &&
  a.city === b.city &&
  a.province === b.province &&
  a.favorite_genres.join("|") === b.favorite_genres.join("|");

// The profile details are always editable in place: every field is a live form, and
// Save writes what you have typed to your account.
export default function ProfileDetailsForm() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState(() => formFromUser(user));
  const [saving, setSaving] = useState(false);

  const dirty = !same(form, formFromUser(user));

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.auth.updateMe({
        display_name: form.display_name.trim(),
        bio: form.bio.trim(),
        country: COUNTRY,
        province: form.province,
        city: form.city,
        favorite_genres: form.favorite_genres,
      });
      await refreshUser();
      toast({ title: "Profile updated! ✨" });
    } catch (e) {
      toast({ title: "Failed to save", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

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

      <Button
        onClick={handleSave}
        disabled={saving || !dirty}
        className="w-full gradient-primary text-white border-0"
      >
        <Check className="w-4 h-4 mr-1.5" />
        {saving ? "Saving..." : dirty ? "Save changes" : "Saved"}
      </Button>
    </div>
  );
}