import { useState, useEffect, useRef } from "react";
import { Upload, Trash2, Camera, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import UserAvatar from "@/components/UserAvatar";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { AVATAR_ACCEPT, validateAvatarFile, getOwnProfilePicture } from "@/lib/avatars";

export default function ProfilePhotoSection({ user }) {
  const { toast } = useToast();
  const [pic, setPic] = useState(null);
  const [picLoading, setPicLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const loadPic = () => {
    setPicLoading(true);
    getOwnProfilePicture(user?.id)
      .then(setPic)
      .catch(() => setPic(null))
      .finally(() => setPicLoading(false));
  };

  useEffect(() => {
    if (user) loadPic();
  }, [user?.id]);

  const handleUpload = async (file) => {
    const err = validateAvatarFile(file);
    if (err) {
      toast({ title: err, variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const visible = pic?.visible ?? false;
      if (pic?.id) {
        await base44.entities.ProfilePicture.update(pic.id, { file_uri, visible });
      } else {
        await base44.entities.ProfilePicture.create({
          user_id: user.id,
          user_name: getDisplayName(user),
          file_uri,
          visible,
        });
      }
      toast({ title: "Profile picture updated! 📸" });
      loadPic();
    } catch (e) {
      toast({ title: "Upload failed", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!pic?.id) return;
    setUploading(true);
    try {
      await base44.entities.ProfilePicture.delete(pic.id);
      setPic(null);
      toast({ title: "Profile picture removed" });
    } catch (e) {
      toast({ title: "Could not remove", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleToggleVisible = async (checked) => {
    const next = !!checked;
    setPic((p) => (p ? { ...p, visible: next } : p));
    try {
      if (pic?.id) {
        await base44.entities.ProfilePicture.update(pic.id, { visible: next });
      }
      toast({ title: next ? "Picture is now visible to others" : "Picture hidden from others" });
    } catch (e) {
      setPic((p) => (p ? { ...p, visible: !next } : p));
      toast({ title: "Could not update", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
        Profile Picture
      </p>

      <div className="flex items-center gap-4 mb-4">
        {picLoading ? (
          <div className="w-20 h-20 rounded-full bg-secondary animate-pulse shrink-0" />
        ) : (
          <UserAvatar name={getDisplayName(user)} avatar_url={pic?.url} size="xl" />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{getDisplayName(user)}</p>
          <p className="text-xs text-muted-foreground">
            {pic ? "You can see your picture. " : "No picture yet. "}
            {pic && !pic.visible && "It's hidden from others."}
            {pic && pic.visible && "Others can see it."}
          </p>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={AVATAR_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUpload(file);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept={AVATAR_ACCEPT}
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUpload(file);
          e.target.value = "";
        }}
      />

      <div className="flex flex-wrap gap-2 mb-4">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="w-4 h-4 mr-1.5" />
          {pic ? "Replace" : "Upload"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={uploading}
          onClick={() => cameraInputRef.current?.click()}
        >
          <Camera className="w-4 h-4 mr-1.5" />
          Take Photo
        </Button>
        {pic && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={uploading}
            onClick={handleRemove}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="w-4 h-4 mr-1.5" />
            Remove
          </Button>
        )}
        {uploading && <Loader2 className="w-4 h-4 animate-spin self-center" />}
      </div>

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/50">
        <div className="flex-1">
          <p className="text-sm font-medium flex items-center gap-1.5">
            {pic?.visible ? <Eye className="w-4 h-4 text-accent" /> : <EyeOff className="w-4 h-4 text-muted-foreground" />}
            Show my picture to other users
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            When off, others see your default avatar. You always see your own picture.
          </p>
        </div>
        <Switch
          checked={!!pic?.visible}
          disabled={!pic || uploading}
          onCheckedChange={handleToggleVisible}
        />
      </div>
    </div>
  );
}