import { useState } from "react";
import { BellRing, Volume2, VolumeX } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import {
  CATEGORIES,
  allSoundsMuted,
  preferenceOf,
  saveNotificationPreferences,
  setAllSoundsMuted,
  setSoundsOffOnDevice,
  soundsOffOnDevice,
} from "@/lib/notificationPrefs";

function Row({ label, hint, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} className="shrink-0 mt-0.5" />
    </div>
  );
}

// Notification settings. Account switches follow the person to every device and
// are what the server checks before it notifies anyone; the two sound switches
// are local to this device.
export default function NotificationSettings({ open, onOpenChange }) {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [soundOn, setSoundOn] = useState(() => !soundsOffOnDevice());
  const [muted, setMuted] = useState(() => allSoundsMuted());

  const save = async (patch) => {
    setSaving(true);
    try {
      await saveNotificationPreferences(patch);
      await refreshUser();
    } catch (e) {
      toast({ title: "Could not save that setting", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <BellRing className="w-4 h-4 text-primary" />
            Notifications
          </DialogTitle>
          <DialogDescription>
            Choose what reaches you. The bell in the header always keeps the full history.
          </DialogDescription>
        </DialogHeader>

        <div className="divide-y divide-border/50">
          <Row
            label="Push notifications"
            hint="Saved now and used by the RAVEUP mobile app. The website can only alert you while it is open."
            checked={preferenceOf(user, "notify_push")}
            onChange={(on) => save({ notify_push: on })}
          />

          <div className="py-2.5">
            <Row
              label="Notification sounds"
              hint="A short tone when something arrives while the app is open."
              checked={soundOn}
              onChange={(on) => {
                setSoundOn(on);
                setSoundsOffOnDevice(!on);
              }}
            />
            <Row
              label="Mute all sounds"
              hint="Silences every alert on this device only."
              checked={muted}
              onChange={(on) => {
                setMuted(on);
                setAllSoundsMuted(on);
              }}
            />
          </div>

          {CATEGORIES.map((cat) => (
            <Row
              key={cat.key}
              label={cat.label}
              hint={cat.hint}
              checked={preferenceOf(user, cat.key)}
              onChange={(on) => save({ [cat.key]: on })}
            />
          ))}
        </div>

        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Your phone's own silent switch and system notification settings always take priority. RAVEUP never
          bypasses them.
        </p>

        <Button variant="secondary" className="w-full" onClick={() => onOpenChange(false)} disabled={saving}>
          {muted || !soundOn ? <VolumeX className="w-4 h-4 mr-2" /> : <Volume2 className="w-4 h-4 mr-2" />}
          {saving ? "Saving…" : "Done"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}