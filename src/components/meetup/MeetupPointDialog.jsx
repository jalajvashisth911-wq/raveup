import { useEffect, useRef, useState } from "react";
import { Camera, ImageIcon, MapPin, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MEETUP_MAX, MEETUP_TITLE_MAX } from "@/lib/meetupPoints";

// Compose one meetup point: a short title, an optional description, and an
// optional reference photo of the surroundings. The position, when there is one,
// is fixed by the pin that was just placed and is never invented here.
const ATTACH_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

export default function MeetupPointDialog({
  open,
  onClose,
  crewName,
  initialTitle = "",
  initialDescription = "",
  position = null,
  existingPhotoUrl = "",
  mode = "create",
  sending,
  onSend,
}) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState("");
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);

  // Each time the sheet opens again it starts from what the caller handed it.
  useEffect(() => {
    if (!open) return;
    setTitle(initialTitle);
    setDescription(initialDescription);
    setFile(null);
    setPreview("");
    setRemovePhoto(false);
    setError("");
  }, [open, initialTitle, initialDescription]);

  useEffect(() => {
    if (!preview) return undefined;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const attach = (picked) => {
    if (!picked) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(picked.type)) {
      setError("Choose a JPG, PNG, WEBP or GIF photo.");
      return;
    }
    if (picked.size > MAX_PHOTO_BYTES) {
      setError("Photos must be 8 MB or smaller.");
      return;
    }
    setError("");
    setFile(picked);
    setRemovePhoto(false);
    setPreview(URL.createObjectURL(picked));
  };

  const shownPhoto = preview || (removePhoto ? "" : existingPhotoUrl);
  const canSend = !sending && (title.trim() || description.trim());

  const submit = () => {
    if (!canSend) return;
    onSend({
      title: title.trim(),
      description: description.trim(),
      file,
      removePhoto,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !sending && onClose()}>
      <DialogContent className="max-w-sm rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            {mode === "edit" ? "Edit meetup point" : "New meetup point"}
          </DialogTitle>
          <DialogDescription>
            {crewName ? `Shared in ${crewName} chat.` : "Shared in your crew chat."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <label htmlFor="meetup-title" className="text-xs font-semibold text-muted-foreground">
              TITLE
            </label>
            <Input
              id="meetup-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Meet me near the left stage"
              maxLength={MEETUP_TITLE_MAX}
              className="mt-1"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="meetup-description" className="text-xs font-semibold text-muted-foreground">
              DESCRIPTION <span className="font-normal">(optional)</span>
            </label>
            <Textarea
              id="meetup-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="I'm by the speaker stack, green jacket."
              maxLength={MEETUP_MAX}
              rows={2}
              className="mt-1"
            />
          </div>

          <div className="text-[11px] text-muted-foreground leading-snug flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              {position?.kind === "map"
                ? "Pin placed on the event map."
                : position?.kind === "geo"
                ? "Pin placed on the venue location map."
                : "No map pin. Your crew gets this description and photo instead."}
            </span>
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1">
              REFERENCE PHOTO <span className="font-normal">(optional)</span>
            </p>

            <input
              ref={cameraRef}
              type="file"
              accept={ATTACH_ACCEPT}
              capture="environment"
              className="hidden"
              onChange={(e) => {
                attach(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <input
              ref={galleryRef}
              type="file"
              accept={ATTACH_ACCEPT}
              className="hidden"
              onChange={(e) => {
                attach(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            {shownPhoto ? (
              <div className="relative rounded-xl overflow-hidden border border-border/60">
                <img src={shownPhoto} alt="Reference photo of the meetup spot" className="w-full max-h-44 object-cover" />
                <div className="absolute inset-x-1.5 bottom-1.5 flex gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => galleryRef.current?.click()} disabled={sending}>
                    Replace
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setFile(null);
                      setPreview("");
                      setRemovePhoto(true);
                    }}
                    disabled={sending}
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Remove
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => cameraRef.current?.click()} disabled={sending}>
                  <Camera className="w-4 h-4 mr-1.5" />
                  Take photo
                </Button>
                <Button variant="secondary" onClick={() => galleryRef.current?.click()} disabled={sending}>
                  <ImageIcon className="w-4 h-4 mr-1.5" />
                  Gallery
                </Button>
              </div>
            )}
            <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">
              A photo of what you can see helps your crew recognise the spot. Only this crew can open it.
            </p>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button className="flex-1 gradient-primary text-white border-0" onClick={submit} disabled={!canSend}>
            {sending ? "Sharing..." : mode === "edit" ? "Save changes" : "Share point"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}