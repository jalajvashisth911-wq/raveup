import { useRef, useState } from "react";
import { Eye, Loader2, Save } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import FilterDrawer from "@/components/FilterDrawer";
import { base44 } from "@/api/base44Client";
import EventDetailsFields from "@/components/admin/EventDetailsFields";
import EventImageUpload from "@/components/admin/EventImageUpload";
import EventPreviewDialog from "@/components/admin/EventPreviewDialog";
import { eventLifecycle, isoToTorontoInput, torontoInputToIso } from "@/lib/eventStatus";

const BLANK = {
  title: "",
  genre: "Mixed",
  date: "",
  end_date: "",
  venue: "",
  address: "",
  ticket_url: "",
  organizer: "",
  organizer_contact: "",
  age_restriction: "",
  description: "",
  image_url: "",
  floor_plan_image_url: "",
  map_type: "floor_plan",
  status: "draft",
};

function toForm(record) {
  if (!record) return { ...BLANK };
  const lifecycle = eventLifecycle(record);
  return {
    ...BLANK,
    title: record.title || "",
    genre: record.genre || "Mixed",
    date: isoToTorontoInput(record.date),
    end_date: isoToTorontoInput(record.end_date),
    venue: record.venue || "",
    address: record.address || "",
    ticket_url: record.ticket_url || "",
    organizer: record.organizer || "",
    organizer_contact: record.organizer_contact || "",
    age_restriction: record.age_restriction || "",
    description: record.description || "",
    image_url: record.image_url || "",
    floor_plan_image_url: record.floor_plan_image_url || "",
    map_type: record.map_type === "site_map" ? "site_map" : "floor_plan",
    status: lifecycle.key === "expired" ? "expired" : record.publication_status === "published" ? "published" : "draft",
  };
}

export default function EventFormDialog({ open, onOpenChange, record, onSaved }) {
  const [values, setValues] = useState(() => toForm(record));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  // The pickers open a bottom sheet; it renders inside this dialog so the dialog
  // can never block its taps.
  const contentRef = useRef(null);

  const update = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  const asEvent = {
    ...values,
    date: torontoInputToIso(values.date),
    end_date: torontoInputToIso(values.end_date),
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
          organizer_contact: values.organizer_contact,
          age_restriction: values.age_restriction,
          description: values.description,
          image_url: values.image_url,
          floor_plan_image_url: values.floor_plan_image_url,
          ...(values.floor_plan_image_url ? { map_type: values.map_type } : {}),
        },
      });

      const saved = res.data?.event;
      const issues = res.data?.issues || [];

      // The status chosen here is applied by the same server action the manager
      // buttons use, so publication is always re-checked against the live rules.
      if (saved && !issues.length && values.status !== "expired") {
        const wantsPublished = values.status === "published";
        const isPublished = saved.publication_status === "published";
        if (wantsPublished !== isPublished) {
          const toggle = await base44.functions.invoke("adminEvents", {
            action: wantsPublished ? "publish" : "unpublish",
            id: saved.id,
          });
          if (wantsPublished && toggle.data?.published === false) {
            onSaved(toggle.data?.event || saved, [...(toggle.data?.issues || []), ...(toggle.data?.reasons || [])]);
            return;
          }
        }
      }

      onSaved(saved, issues);
    } catch (e) {
      setError("That could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent ref={contentRef} className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base">{record ? "Edit event" : "Add event"}</DialogTitle>
            <DialogDescription>
              Saved events stay in the app's database. Publish from here when it is ready to go live in FIND.
            </DialogDescription>
          </DialogHeader>

          <div>
            <p className="text-xs font-medium mb-1.5">Event status</p>
            {values.status === "expired" ? (
              <p className="text-xs text-amber-200">
                Expired — this event has finished. It can be reviewed and corrected, but not published again.
              </p>
            ) : (
              <FilterDrawer
                label="Event status"
                value={values.status}
                onChange={(value) => update("status", value)}
                disabled={saving}
                containerRef={contentRef}
                options={[
                  { value: "draft", label: "Draft — hidden from FIND" },
                  { value: "published", label: "Published — live in FIND" },
                ]}
              />
            )}
            <p className="text-[11px] text-muted-foreground mt-1">
              Unpublished events stay on file with their crews; they are simply hidden from users.
            </p>
          </div>

          <EventDetailsFields
            values={values}
            update={update}
            disabled={saving}
            sheetContainerRef={contentRef}
          />

          <EventImageUpload
            label="Poster image"
            hint="Shown on the event card and detail page."
            value={values.image_url}
            onChange={(url) => update("image_url", url)}
            disabled={saving}
          />

          <EventImageUpload
            label="Event map (optional)"
            hint="Official floor plan or site map from the promoter. Without one the event opens on its street map."
            value={values.floor_plan_image_url}
            onChange={(url) => update("floor_plan_image_url", url)}
            disabled={saving}
          />

          {values.floor_plan_image_url && (
            <div>
              <p className="text-xs font-medium mb-1.5">Map type</p>
              <FilterDrawer
                label="Map type"
                value={values.map_type}
                onChange={(value) => update("map_type", value)}
                disabled={saving}
                containerRef={contentRef}
                options={[
                  { value: "floor_plan", label: "Indoor floor plan" },
                  { value: "site_map", label: "Outdoor site map" },
                ]}
              />
            </div>
          )}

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