import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { CHARACTERS, CHARACTER_GROUPS, getCharacter } from "@/lib/characters";
import { Image } from "@/components/ui/image";
import { Check, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

// Pick the character that stands for you on your crew's map. Saved straight onto
// the account, so it follows you to every event.
export default function CharacterPicker() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(null);
  const chosen = user?.data?.character_avatar || null;
  const chosenCharacter = getCharacter(chosen);

  const choose = async (id) => {
    if (saving) return;
    const next = id === chosen ? null : id;
    setSaving(id);
    try {
      await base44.auth.updateMe({ character_avatar: next });
      await refreshUser();
      const picked = getCharacter(next);
      toast({
        title: picked ? `${picked.name} is you 🎮` : "Character cleared",
        description: picked ? "Your crew sees it standing at your spot on the map." : undefined,
      });
    } catch (e) {
      toast({ title: "Could not save", description: e.message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary shrink-0" />
        <p className="text-sm font-semibold">Your map character</p>
      </div>
      <p className="text-xs text-muted-foreground mt-1">
        Pick who you are on the crew map. Your crew sees this character at your spot instead of a plain dot.
      </p>

      {chosenCharacter && (
        <div className="flex items-center gap-3 mt-3 p-3 rounded-xl bg-secondary border border-primary/40">
          <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-primary shrink-0">
            <Image
              src={chosenCharacter.image}
              alt={chosenCharacter.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">{chosenCharacter.name}</p>
            <p className="text-xs text-muted-foreground">You on the map</p>
          </div>
          <Check className="w-4 h-4 text-primary shrink-0" />
        </div>
      )}

      <div className="mt-4 space-y-4">
        {CHARACTER_GROUPS.map((group) => (
          <div key={group}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">
              {group}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {CHARACTERS.filter((c) => c.group === group).map((character) => {
                const selected = character.id === chosen;
                return (
                  <button
                    key={character.id}
                    type="button"
                    onClick={() => choose(character.id)}
                    disabled={!!saving}
                    className={cn(
                      "relative flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all",
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border/50 bg-secondary hover:border-primary/40"
                    )}
                  >
                    <div
                      className={cn(
                        "w-14 h-14 rounded-full overflow-hidden border-2",
                        selected ? "border-primary" : "border-border/60"
                      )}
                    >
                      <Image
                        src={character.image}
                        alt={character.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="text-[11px] text-center leading-tight">{character.name}</span>
                    {saving === character.id && (
                      <span className="absolute inset-0 rounded-2xl bg-background/70 flex items-center justify-center">
                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}