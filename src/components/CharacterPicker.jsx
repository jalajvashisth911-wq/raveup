import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import AvatarArtwork from "@/components/avatar/AvatarArtwork";
import { useAuth } from "@/lib/AuthContext";
import { getCharacter } from "@/lib/characters";

// The avatar card on the profile. It only ever shows what is saved on the account;
// the gallery it opens does the saving.
export default function CharacterPicker({ onOpen }) {
  const { user } = useAuth();
  const character = getCharacter(user?.data?.character_avatar);

  return (
    <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary shrink-0" />
        <p className="text-sm font-semibold">Your avatar</p>
      </div>

      <div className="flex items-center gap-3 mt-3">
        {character ? (
          <AvatarArtwork character={character} size="lg" />
        ) : (
          <div className="w-14 h-14 rounded-full bg-secondary border border-border/40 flex items-center justify-center text-[10px] text-muted-foreground text-center leading-tight shrink-0">
            No
            <br />
            avatar
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{character ? character.name : "None chosen yet"}</p>
          <p className="text-xs text-muted-foreground">
            {character
              ? "Shown on your profile, in crew chats and on the crew map."
              : "Pick a character to stand out in your crews."}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={onOpen} className="shrink-0">
          {character ? "Change" : "Choose"}
        </Button>
      </div>
    </div>
  );
}