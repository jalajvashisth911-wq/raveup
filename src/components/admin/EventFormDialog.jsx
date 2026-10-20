import { useState } from "react";
import { Eye, Loader2, Save } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import EventDetailsFields from "@/components/admin/EventDetailsFields";
import EventImageUpload from "@/components/admin/EventImageUpload";
import EventPreviewDialog from "@/components/admin/EventPreviewDialog";
import { isoToTorontoInput, torontoInputToIso } from "@/lib/eventStatus";

const BLANK = {
  title: "",
  genre: "Mixed",
  date: "",
  end_date: "",
  venue: "",
  address: "",
  ticket_url: "",
  organizer: "",
  description: "",
  image_url: "",
  floor_plan_image_url: "",
};

function toForm(record) {
  if (!record) return { ...BLANK };
  return {
    title: record.title || "",
    genre: record.genre || "Mixed",
    date: isoToTorontoInput(record.date),
    end_date: isoToTorontoInput(record.end_date),
    venue: record.venue || "",
    address: record.address || "",
    ticket_url: record.ticket_url || "",
    organizer: record.organizer || "",
    description: record.description || "",
    image_url: record.image_url || "",
    floor_plan_image_url: record.floor_plan_image_url || "",
  };
}

export default function EventFormDialog({ open, onOpenChange, record, onSaved }) {
  const [values, setValues] = useState(() => toForm(record));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const update = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  const asEvent = {
    ...values,
    date: torontoInputToIso(values.date),
  };

  const required = ["title", "date", "venue", "address", "ticket_url"];
  const missing = required.filter((key) => !String(values[key] || "").trim());

  const handleSave = async () => {
    if (missing.length) {
      setError("Fill in the title, start time, venue, address and ticket link first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("adminEvents", {
        action: "save",
        id: record?.id,
        // Fields the form owns only: everything else on the record, including the
        // crews, chats and memberships attached to it, is left as it is.
        fields: {
          title: values.title,
          genre: values.genre,
          date: torontoInputToIso(values.date),
          end_date: torontoInputToIso(values.end_date) || null,
          venue: values.venue,
          address: values.address,
          ticket_url: values.ticket_url,
          organizer: values.organizer,
          description: values.description,
          image_url: values.image_url,
          floor_plan_image_url: values.floor_plan_image_url,
        },
      });
      onSaved(res.data?.event, res.data?.issues || []);
    } catch (e) {
      setError("That could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base">{record ? "Edit event" : "Add event"}</DialogTitle>
            <DialogDescription>
              Saved events stay in the app's database. Publish it from the manager when it is ready.
            </DialogDescription>
          </DialogHeader>

          <EventDetailsFields values={values} update={update} disabled={saving} />

          <EventImageUpload
            label="Poster image"
            hint="Shown on the event card and detail page."
            value={values.image_url}
            onChange={(url) => update("image_url", url)}
            disabled={saving}
          />

          <EventImageUpload
            label="Event map (optional)"
            hint="Floor plan or site map. Without one the event opens on its street map."
            value={values.floor_plan_image_url}
            onChange={(url) => update("floor_plan_image_url", url)}
            disabled={saving}
          />

          {error && <p className="text-xs text-destructive">{error}</p>}

          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setPreviewOpen(true)} disabled={saving}>
              <Eye className="w-4 h-4 mr-1.5" />
              Preview
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
              {record ? "Save changes" : "Save event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EventPreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} event={asEvent} />
    </>
  );
}