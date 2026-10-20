import { useState, useEffect } from "react";
import { Loader2, Upload, Send, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { getDisplayName } from "@/lib/userUtils";
import { approveSubmission } from "@/lib/mapSubmission";
import { cn } from "@/lib/utils";

const MAP_TYPES = [
  { value: "floor_plan", label: "Indoor floor plan" },
  { value: "site_map", label: "Outdoor site map" },
];

const EMPTY = {
  image_url: "",
  map_type: "floor_plan",
  area_label: "",
  source_url: "",
  attribution: "",
  notes: "",
};

function Field({ label, hint, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

// The official map for one event, submitted by whoever runs it.
//
// An organiser's submission is stored as pending and changes nothing on the event
// until an admin approves it — the same path an admin's own upload takes, so there
// is only one way a map reaches an event.
export default function SubmitEventMapDialog({
  open,
  onOpenChange,
  event: fixedEvent = null,
  adminMode = false,
  onSubmitted,
}) {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(EMPTY);
    setError(null);
    setDone(false);
    setEventId(fixedEvent?.id || "");
    if (adminMode && !fixedEvent) {
      base44.entities.Event
        .filter(
          { publication_status: "published", date: { $gte: new Date().toISOString() } },
          { sort: "date", limit: 50, fields: ["id", "title", "venue", "date", "address"] }
        )
        .then((res) => setEvents(res.items || []))
        .catch(() => setEvents([]));
    }
  }, [open, adminMode, fixedEvent?.id]);

  const chosen = fixedEvent || events.find((item) => item.id === eventId) || null;
  const setValue = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const uploadMap = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setValue("image_url", file_url);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!chosen) {
      setError("Choose the event this map belongs to.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await base44.entities.MapSubmission.create({
        event_id: chosen.id,
        event_title: chosen.title || "",
        event_date: chosen.date || "",
        venue: chosen.venue || "",
        address: chosen.address || "",
        image_url: form.image_url.trim(),
        map_type: form.map_type,
        area_label: form.area_label.trim(),
        source_url: form.source_url.trim(),
        attribution: form.attribution.trim(),
        notes: form.notes.trim(),
        submitter_name: getDisplayName(user),
        status: "pending",
      });
      if (adminMode) await approveSubmission(created);
      setDone(true);
      onSubmitted?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">
            {adminMode ? "Attach a map by hand" : "Submit the official map"}
          </DialogTitle>
          <DialogDescription>
            {adminMode
              ? "An admin's upload is verified immediately and becomes the map this event opens on."
              : "Your map stays unpublished until an admin checks it. Nothing is shown to attendees before that."}
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-medium">
              {adminMode ? "Map attached to the event" : "Submitted for review"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {adminMode
                ? "The event now opens on this map."
                : "You can track it from this event's page. An admin reviews every submission."}
            </p>
            <Button variant="secondary" className="mt-4" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {adminMode && !fixedEvent && (
              <Field label="Event">
                <Select value={eventId} onValueChange={setEventId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose the event this map belongs to" />
                  </SelectTrigger>
                  <SelectContent>
                    {events.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.title} · {item.venue}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            {chosen && (
              <div className="rounded-xl border border-border/50 bg-secondary/60 px-3 py-2">
                <p className="text-sm font-medium truncate">{chosen.title}</p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {chosen.venue}
                  {chosen.date ? ` · ${new Date(chosen.date).toLocaleDateString()}` : ""}
                </p>
              </div>
            )}

            <Field label="Map image" hint="PNG or JPG. PDFs cannot be displayed on the map.">
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={form.image_url}
                  onChange={(e) => setValue("image_url", e.target.value)}
                  placeholder="https://… official map image"
                />
                <Button type="button" variant="secondary" disabled={uploading} asChild>
                  <label className="cursor-pointer">
                    {uploading ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4 mr-1.5" />
                    )}
                    {uploading ? "Uploading" : "Upload"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={uploadMap}
                    />
                  </label>
                </Button>
              </div>
            </Field>

            <Field label="Map type">
              <div className="flex flex-wrap gap-2">
                {MAP_TYPES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setValue("map_type", option.value)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-xs border",
                      form.map_type === option.value
                        ? "border-primary/50 bg-primary/15 text-foreground"
                        : "border-border/50 bg-secondary text-muted-foreground"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Floor or area" hint="Which part of the venue this map covers, if not all of it.">
              <Input
                value={form.area_label}
                onChange={(e) => setValue("area_label", e.target.value)}
                placeholder="Main room, Level 2, Festival grounds"
              />
            </Field>

            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Published on">
                <Input
                  value={form.source_url}
                  onChange={(e) => setValue("source_url", e.target.value)}
                  placeholder="Official page with this map"
                />
              </Field>
              <Field label="Credit line">
                <Input
                  value={form.attribution}
                  onChange={(e) => setValue("attribution", e.target.value)}
                  placeholder="e.g. © the venue"
                />
              </Field>
            </div>

            <Field label="Notes for the reviewer">
              <Textarea
                value={form.notes}
                onChange={(e) => setValue("notes", e.target.value)}
                rows={2}
                maxLength={400}
                placeholder="Anything that confirms this map is the right one for this event"
              />
            </Field>

            {error && <p className="text-xs text-destructive">{error}</p>}

            <Button
              onClick={submit}
              disabled={saving || !form.image_url.trim() || !chosen}
              className="w-full gradient-primary text-white border-0"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Send className="w-4 h-4 mr-2" />
              )}
              {adminMode ? "Attach and verify map" : "Submit for review"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}