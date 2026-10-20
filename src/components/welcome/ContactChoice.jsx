import { Mail, Phone } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const CONTACTS = [
  { id: "email", label: "Email", icon: Mail, placeholder: "you@email.com", type: "email", inputMode: "email" },
  { id: "phone", label: "Phone", icon: Phone, placeholder: "(416) 555-0134", type: "tel", inputMode: "tel" },
];

// The two ways the app can reach someone: a switch between them, and the field
// for whichever one is chosen.
export default function ContactChoice({ kind, onKindChange, value, onChange }) {
  const active = CONTACTS.find((contact) => contact.id === kind);
  const ActiveIcon = active.icon;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-muted">
        {CONTACTS.map((contact) => {
          const Icon = contact.icon;
          const selected = contact.id === kind;
          return (
            <button
              key={contact.id}
              type="button"
              onClick={() => onKindChange(contact.id)}
              aria-pressed={selected}
              className={cn(
                "flex items-center justify-center gap-2 h-9 rounded-lg text-sm font-medium transition-colors",
                selected ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              {contact.label}
            </button>
          );
        })}
      </div>
      <div className="relative">
        <ActiveIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
        <Input
          type={active.type}
          inputMode={active.inputMode}
          value={value}
          placeholder={active.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 pl-9"
        />
      </div>
    </div>
  );
}