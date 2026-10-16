import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { CHARACTERS, getCharacter } from "@/lib/characters";
import { Image } from "@/components/ui/image";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Sparkles } from "lucide-react";

const NONE = "none";

// Pick the character that stands for you on the crew map. Kept to a single
// dropdown so it takes almost no room on the profile, and saved straight onto
// the account so it follows you to every event.
export default function CharacterPicker() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const chosen = user?.data?.character_avatar || NONE;

  const choose = async (value) => {
    const next = value === NONE ? null : value;
    setSaving(true);
    try {
      await base44.auth.updateMe({ character_avatar: next });
      // A spot they are already sharing should switch to the new character too,
      // otherwise their own marker stays a plain dot until they share again.
      await base44.entities.CrewLocation.updateMany(
        { created_by_id: user.id },
        { $set: { avatar: next } }
      ).catch(() => {});
      await refreshUser();
      const picked = getCharacter(next);
      toast({
        title: picked ? `${picked.name} is you 🎮` : "Character cleared",
        description: picked ? "Your crew sees them at your spot on the map." : undefined,
      });
    } catch (e) {
      toast({ title: "Could not save", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary shrink-0" />
        <p className="text-sm font-semibold">Your map character</p>
      </div>
      <p className="text-xs text-muted-foreground mt-1 mb-3">
        This is who stands at your spot on your crew's map.
      </p>

      <Select value={chosen} onValueChange={choose} disabled={saving}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Choose a character" />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value={NONE}>
            <span className="text-muted-foreground">No character — just a dot</span>
          </SelectItem>
          {CHARACTERS.map((character) => (
            <SelectItem key={character.id} value={character.id}>
              <span className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full overflow-hidden border border-border/60 inline-block shrink-0">
                  <Image
                    src={character.image}
                    alt={character.name}
                    className="w-full h-full object-cover"
                  />
                </span>
                <span>{character.name}</span>
                <span className="text-xs text-muted-foreground">{character.group}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {saving && (
        <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1.5">
          <Loader2 className="w-3 h-3 animate-spin" />
          Saving…
        </p>
      )}
    </div>
  );
}