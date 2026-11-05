import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import AvatarGallery from "@/components/avatar/AvatarGallery";

// Picking an avatar saves it onto the account straight away, so it is already
// there on the next page, after a refresh, and after logging back in. Nothing is
// kept in component state or browser storage.
export default function AvatarPickerDialog({ open, onOpenChange }) {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const selectedId = user?.data?.character_avatar || null;

  const save = async (nextId, character) => {
    setError("");
    setSavingId(nextId || "none");
    try {
      await base44.auth.updateMe({ character_avatar: nextId });
      // Everything that already carries their avatar follows the new choice: their
      // live spot on the crew map, their crew listings and their past messages, so
      // the new character appears everywhere at once.
      await base44.entities.CrewLocation.updateMany(
        { $or: [{ user_id: user.id }, { created_by_id: user.id }] },
        { $set: { avatar: nextId } }
      ).catch(() => {});
      await base44.functions
        .invoke("crewMembership", { action: "set_avatar", avatar: nextId || null })
        .catch(() => {});
      await base44.entities.ChatMessage.updateMany(
        { $or: [{ user_id: user.id }, { created_by_id: user.id }] },
        { $set: { user_avatar: nextId } }
      ).catch(() => {});
      await refreshUser();
      toast({
        title: character ? `${character.name} is now your avatar` : "Avatar cleared",
        description: character
          ? "Saved to your profile."
          : "Your profile picture and initials show again.",
      });
    } catch (e) {
      setError("We could not save your avatar. Check your connection and try again.");
      setSavingId(null);
      return;
    }
    setSavingId(null);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (savingId) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading">Choose your avatar</DialogTitle>
          <DialogDescription>
            Your avatar shows on your profile, in your crews' member lists and chats, and on the crew
            map.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <AvatarGallery
          selectedId={selectedId}
          savingId={savingId}
          onSelect={(character) => save(character.id, character)}
        />

        <div className="flex items-center justify-between pt-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={Boolean(savingId) || !selectedId}
            onClick={() => save(null, null)}
            className="text-muted-foreground"
          >
            Use no avatar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={Boolean(savingId)}
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}