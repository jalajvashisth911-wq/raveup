import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import AvatarArtwork from "@/components/avatar/AvatarArtwork";
import { getCharacter } from "@/lib/characters";
import { getInitials, getAvatarGradient } from "@/lib/userUtils";

// The profile picture holds the two things a member has: their own photo and the
// avatar they picked. Swipe sideways across it (or tap a dot) to see the other one,
// and tap the side you are looking at to change it.
export default function ProfileAvatarSwipe({
  name,
  photoUrl,
  characterId,
  uploading,
  onPickPhoto,
  onPickAvatar,
}) {
  const [index, setIndex] = useState(0);
  const startX = useRef(null);
  const dragged = useRef(false);
  const character = getCharacter(characterId);

  // Choosing an avatar (or arriving with one saved) shows it straight away, so the
  // pick is visible without having to swipe for it.
  useEffect(() => {
    if (characterId) setIndex(1);
  }, [characterId]);

  const handlePointerDown = (e) => {
    startX.current = e.clientX;
    dragged.current = false;
  };

  const handlePointerMove = (e) => {
    if (startX.current === null) return;
    if (Math.abs(e.clientX - startX.current) > 24) dragged.current = true;
  };

  const handlePointerUp = (e) => {
    if (startX.current === null) return;
    const delta = e.clientX - startX.current;
    startX.current = null;
    if (Math.abs(delta) > 40) setIndex(delta < 0 ? 1 : 0);
  };

  const handleTap = () => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    if (index === 0) onPickPhoto?.();
    else onPickAvatar?.();
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        role="button"
        tabIndex={0}
        aria-label={
          index === 0
            ? "Your photo, swipe for your avatar"
            : "Your avatar, swipe for your photo"
        }
        onClick={handleTap}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleTap();
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          startX.current = null;
        }}
        style={{ touchAction: "pan-y" }}
        className="w-24 h-24 rounded-full overflow-hidden border-2 border-border/60 bg-secondary cursor-pointer"
      >
        <div
          className={cn(
            "flex h-full w-[200%] transition-transform duration-300 ease-out",
            index === 0 ? "translate-x-0" : "-translate-x-1/2"
          )}
        >
          {/* Their own photo */}
          <div className="w-1/2 h-full flex items-center justify-center">
            {uploading ? (
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            ) : photoUrl ? (
              <img src={photoUrl} alt={name} className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-1 text-muted-foreground">
                <Camera className="w-5 h-5" />
                <span className="text-[9px] font-medium">Add photo</span>
              </div>
            )}
          </div>

          {/* The avatar they chose */}
          <div className="w-1/2 h-full flex items-center justify-center">
            {character ? (
              <AvatarArtwork
                character={character}
                size="xl"
                className="w-full h-full border-0 rounded-none"
              />
            ) : (
              <div
                className={cn(
                  "w-full h-full flex flex-col items-center justify-center gap-1 bg-gradient-to-br text-white/90",
                  getAvatarGradient(name)
                )}
              >
                <Sparkles className="w-4 h-4" />
                <span className="text-[9px] font-medium">{getInitials(name) || "Avatar"}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {[0, 1].map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={i === 0 ? "Show my photo" : "Show my avatar"}
            className={cn(
              "h-1.5 rounded-full transition-all",
              index === i ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/40"
            )}
          />
        ))}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Swipe to switch between your photo and avatar
      </p>
    </div>
  );
}