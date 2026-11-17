import { useEffect, useState } from "react";
import { format } from "date-fns";
import { MapPin, Pencil, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/UserAvatar";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import MeetupDirections from "@/components/meetup/MeetupDirections";
import MeetupPointDialog from "@/components/meetup/MeetupPointDialog";
import { readMeetupPoint } from "@/lib/meetupPoints";

// One meetup point, opened from the crew chat or from the event map: the
// reference photo, the description, who shared it, and the guidance to it. The
// photo is a private file, so the link to it is minted here for the member reading
// it and is never stored on the message.
export default function MeetupPointSheet({ open, onClose, msg, crew, user, onShowOnMap, onChanged }) {
  const { toast } = useToast();
  const [photoUrl, setPhotoUrl] = useState("");
  const [navigating, setNavigating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setNavigating(false);
    setEditing(false);
    setConfirmDelete(false);
  }, [msg?.id, open]);

  useEffect(() => {
    let active = true;
    setPhotoUrl("");
    if (!msg?.image_uri) return undefined;
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: msg.image_uri })
      .then(({ signed_url }) => {
        if (active) setPhotoUrl(signed_url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [msg?.id, msg?.image_uri]);

  if (!msg) return null;

  const { title, description, position } = readMeetupPoint(msg);
  const sentAt = msg.created_date ? format(new Date(msg.created_date), "MMM d, h:mm a") : "";
  const author = msg.user_id || msg.created_by_id;
  const isMine = author === user?.id;
  const canManage = isMine || user?.role === "admin";
  const who = isMine ? "You" : msg.user_name || "A crew member";
  const eventTitle = crew?.event_title || "";

  const saveEdit = async ({ title: nextTitle, description: nextDescription, file, removePhoto }) => {
    if (!crew) return;
    setSaving(true);
    try {
      // The server re-checks membership and authorship, then rewrites the point's
      // title, description and photo itself.
      const { data } = await base44.functions.invoke("crewChat", {
        action: "update_meetup",
        crew_id: crew.id,
        message_id: msg.id,
        title: nextTitle,
        text: nextDescription,
        remove_photo: removePhoto ? "true" : "",
        ...(file ? { file } : {}),
      });
      setEditing(false);
      onChanged?.(data.message);
      toast({ title: "Meetup point updated" });
    } catch (e) {
      toast({
        title: "Couldn't update the meetup point",
        description: e?.response?.data?.error || e.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!crew) return;
    setDeleting(true);
    try {
      await base44.functions.invoke("crewChat", {
        action: "delete_meetup",
        crew_id: crew.id,
        message_id: msg.id,
      });
      toast({ title: "Meetup point deleted" });
      onChanged?.(null);
      onClose();
    } catch (e) {
      toast({
        title: "Couldn't delete the meetup point",
        description: e?.response?.data?.error || e.message,
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
        <DialogContent className="max-w-sm rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2 pr-6">
              <MapPin className="w-4 h-4 text-primary shrink-0" />
              <span className="truncate">{title || "Meetup point"}</span>
            </DialogTitle>
            <DialogDescription>Meetup point shared in this crew chat.</DialogDescription>
          </DialogHeader>

          {photoUrl ? (
            <img
              src={photoUrl}
              alt="Reference photo of the meetup spot"
              className="w-full max-h-56 object-cover rounded-xl border border-border/60"
            />
          ) : msg.image_uri ? (
            <div className="w-full h-40 rounded-xl bg-secondary animate-pulse" />
          ) : null}

          {description && <p className="text-sm leading-snug">{description}</p>}

          <div className="flex items-start gap-2">
            <UserAvatar name={msg.user_name} characterId={msg.user_avatar} size="sm" />
            <div className="text-[11px] text-muted-foreground space-y-0.5 min-w-0">
              <p>Shared by {who}</p>
              {eventTitle && <p>{eventTitle}</p>}
              {sentAt && <p>{sentAt}</p>}
              <p>
                {position?.kind === "geo"
                  ? "Pinned on the venue location map."
                  : position?.kind === "map"
                  ? "Marked on the event map."
                  : "No map position: description only."}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Button
              className="w-full gradient-primary text-white border-0"
              onClick={() => setNavigating((prev) => !prev)}
            >
              <MapPin className="w-4 h-4 mr-2" />
              {navigating ? "HIDE GUIDANCE" : "FIND THIS MEETUP"}
            </Button>

            {navigating && <MeetupDirections meetup={msg} />}

            {onShowOnMap && position && (
              <Button variant="secondary" className="w-full" onClick={() => onShowOnMap(msg)}>
                Show it on the map
              </Button>
            )}

            {!isMine && (
              <p className="text-[11px] text-muted-foreground text-center">
                Tell them you're coming with "On my way!" in the crew chat.
              </p>
            )}
          </div>

          {canManage && crew && (
            <div className="pt-2 border-t border-border/50 space-y-2">
              {confirmDelete ? (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Delete this meetup point? It disappears from the crew chat and the map for everyone.
                  </p>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="flex-1" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                      Keep it
                    </Button>
                    <Button variant="destructive" className="flex-1" onClick={remove} disabled={deleting}>
                      {deleting ? "Deleting..." : "Delete"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button variant="secondary" className="flex-1" onClick={() => setEditing(true)}>
                    <Pencil className="w-3.5 h-3.5 mr-1.5" />
                    Edit
                  </Button>
                  <Button variant="secondary" className="flex-1" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                    Delete
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <MeetupPointDialog
        open={editing}
        onClose={() => setEditing(false)}
        crewName={crew?.name}
        mode="edit"
        initialTitle={title}
        initialDescription={description}
        position={position}
        existingPhotoUrl={photoUrl}
        sending={saving}
        onSend={saveEdit}
      />
    </>
  );
}