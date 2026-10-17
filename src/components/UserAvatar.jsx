import { cn } from "@/lib/utils";
import { getInitials, getAvatarGradient } from "@/lib/userUtils";
import AvatarArtwork from "@/components/avatar/AvatarArtwork";
import { getCharacter } from "@/lib/characters";

const SIZES = {
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-14 h-14 text-lg",
  xl: "w-20 h-20 text-2xl",
};

// A user's picture, in the order the app treats it: the avatar they chose from the
// collection, then their own uploaded photo, then their initials.
export default function UserAvatar({ name, avatar_url, characterId, size = "md", className }) {
  const character = getCharacter(characterId);

  if (character) {
    return <AvatarArtwork character={character} size={size} className={className} />;
  }

  if (avatar_url) {
    return (
      <img
        src={avatar_url}
        alt={name}
        className={cn("rounded-full object-cover", SIZES[size], className)}
      />
    );
  }

  const initials = getInitials(name);
  const gradient = getAvatarGradient(name);

  return (
    <div
      className={cn(
        "rounded-full bg-gradient-to-br flex items-center justify-center font-semibold text-white shrink-0",
        gradient,
        SIZES[size],
        className
      )}
    >
      {initials}
    </div>
  );
}