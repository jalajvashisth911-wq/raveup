import { useState, useEffect, useRef } from "react";
import { LogOut, Shield, ShieldCheck, BadgeCheck, MessageSquareWarning, Trash2, Eye, EyeOff, FileText, BellRing } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import ProfileAvatarSwipe from "@/components/profile/ProfileAvatarSwipe";
import CharacterPicker from "@/components/CharacterPicker";
import FriendsPanel from "@/components/FriendsPanel";
import InviteRaversCard from "@/components/profile/InviteRaversCard";
import AvatarPickerDialog from "@/components/avatar/AvatarPickerDialog";
import ProfileHeaderMenu from "@/components/profile/ProfileHeaderMenu";
import NotificationSettings from "@/components/profile/NotificationSettings";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { AVATAR_ACCEPT, validateAvatarFile, getOwnProfilePicture } from "@/lib/avatars";
import { cn } from "@/lib/utils";
import { LEGAL } from "@/lib/legal";
import { format } from "date-fns";

export default function Profile() {
  const { user, logout, refreshUser, suspension, refreshSuspension } = useAuth();
  const { toast } = useToast();
  const [crewCount, setCrewCount] = useState(0);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appealMessage, setAppealMessage] = useState("");
  const [sendingAppeal, setSendingAppeal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pic, setPic] = useState(null);
  const [picLoading, setPicLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [visiblePref, setVisiblePref] = useState(false);
  const fileInputRef = useRef(null);

  const submitAppeal = async () => {
    if (!suspension || !appealMessage.trim()) return;
    setSendingAppeal(true);
    try {
      await base44.entities.Appeal.create({
        user_id: user.id,
        user_name: getDisplayName(user),
        action_id: suspension.id,
        message: appealMessage.trim(),
        status: "open",
      });
      toast({ title: "Appeal submitted", description: "RAVEUP admins will review your request." });
      setAppealMessage("");
      setAppealOpen(false);
    } catch (e) {
      toast({ title: "Could not submit", description: e.message, variant: "destructive" });
    } finally {
      setSendingAppeal(false);
    }
  };

  const deleteAccount = async () => {
    if (!user) return;
    setDeletingAccount(true);
    try {
      // Deletion runs on the server: it purges everything the account owns, then
      // removes the login record itself, and reports back anything deliberately
      // kept (safety records, for a limited time).
      const { data } = await base44.functions.invoke("deleteAccount", { confirm: "delete" });
      if (data?.auth_record_deleted) {
        toast({
          title: "Account deleted",
          description: "Your data and your login have been removed.",
        });
      } else {
        toast({
          title: "Your data was deleted",
          description: `Your login could not be removed automatically - email ${LEGAL.contactEmail} and we will finish it.`,
          variant: "destructive",
        });
      }
      // Let the toast be read, then drop the session and land on the public welcome page.
      setTimeout(async () => {
        await base44.auth.logout().catch(() => {});
        window.location.href = "/welcome";
      }, 1800);
    } catch (e) {
      toast({ title: "Could not delete your account", description: e.message, variant: "destructive" });
    } finally {
      setDeletingAccount(false);
    }
  };

  const loadPic = () => {
    setPicLoading(true);
    getOwnProfilePicture(user?.id)
      .then((p) => {
        setPic(p);
        setVisiblePref(!!p?.visible);
      })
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
      const visible = pic?.id ? pic.visible : visiblePref;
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
    const prev = pic?.id ? pic.visible : visiblePref;
    setPic((p) => (p ? { ...p, visible: next } : p));
    setVisiblePref(next);
    try {
      if (pic?.id) {
        await base44.entities.ProfilePicture.update(pic.id, { visible: next });
      }
      toast({ title: next ? "Picture is now visible to others" : "Picture hidden from others" });
    } catch (e) {
      setPic((p) => (p ? { ...p, visible: prev } : p));
      setVisiblePref(prev);
      toast({ title: "Could not update", description: e.message, variant: "destructive" });
    }
  };

  useEffect(() => {
    if (user) {
      base44.entities.CrewMembership
        .filter({ created_by_id: user.id, status: "accepted" }, { limit: 100 })
        .then((res) => setCrewCount(res.items.length))
        .catch(() => {});
    }
  }, [user]);

  const displayName = getDisplayName(user);
  const moderationStatus = user?.data?.moderation_status;

  return (
    <div className="px-3 pt-12 pb-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-heading text-2xl font-bold">Profile</h1>
        <ProfileHeaderMenu />
      </div>

      {/* Avatar + Name */}
      <div className="flex flex-col items-center mb-6">
        <div className="mb-3">
          <ProfileAvatarSwipe
            name={displayName}
            photoUrl={pic?.url}
            characterId={user?.data?.character_avatar}
            uploading={uploading}
            onPickPhoto={() => fileInputRef.current?.click()}
            onPickAvatar={() => setAvatarOpen(true)}
          />
        </div>
        <h2 className="font-heading text-xl font-bold">{displayName}</h2>
        <p className="text-sm text-muted-foreground">{user?.email}</p>

        <div className="w-full mt-4 flex items-center justify-between gap-3 p-3 rounded-2xl bg-card border border-border/50">
          <div className="flex-1 text-left">
            <p className="text-sm font-medium flex items-center gap-1.5">
              {pic?.visible ? <Eye className="w-4 h-4 text-accent" /> : <EyeOff className="w-4 h-4 text-muted-foreground" />}
              Show my picture to other users
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              When off, others see your chosen avatar or your initials. You always see your own picture.
            </p>
          </div>
          <Switch checked={pic ? !!pic.visible : visiblePref} disabled={uploading} onCheckedChange={handleToggleVisible} />
        </div>

        {pic && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={uploading}
            className="text-xs text-destructive hover:underline mt-2"
          >
            Remove picture
          </button>
        )}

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
      </div>

      {/* Map character */}
      <CharacterPicker onOpen={() => setAvatarOpen(true)} />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="p-4 rounded-2xl bg-card border border-border/50 text-center">
          <p className="font-heading text-2xl font-bold text-primary">{crewCount}</p>
          <p className="text-xs text-muted-foreground mt-1">Crews Joined</p>
        </div>
        <div className="p-4 rounded-2xl bg-card border border-border/50 text-center">
          <p className="font-heading text-2xl font-bold text-accent">
            {user?.data?.favorite_genres?.length || 0}
          </p>
          <p className="text-xs text-muted-foreground mt-1">Favorite Genres</p>
        </div>
      </div>

      <InviteRaversCard />

      <FriendsPanel user={user} />

      {suspension && (
        <div className="mb-6 p-4 rounded-2xl bg-destructive/10 border border-destructive/30">
          <p className="text-sm font-semibold">Account suspended</p>
          {suspension.reason && <p className="text-xs text-muted-foreground mt-1">Reason: {suspension.reason}</p>}
          {suspension.expires_at && (
            <p className="text-xs text-muted-foreground mt-1">
              Expires {format(new Date(suspension.expires_at), "MMM d, yyyy")}. You can still browse events and
              edit your profile, but you can't create or join crews until then.
            </p>
          )}
          <Button
            onClick={() => setAppealOpen(true)}
            variant="secondary"
            size="sm"
            className="mt-3"
          >
            <MessageSquareWarning className="w-4 h-4 mr-1.5" />
            Request review
          </Button>
        </div>
      )}

      {/* Verification */}
      <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Verification</p>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm flex items-center gap-2">
              <BadgeCheck className={cn("w-4 h-4", user?.is_verified ? "text-accent" : "text-muted-foreground")} />
              Email
            </span>
            {user?.is_verified ? (
              <span className="text-xs text-accent font-medium flex items-center gap-1">
                Verified <VerifiedBadge label="Email verified" />
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">Not verified</span>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-muted-foreground" />
              Phone
            </span>
            <span className="text-xs text-muted-foreground">SMS verification not available yet</span>
          </div>
          <p className="text-[11px] text-muted-foreground pt-1">
            A verified badge only appears after successful verification. SMS verification needs a provider we
            haven't connected yet.
          </p>
        </div>
      </div>

      <div className="space-y-2 mt-4">
        <button
          type="button"
          onClick={() => setNotifOpen(true)}
          className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors text-left"
        >
          <BellRing className="w-5 h-5 text-primary shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium">Notifications</p>
            <p className="text-xs text-muted-foreground">Push, sounds and what reaches you</p>
          </div>
        </button>
        <Link
          to="/safety"
          className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors"
        >
          <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium">Safety Center</p>
            <p className="text-xs text-muted-foreground">
              Guidelines, your reports, blocked users
            </p>
          </div>
        </Link>
        <Link
          to="/terms"
          className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors"
        >
          <FileText className="w-5 h-5 text-primary shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium">Terms and Conditions</p>
            <p className="text-xs text-muted-foreground">The rules for using RAVEUP</p>
          </div>
        </Link>
        <Link
          to="/privacy"
          className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors"
        >
          <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium">Privacy Policy</p>
            <p className="text-xs text-muted-foreground">What we collect, who sees it, how to delete it</p>
          </div>
        </Link>
        <a
          href={`mailto:${LEGAL.contactEmail}`}
          className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors"
        >
          <MessageSquareWarning className="w-5 h-5 text-primary shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium">Support and privacy contact</p>
            <p className="text-xs text-muted-foreground">{LEGAL.contactEmail}</p>
          </div>
        </a>
        {user?.role === "admin" && (
          <>
            <Link
              to="/admin/moderation"
              className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors"
            >
              <Shield className="w-5 h-5 text-accent shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium">Moderation</p>
                <p className="text-xs text-muted-foreground">Review reports and take action</p>
              </div>
            </Link>
          </>
        )}
      </div>

      <Button
        onClick={() => logout()}
        variant="ghost"
        className="w-full text-destructive hover:text-destructive mt-4"
      >
        <LogOut className="w-4 h-4 mr-2" />
        Log Out
      </Button>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            disabled={deletingAccount}
            className="w-full text-destructive hover:text-destructive mt-2"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            {deletingAccount ? "Deleting account..." : "Delete Account"}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes your crews, memberships, chats and images, profile photo, map pins, shared
              location, RSVPs and activity records, and deletes your login. Reports and moderation
              records involving you are kept for {LEGAL.safetyRetentionMonths} months, then purged.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAccount}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                deleteAccount();
              }}
              disabled={deletingAccount}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingAccount ? "Deleting..." : "Delete forever"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AvatarPickerDialog open={avatarOpen} onOpenChange={setAvatarOpen} />

      <NotificationSettings open={notifOpen} onOpenChange={setNotifOpen} />

      <Dialog open={appealOpen} onOpenChange={setAppealOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">Request review</DialogTitle>
            <DialogDescription>
              Tell the RAVEUP team why you think this suspension is a mistake. They'll review your appeal and get
              back to you.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={appealMessage}
            onChange={(e) => setAppealMessage(e.target.value)}
            placeholder="Your message to the moderation team"
            rows={4}
            maxLength={1000}
          />
          <Button
            onClick={submitAppeal}
            disabled={!appealMessage.trim() || sendingAppeal}
            className="w-full gradient-primary text-white border-0"
          >
            {sendingAppeal ? "Submitting..." : "Submit appeal"}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}