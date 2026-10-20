import { cn } from "@/lib/utils";
import { getInitials } from "@/lib/userUtils";
import { Image } from "@/components/ui/image";
import { categoryTint } from "@/lib/characters";

const SIZES = {
  sm: "w-8 h-8 text-[10px]",
  md: "w-10 h-10 text-xs",
  lg: "w-14 h-14 text-base",
  xl: "w-20 h-20 text-xl",
  tile: "w-full aspect-square text-2xl",
};

// One avatar's artwork. A character that ships without authorised artwork still
// works: it shows a monogram tile in its collection's colour rather than an
// imitation image, so nothing in the app ever breaks on missing art.
export default function AvatarArtwork({ character, size = "md", rounded = "rounded-full", className }) {
  if (!character) return null;

  return (
    <div
      className={cn(
        "relative overflow-hidden shrink-0 bg-secondary border border-border/40",
        SIZES[size],
        rounded,
        className
      )}
    >
      {character.image ? (
        <Image
          src={character.image}
          alt={character.name}
          className="absolute inset-0 w-full h-full object-cover object-center scale-[0.88]"
        />
      ) : (
        <div
          className={cn(
            "w-full h-full flex items-center justify-center bg-gradient-to-br font-heading font-bold text-white/85",
            categoryTint(character)
          )}
        >
          {getInitials(character.name)}
        </div>
      )}
    </div>
  );
}