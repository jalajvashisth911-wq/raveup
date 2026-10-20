import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import AvatarArtwork from "@/components/avatar/AvatarArtwork";
import { AVATAR_CATEGORIES, getCharactersByCategory } from "@/lib/characters";

// The Rockstar Dinosaurs collection names each character under its portrait.
const NAMED_CATEGORY = "rockstars";
import { cn } from "@/lib/utils";

// The avatar collection: one tab per collection, a clean grid of characters with the
// current choice clearly marked. Selecting saves immediately.
export default function AvatarGallery({ selectedId, savingId, onSelect }) {
  const [category, setCategory] = useState(AVATAR_CATEGORIES[0].key);
  const characters = getCharactersByCategory(category);

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {AVATAR_CATEGORIES.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => setCategory(option.key)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors",
              category === option.key
                ? "gradient-primary text-white"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-4 max-h-[46vh] overflow-y-auto pr-1">
        {characters.map((character) => {
          const isSelected = character.id === selectedId;
          const isSaving = character.id === savingId;
          return (
            <button
              key={character.id}
              type="button"
              onClick={() => onSelect(character)}
              disabled={Boolean(savingId)}
              className={cn(
                "flex flex-col items-center p-1.5 rounded-2xl border transition-colors text-center",
                isSelected ? "border-primary bg-primary/10" : "border-transparent hover:bg-secondary/60"
              )}
            >
              <div className="relative w-full">
                <AvatarArtwork character={character} size="tile" rounded="rounded-full" />
                {isSelected && !isSaving && (
                  <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                )}
                {isSaving && (
                  <span className="absolute inset-0 rounded-full bg-background/70 flex items-center justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  </span>
                )}
                {!character.image && (
                  <span className="absolute bottom-1 left-1 right-1 text-[9px] leading-tight px-1 py-0.5 rounded bg-background/80 text-muted-foreground">
                    Artwork pending
                  </span>
                )}
              </div>
              {category === NAMED_CATEGORY && (
                <span className="mt-1.5 text-[10px] leading-tight text-muted-foreground">
                  {character.name}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}