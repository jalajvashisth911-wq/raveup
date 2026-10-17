import { useState, useEffect, useCallback } from "react";
import { Loader2, Upload, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { base44 } from "@/api/base44Client";
import VenueMarkersEditor from "@/components/admin/VenueMarkersEditor";
import { cn } from "@/lib/utils";

const MAP_TYPES = [
  { value: "none", label: "Location only", hint: "Geographic map of the verified address." },
  { value: "floor_plan", label: "Floor plan", hint: "Indoor layout of the venue." },
  { value: "site_map", label: "Festival site map", hint: "Outdoor grounds or festival layout." },
];

const VERIFICATION = [
  { value: "unverified", label: "Unverified" },
  { value: "verified", label: "Verified" },
  { value: "outdated", label: "Outdated" },
];

function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

// One venue's verified map, edited by an admin: the address and coordinates, the
// published map itself, who published it, and the places positioned on it.
//
// The map is stored once for the venue, so every event at that venue uses it. The
// notes field is what keeps a shared map honest: a different room or stage
// configuration is recorded here, which is how an event that does not match the
// venue's map keeps its own.
export default function VenueMapEditor({ initial, onSaved }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    address: initial?.address || "",
    city: initial?.city || "",
    province: initial?.province || "",
    lat: typeof initial?.lat === "number" ? initial.lat : "",
    lng: typeof initial?.lng === "number" ? initial.lng : "",
    map_type: initial?.map_type || "none",
    map_image_url: initial?.map_image_url || "",
    map_source_url: initial?.map_source_url || "",
    map_attribution: initial?.map_attribution || "",
    verification_status: initial?.verification_status || "unverified",
    floor_plan_needed: !!initial?.floor_plan_needed,
    notes: initial?.notes || "",
  });
  const [record, setRecord] = useState(initial?.id ? initial : null);
  const [markers, setMarkers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const loadMarkers = useCallback(async () => {
    if (!record?.id) return;
    const res = await base44.entities.VenueMarker.filter({ venue_id: record.id }, { limit: 200 });
    setMarkers(res.items);
  }, [record?.id]);

  useEffect(() => {
    loadMarkers();
  }, [loadMarkers]);

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  const setValue = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const uploadMap = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setValue("map_image_url", file_url);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const now = new Date().toISOString();
      const payload = {
        ...form,
        lat: form.lat === "" ? null : Number(form.lat),
        lng: form.lng === "" ? null : Number(form.lng),
        last_checked_at: now,
        // An uploaded map answers the flag by itself, so it never lingers once a
        // floor plan has actually been attached.
        floor_plan_needed: form.map_image_url ? false : !!form.floor_plan_needed,
      };
      if (form.verification_status === "verified") payload.verified_at = now;

      const saved = record?.id
        ? await base44.entities.Venue.update(record.id, payload)
        : await base44.entities.Venue.create(payload);
      setRecord(saved);
      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Venue name">
          <Input value={form.name} onChange={set("name")} placeholder="Exactly as events record it" />
        </Field>
        <Field label="City">
          <Input value={form.city} onChange={set("city")} placeholder="Toronto" />
        </Field>
        <Field label="Verified address">
          <Input value={form.address} onChange={set("address")} placeholder="Street address, postal code" />
        </Field>
        <Field label="Province">
          <Input value={form.province} onChange={set("province")} placeholder="ON" />
        </Field>
        <Field label="Latitude">
          <Input value={form.lat} onChange={set("lat")} placeholder="43.64" />
        </Field>
        <Field label="Longitude">
          <Input value={form.lng} onChange={set("lng")} placeholder="-79.39" />
        </Field>
      </div>

      <Field label="Map type">
        <div className="flex flex-wrap gap-2">
          {MAP_TYPES.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setValue("map_type", option.value)}
              title={option.hint}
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

      <Field label="Map image">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={form.map_image_url}
            onChange={set("map_image_url")}
            placeholder="https://… official floor plan or site map image"
          />
          <Button type="button" variant="secondary" disabled={uploading} asChild>
            <label className="cursor-pointer">
              {uploading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Upload className="w-4 h-4 mr-1.5" />}
              {uploading ? "Uploading" : "Upload"}
              <input type="file" accept="image/*" className="hidden" onChange={uploadMap} />
            </label>
          </Button>
        </div>
      </Field>

      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Published on (attribution)">
          <Input value={form.map_source_url} onChange={set("map_source_url")} placeholder="Official page the map came from" />
        </Field>
        <Field label="Credit line">
          <Input value={form.map_attribution} onChange={set("map_attribution")} placeholder="e.g. © History Toronto" />
        </Field>
      </div>

      <Field label="Verification">
        <div className="flex flex-wrap gap-2">
          {VERIFICATION.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setValue("verification_status", option.value)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs border",
                form.verification_status === option.value
                  ? "border-primary/50 bg-primary/15 text-foreground"
                  : "border-border/50 bg-secondary text-muted-foreground"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Floor plan status">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-secondary/60 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-xs font-medium">Still needs a verified floor plan</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Flagged so the venue stays on the review list. Every event here keeps using the venue's verified
              geographic map until a real floor plan is uploaded above.
            </p>
          </div>
          <Switch
            checked={form.floor_plan_needed}
            onCheckedChange={(checked) => setValue("floor_plan_needed", checked)}
          />
        </div>
      </Field>

      <Field label="Notes">
        <Textarea
          value={form.notes}
          onChange={set("notes")}
          rows={2}
          maxLength={400}
          placeholder="Rooms, stage configurations or layouts this map does not cover"
        />
      </Field>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <Button onClick={save} disabled={saving || !form.name.trim()} className="gradient-primary text-white border-0">
        {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
        {record ? "Save venue map" : "Create venue map"}
      </Button>

      <div className="pt-4 border-t border-border/50">
        {record ? (
          <VenueMarkersEditor
            venue={record}
            markers={markers}
            onChanged={async () => {
              await loadMarkers();
              onSaved?.();
            }}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            Save the venue first, then its places can be positioned on the map.
          </p>
        )}
      </div>
    </div>
  );
}