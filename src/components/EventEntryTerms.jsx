import { useState } from "react";
import { ChevronDown, ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

// Collapsible entry-terms panel for a single event. Everyone can read the
// terms; admins can add or edit them (Event writes are admin-gated by RLS).
export default function EventEntryTerms({ event, onUpdated }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(event?.entry_terms || "");
  const [saving, setSaving] = useState(false);

  if (!event) return null;
  const isAdmin = user?.role === "admin";
  const terms = event.entry_terms?.trim();

  const save = async () => {
    setSaving(true);
    try {
      await base44.entities.Event.update(event.id, { entry_terms: draft.trim() });
      toast({ title: "Entry terms saved" });
      setEditing(false);
      onUpdated?.();
    } catch (e) {
      toast({ title: "Could not save entry terms", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-card border border-border/50 overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 p-4 text-left"
      >
        <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
        <span className="flex-1 text-sm font-medium">Entry terms</span>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3">
          {editing ? (
            <>
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={5}
                placeholder="Age and ID requirements, doors and last entry, coat check, re-entry policy, other house rules…"
                className="text-sm"
              />
              <div className="flex gap-2">
                <Button onClick={save} disabled={saving} size="sm" className="gradient-primary text-white border-0">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Save terms
                </Button>
                <Button
                  onClick={() => {
                    setDraft(event.entry_terms || "");
                    setEditing(false);
                  }}
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                >
                  Cancel
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className={cn("text-sm leading-relaxed", terms ? "text-muted-foreground whitespace-pre-line" : "text-muted-foreground")}>
                {terms || "No entry terms have been listed for this event yet."}
              </p>
              {isAdmin && (
                <Button onClick={() => setEditing(true)} variant="secondary" size="sm">
                  {terms ? "Edit terms" : "Add terms"}
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}