import { useState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FilterDrawer from "@/components/FilterDrawer";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { isoToTorontoInput, torontoInputToIso } from "@/lib/eventStatus";

const TICKET_STATUS = [
  { value: "unknown", label: "Unknown" },
  { value: "not_started", label: "Not on sale yet" },
  { value: "on_sale", label: "On sale" },
  { value: "sold_out", label: "Sold out" },
  { value: "free", label: "Free" },
  { value: "registration", label: "Registration only" },
  { value: "unavailable", label: "Unavailable" },
];

const EVENT_STATUS = [
  { value: "upcoming", label: "Upcoming" },
  { value: "sold_out", label: "Sold out" },
  { value: "postponed", label: "Postponed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired", label: "Expired" },
  { value: "past", label: "Past" },
  { value: "archived", label: "Archived" },
];

// Edits the fields the publication gate actually reads. Dates are entered as
// Toronto wall-clock time and converted to UTC before saving.
export default function EventReviewForm({ event, onSaved }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    venue: event.venue || "",
    address: event.address || "",
    city: event.city || "",
    municipality: event.municipality || "",
    province: event.province || "",
    lat: typeof event.lat === "number" ? String(event.lat) : "",
    lng: typeof event.lng === "number" ? String(event.lng) : "",
    date: isoToTorontoInput(event.date),
    end_date: isoToTorontoInput(event.end_date),
    organizer: event.organizer || "",
    event_url: event.event_url || "",
    ticket_url: event.ticket_url || "",
    ticket_provider: event.ticket_provider || "",
    price_min: typeof event.price_min === "number" ? String(event.price_min) : "",
    price_max: typeof event.price_max === "number" ? String(event.price_max) : "",
    ticket_status: event.ticket_status || "unknown",
    status: event.status || "upcoming",
  });

  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const setFromInput = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const patch = {
        venue: form.venue.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        municipality: form.municipality.trim(),
        province: form.province.trim().toUpperCase(),
        organizer: form.organizer.trim(),
        event_url: form.event_url.trim(),
        ticket_url: form.ticket_url.trim(),
        ticket_provider: form.ticket_provider.trim(),
        ticket_status: form.ticket_status,
        status: form.status,
      };

      const lat = Number(form.lat);
      const lng = Number(form.lng);
      if (form.lat && Number.isFinite(lat)) patch.lat = lat;
      if (form.lng && Number.isFinite(lng)) patch.lng = lng;

      const priceMin = Number(form.price_min);
      const priceMax = Number(form.price_max);
      if (form.price_min && Number.isFinite(priceMin)) patch.price_min = priceMin;
      if (form.price_max && Number.isFinite(priceMax)) patch.price_max = priceMax;

      if (form.date) patch.date = torontoInputToIso(form.date);
      if (form.end_date) patch.end_date = torontoInputToIso(form.end_date);

      await base44.entities.Event.update(event.id, patch);
      toast({ title: "Event updated", description: "The review verdict has been recalculated." });
      onSaved?.();
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Label className="text-xs">Venue</Label>
          <Input value={form.venue} onChange={setFromInput("venue")} className="mt-1" />
        </div>
        <div className="col-span-2">
          <Label className="text-xs">Full address</Label>
          <Input
            value={form.address}
            onChange={setFromInput("address")}
            placeholder="123 Queen St W, Toronto, ON M5H 2M9"
            className="mt-1"
          />
        </div>
        <div>
          <Label className="text-xs">City</Label>
          <Input value={form.city} onChange={setFromInput("city")} className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Municipality</Label>
          <Input
            value={form.municipality}
            onChange={setFromInput("municipality")}
            placeholder="Toronto"
            className="mt-1"
          />
        </div>
        <div>
          <Label className="text-xs">Province</Label>
          <Input value={form.province} onChange={setFromInput("province")} placeholder="ON" className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Organizer</Label>
          <Input value={form.organizer} onChange={setFromInput("organizer")} className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Latitude</Label>
          <Input value={form.lat} onChange={setFromInput("lat")} inputMode="decimal" className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Longitude</Label>
          <Input value={form.lng} onChange={setFromInput("lng")} inputMode="decimal" className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Starts (Toronto time)</Label>
          <Input type="datetime-local" value={form.date} onChange={setFromInput("date")} className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Ends (Toronto time)</Label>
          <Input type="datetime-local" value={form.end_date} onChange={setFromInput("end_date")} className="mt-1" />
        </div>
        <div className="col-span-2">
          <Label className="text-xs">Official event page</Label>
          <Input
            value={form.event_url}
            onChange={setFromInput("event_url")}
            placeholder="https://"
            className="mt-1"
          />
        </div>
        <div className="col-span-2">
          <Label className="text-xs">Official ticket page</Label>
          <Input
            value={form.ticket_url}
            onChange={setFromInput("ticket_url")}
            placeholder="https://"
            className="mt-1"
          />
        </div>
        <div>
          <Label className="text-xs">Ticket provider</Label>
          <Input value={form.ticket_provider} onChange={setFromInput("ticket_provider")} className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Ticket status</Label>
          <div className="mt-1">
            <FilterDrawer
              label="Unknown"
              value={form.ticket_status}
              options={TICKET_STATUS}
              onChange={set("ticket_status")}
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Price from</Label>
          <Input value={form.price_min} onChange={setFromInput("price_min")} inputMode="decimal" className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Price to</Label>
          <Input value={form.price_max} onChange={setFromInput("price_max")} inputMode="decimal" className="mt-1" />
        </div>
        <div className="col-span-2">
          <Label className="text-xs">Event status</Label>
          <div className="mt-1">
            <FilterDrawer label="Upcoming" value={form.status} options={EVENT_STATUS} onChange={set("status")} />
          </div>
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={busy}>
        <Save className="w-4 h-4 mr-1.5" />
        {busy ? "Saving..." : "Save changes"}
      </Button>
    </form>
  );
}