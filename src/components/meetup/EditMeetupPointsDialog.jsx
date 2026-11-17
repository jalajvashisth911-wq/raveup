import { useState } from "react";
import { X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { DEFAULT_MEETUP_POINTS, MEETUP_GROUPS } from "@/lib/meetupPoints";

const emptyGroups = () =>
  MEETUP_GROUPS.reduce((acc, group) => ({ ...acc, [group.key]: [] }), {});

function groupSavedPoints(event) {
  const groups = emptyGroups();
  const saved = Array.isArray(event?.meetup_points) ? event.meetup_points : [];
  const source = saved.some((point) => String(point?.label || "").trim())
    ? saved
    : DEFAULT_MEETUP_POINTS;
  source.forEach((point) => {
    const key = groups[point?.group] ? point.group : "general";
    const label = String(point?.label || "").trim();
    if (label) groups[key].push(label);
  });
  return groups;
}

// An admin's own meetup wordings for one event. Saved empty, the standard
// suggestions come back, so nothing here is ever invented for a venue.
export default function EditMeetupPointsDialog({ event, open, onClose, onSaved }) {
  const [groups, setGroups] = useState(() => groupSavedPoints(event));
  const [drafts, setDrafts] = useState(emptyGroups);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const add = (key) => {
    const label = drafts[key].trim();
    if (!label) return;
    setGroups((prev) => ({ ...prev, [key]: [...prev[key], label] }));
    setDrafts((prev) => ({ ...prev, [key]: "" }));
  };

  const remove = (key, index) =>
    setGroups((prev) => ({ ...prev, [key]: prev[key].filter((_, i) => i !== index) }));

  const save = async () => {
    const list = MEETUP_GROUPS.flatMap((group) =>
      groups[group.key].map((label) => ({ group: group.key, label }))
    );
    setSaving(true);
    try {
      await base44.entities.Event.update(event.id, { meetup_points: list });
      onSaved(list);
      toast({ title: "Meetup points saved" });
      onClose();
    } catch (e) {
      toast({
        title: "Couldn't save the meetup points",
        description: e?.response?.data?.error || e.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md rounded-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">Meetup points for this event</DialogTitle>
          <DialogDescription>
            Only add spots the venue has confirmed. Empty list shows the standard suggestions.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {MEETUP_GROUPS.map((group) => (
            <div key={group.key}>
              <p className="text-[11px] font-bold tracking-widest text-muted-foreground mb-2">
                {group.label}
              </p>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {groups[group.key].length === 0 && (
                  <span className="text-xs text-muted-foreground">Nothing here yet</span>
                )}
                {groups[group.key].map((label, index) => (
                  <span
                    key={`${label}-${index}`}
                    className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-secondary text-xs"
                  >
                    {label}
                    <button
                      type="button"
                      onClick={() => remove(group.key, index)}
                      aria-label={`Remove ${label}`}
                      className="p-1 rounded-full hover:bg-black/30"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={drafts[group.key]}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [group.key]: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && add(group.key)}
                  placeholder="Add a spot"
                  className="flex-1"
                />
                <Button variant="secondary" onClick={() => add(group.key)}>
                  Add
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            className="flex-1 gradient-primary text-white border-0"
            onClick={save}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}