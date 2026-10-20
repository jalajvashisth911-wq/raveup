import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const GENRES = [
  "Techno",
  "House",
  "Trance",
  "Drum & Bass",
  "Dubstep",
  "Hardstyle",
  "EDM",
  "Psytrance",
  "Underground",
  "Mixed",
];

function Field({ label, children, hint }) {
  return (
    <div>
      <p className="text-xs font-medium mb-1.5">{label}</p>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

// The event's own details, in the order an admin fills them in. Every value here
// maps straight onto a field the live event feed already reads.
export default function EventDetailsFields({ values, update, disabled }) {
  const set = (key) => (event) => update(key, event.target.value);

  return (
    <div className="space-y-3">
      <Field label="Event title">
        <Input value={values.title} onChange={set("title")} placeholder="Midnight Warehouse" disabled={disabled} />
      </Field>

      <Field label="Genre">
        <Select value={values.genre} onValueChange={(value) => update("genre", value)} disabled={disabled}>
          <SelectTrigger>
            <SelectValue placeholder="Pick a genre" />
          </SelectTrigger>
          <SelectContent>
            {GENRES.map((genre) => (
              <SelectItem key={genre} value={genre}>
                {genre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Date and start time">
          <Input type="datetime-local" value={values.date} onChange={set("date")} disabled={disabled} />
        </Field>
        <Field label="End time">
          <Input type="datetime-local" value={values.end_date} onChange={set("end_date")} disabled={disabled} />
        </Field>
      </div>

      <p className="text-[11px] text-muted-foreground -mt-1">
        Times are event-local: America/Toronto. Leave the end time empty and the event ends 6 hours after it
        starts — either way it expires on its own once it is over.
      </p>

      <Field label="Venue">
        <Input value={values.venue} onChange={set("venue")} placeholder="The Opera House" disabled={disabled} />
      </Field>

      <Field label="Venue address" hint="Include the city and postal code so the venue lands on the map.">
        <Input
          value={values.address}
          onChange={set("address")}
          placeholder="735 Queen St E, Toronto, ON M4M 1H1"
          disabled={disabled}
        />
      </Field>

      <Field label="Ticket link">
        <Input
          value={values.ticket_url}
          onChange={set("ticket_url")}
          placeholder="https://"
          inputMode="url"
          disabled={disabled}
        />
      </Field>

      <Field label="Promoter">
        <Input value={values.organizer} onChange={set("organizer")} placeholder="Promoter or organizer name" disabled={disabled} />
      </Field>

      <Field label="Promoter contact" hint="Email or phone for the promoter. Only the admin team sees this.">
        <Input
          value={values.organizer_contact}
          onChange={set("organizer_contact")}
          placeholder="bookings@promoter.com"
          disabled={disabled}
        />
      </Field>

      <Field label="Age restriction">
        <Input
          value={values.age_restriction}
          onChange={set("age_restriction")}
          placeholder="19+ with valid ID"
          disabled={disabled}
        />
      </Field>

      <Field label="Description">
        <Textarea
          value={values.description}
          onChange={set("description")}
          rows={4}
          placeholder="Line-up, door times, age policy…"
          disabled={disabled}
        />
      </Field>
    </div>
  );
}