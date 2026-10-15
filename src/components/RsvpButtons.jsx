import { useState, useEffect } from "react";
import { Check, HelpCircle, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "coming", label: "Coming", icon: Check },
  { value: "maybe", label: "Maybe", icon: HelpCircle },
  { value: "not", label: "Not going", icon: X },
];

export default function RsvpButtons({ eventId, eventTitle, user }) {
  const [rsvp, setRsvp] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    base44.entities.EventRsvp
      .filter({ event_id: eventId, created_by_id: user.id }, { limit: 1 })
      .then((res) => {
        if (active) setRsvp(res.items[0] || null);
      });
    return () => {
      active = false;
    };
  }, [eventId, user?.id]);

  const select = async (status) => {
    if (!user || saving) return;
    const prev = rsvp;
    setSaving(true);
    // Optimistic update: reflect the choice immediately, revert on failure.
    setRsvp(prev ? { ...prev, status } : { event_id: eventId, event_title: eventTitle, status, _pending: true });
    try {
      if (prev) {
        setRsvp(await base44.entities.EventRsvp.update(prev.id, { status }));
      } else {
        setRsvp(
          await base44.entities.EventRsvp.create({
            event_id: eventId,
            event_title: eventTitle,
            status,
          })
        );
      }
    } catch (e) {
      setRsvp(prev);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      {OPTIONS.map((opt) => {
        const active = rsvp?.status === opt.value;
        return (
          <button
            key={opt.value}
            onClick={() => select(opt.value)}
            disabled={saving}
            className={cn(
              "flex flex-col items-center gap-1.5 py-3 rounded-2xl border transition-all",
              active
                ? "border-primary bg-primary/10"
                : "border-border/50 bg-card hover:border-border"
            )}
          >
            <opt.icon className={cn("w-4 h-4", active ? "text-primary" : "text-muted-foreground")} />
            <span className={cn("text-xs font-medium", !active && "text-muted-foreground")}>
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}