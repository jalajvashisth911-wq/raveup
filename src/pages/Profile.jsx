import { useState, useEffect, useRef } from "react";
import { Pencil, LogOut, Check, X, Music, Shield, ShieldCheck, BadgeCheck, MessageSquareWarning, Trash2, Loader2, Eye, EyeOff, CalendarDays, MapPinned } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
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
import UserAvatar from "@/components/UserAvatar";
import CharacterPicker from "@/components/CharacterPicker";
import AvatarPickerDialog from "@/components/avatar/AvatarPickerDialog";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { AVATAR_ACCEPT, validateAvatarFile, getOwnProfilePicture } from "@/lib/avatars";
import {
  COUNTRY,
  PROVINCES,
  ALL_CITIES,
  getCities,
  getProvinceForCity,
  getProvinceLabel,
} from "@/lib/canada";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const GENRES = ["Techno", "House", "Trance", "Drum & Bass", "Dubstep", "Hardstyle", "EDM", "Underground", "Mixed"];

export default function Profile() {
  const { user, logout, refreshUser, suspension, refreshSuspension } = useAuth();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [crewCount, setCrewCount] = useState(0);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appealMessage, setAppealMessage] = useState("");
  const [sendingAppeal, setSendingAppeal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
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
      const uid = user.id;
      // Remove memberships in crews this user leads, then their own memberships.
      await base44.entities.CrewMembership.deleteMany({ crew_leader_id: uid }).catch(() => {});
      await base44.entities.CrewMembership.deleteMany({ created_by_id: uid }).catch(() => {});
      // Delete crews this user leads.
      await base44.entities.Crew.deleteMany({ created_by_id: uid }).catch(() => {});
      // Personal data across the app.
      await base44.entities.ProfilePicture.deleteMany({ user_id: uid }).catch(() => {});
      await base44.entities.Block.deleteMany({ created_by_id: uid }).catch(() => {});
      await base44.entities.Report.deleteMany({ created_by_id: uid }).catch(() => {});
      await base44.entities.EventRsvp.deleteMany({ created_by_id: uid }).catch(() => {});
      await base44.entities.CrewLocation.deleteMany({ created_by_id: uid }).catch(() => {});
      await base44.entities.ChatMessage.deleteMany({ created_by_id: uid }).catch(() => {});
      toast({ title: "Account data deleted", description: "Your RAVEUP data has been removed." });
      logout();
    } catch (e) {
      toast({ title: "Could not delete account data", description: e.message, variant: "destructive" });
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
  const [form, setForm] = useState({
    display_name: "",
    bio: "",
    city: "",
    province: "",
    favorite_genres: [],
  });

  useEffect(() => {
    if (user) {
      const savedCity = ALL_CITIES.includes(user.data?.city) ? user.data.city : "";
      setForm({
        display_name: user.data?.display_name || "",
        bio: user.data?.bio || "",
        city: savedCity,
        province: user.data?.province || getProvinceForCity(savedCity),
        favorite_genres: user.data?.favorite_genres || [],
      });
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      base44.entities.CrewMembership
        .filter({ created_by_id: user.id, status: "accepted" }, { limit: 100 })
        .then((res) => setCrewCount(res.items.length))
        .catch(() => {});
    }
  }, [user]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.auth.updateMe({
        display_name: form.display_name.trim(),
        bio: form.bio.trim(),
        country: COUNTRY,
        province: form.province,
        city: form.city,
        favorite_genres: form.favorite_genres,
      });
      await refreshUser();
      toast({ title: "Profile updated! ✨" });
      setEditing(false);
    } catch (e) {
      toast({ title: "Failed to save", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    if (!user) return;
    const savedCity = ALL_CITIES.includes(user.data?.city) ? user.data.city : "";
    setForm({
      display_name: user.data?.display_name || "",
      bio: user.data?.bio || "",
      city: savedCity,
      province: user.data?.province || getProvinceForCity(savedCity),
      favorite_genres: user.data?.favorite_genres || [],
    });
  };

  const toggleGenre = (g) => {
    setForm((prev) => ({
      ...prev,
      favorite_genres: prev.favorite_genres.includes(g)
        ? prev.favorite_genres.filter((x) => x !== g)
        : [...prev.favorite_genres, g],
    }));
  };

  const displayName = getDisplayName(user);
  const moderationStatus = user?.data?.moderation_status;

  return (
    <div className="px-5 pt-12 pb-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-heading text-2xl font-bold">Profile</h1>
        {!editing && (
          <Button onClick={() => setEditing(true)} variant="secondary" size="sm">
            <Pencil className="w-4 h-4 mr-1.5" />
            Edit
          </Button>
        )}
      </div>

      {/* Avatar + Name */}
      <div className="flex flex-col items-center mb-6">
        <button
          type="button"
          onClick={() => setAvatarOpen(true)}
          disabled={uploading}
          aria-label="Change avatar"
          className="relative mb-3 rounded-full group"
        >
          {uploading ? (
            <div className="w-20 h-20 rounded-full bg-secondary flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            <UserAvatar
              name={displayName}
              avatar_url={pic?.url}
              characterId={user?.data?.character_avatar}
              size="xl"
            />
          )}
          <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center border-2 border-background">
            <Pencil className="w-4 h-4" />
          </span>
        </button>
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

        <div className="flex items-center gap-4 mt-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="text-xs text-primary hover:underline"
          >
            {pic ? "Replace photo" : "Upload a photo"}
          </button>
          {pic && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={uploading}
              className="text-xs text-destructive hover:underline"
            >
              Remove picture
            </button>
          )}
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
            {form.favorite_genres.length || 0}
          </p>
          <p className="text-xs text-muted-foreground mt-1">Favorite Genres</p>
        </div>
      </div>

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

      {editing ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Display Name</Label>
            <Input
              value={form.display_name}
              onChange={(e) => setForm((p) => ({ ...p, display_name: e.target.value }))}
              placeholder="Your name"
              maxLength={30}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Bio</Label>
            <Textarea
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Tell other ravers about yourself..."
              maxLength={200}
              rows={3}
            />
          </div>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Country</Label>
              <div className="flex items-center gap-2 h-9 px-3 rounded-md border border-border/50 bg-secondary text-sm">
                <span>🇨🇦</span>
                {COUNTRY}
              </div>
              <p className="text-xs text-muted-foreground">
                RAVEUP is available in {COUNTRY} only for now.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Province</Label>
              <select
                value={form.province}
                onChange={(e) =>
                  setForm((p) => ({ ...p, province: e.target.value, city: "" }))
                }
                className="w-full h-9 px-3 rounded-md border border-input bg-card text-sm appearance-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Select a province</option>
                {PROVINCES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <select
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                className="w-full h-9 px-3 rounded-md border border-input bg-card text-sm appearance-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Select a city</option>
                {getCities(form.province).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Favorite Genres</Label>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleGenre(g)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                    form.favorite_genres.includes(g)
                      ? "gradient-primary text-white"
                      : "bg-secondary text-muted-foreground"
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <Button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 gradient-primary text-white border-0"
            >
              <Check className="w-4 h-4 mr-1.5" />
              {saving ? "Saving..." : "Save"}
            </Button>
            <Button onClick={() => { resetForm(); setEditing(false); }} variant="secondary" className="flex-1">
              <X className="w-4 h-4 mr-1.5" />
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {form.bio && (
            <div className="p-4 rounded-2xl bg-card border border-border/50">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Bio</p>
              <p className="text-sm">{form.bio}</p>
            </div>
          )}
          {form.city && (
            <div className="p-4 rounded-2xl bg-card border border-border/50">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Location</p>
              <p className="text-sm">
                {form.city}
                {getProvinceLabel(form.province) ? `, ${getProvinceLabel(form.province)}` : ""}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{COUNTRY}</p>
            </div>
          )}
          {form.favorite_genres.length > 0 && (
            <div className="p-4 rounded-2xl bg-card border border-border/50">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <Music className="w-3 h-3" />
                Favorite Genres
              </p>
              <div className="flex flex-wrap gap-2">
                {form.favorite_genres.map((g) => (
                  <span key={g} className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                    {g}
                  </span>
                ))}
              </div>
            </div>
          )}
          {!form.bio && !form.city && form.favorite_genres.length === 0 && (
            <div className="p-6 rounded-2xl bg-card border border-border/50 text-center">
              <p className="text-sm text-muted-foreground">
                Your profile is empty. Tap "Edit" to add your bio, city, and favorite genres.
              </p>
            </div>
          )}

          {/* Safety */}
          <div className="space-y-2">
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
            {user?.role === "admin" && (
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
            )}
            {user?.role === "admin" && (
              <Link
                to="/admin/events"
                className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors"
              >
                <CalendarDays className="w-5 h-5 text-primary shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Event Review</p>
                  <p className="text-xs text-muted-foreground">
                    Import Toronto events and publish them
                  </p>
                </div>
              </Link>
            )}
            {user?.role === "admin" && (
              <Link
                to="/admin/venues"
                className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border/50 hover:border-border transition-colors"
              >
                <MapPinned className="w-5 h-5 text-accent shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Venue Maps</p>
                  <p className="text-xs text-muted-foreground">
                    Attach verified floor plans and venue maps
                  </p>
                </div>
              </Link>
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
                  This permanently removes your crews, memberships, profile photo, chats, RSVPs,
                  blocks, and reports. This action cannot be undone.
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
        </div>
      )}

      <AvatarPickerDialog open={avatarOpen} onOpenChange={setAvatarOpen} />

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