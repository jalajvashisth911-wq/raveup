import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/nav/BackButton";
import { ShieldAlert, Plus, RefreshCw, AlertTriangle, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import EventManagerRow from "@/components/admin/EventManagerRow";
import EventFormDialog from "@/components/admin/EventFormDialog";
import EventPreviewDialog from "@/components/admin/EventPreviewDialog";
import SubmitEventMapDialog from "@/components/event/SubmitEventMapDialog";
import { eventLifecycle } from "@/lib/eventStatus";
import { cn } from "@/lib/utils";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "draft", label: "Drafts" },
  { value: "expired", label: "Expired" },
];

// The RaveUp Event Manager.
//
// Add, edit, preview, publish and unpublish events after the app is live. Every
// action goes through the adminEvents function, which re-checks the admin role on
// the server, and only published events are readable from the database by normal
// users — so this is not a hidden button, it is enforced access.
export default function AdminEvents() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("all");
  const [editor, setEditor] = useState(null);
  const [preview, setPreview] = useState(null);
  const [blockers, setBlockers] = useState(null);
  const [mapDialog, setMapDialog] = useState(false);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await base44.functions.invoke("adminEvents", { action: "list" });
      setRows(res.data?.events || []);
    } catch (e) {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const togglePublished = async (event) => {
    const publishing = event.publication_status !== "published";
    setBusy(true);
    try {
      const res = await base44.functions.invoke("adminEvents", {
        action: publishing ? "publish" : "unpublish",
        id: event.id,
      });
      if (publishing && res.data?.published === false) {
        setBlockers({ title: event.title, reasons: [...(res.data.issues || []), ...(res.data.reasons || [])] });
      } else {
        toast({
          title: publishing ? "Event published" : "Event unpublished",
          description: publishing ? "It is live in FIND now." : "It is hidden from the app until you publish it again.",
        });
      }
      await load();
    } catch (e) {
      toast({ title: "That did not work", description: "Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const handleSaved = async (event, issues) => {
    setEditor(null);
    await load();
    if (issues?.length) {
      setBlockers({ title: event?.title, reasons: issues });
    } else {
      toast({ title: event ? "Event saved" : "Event created", description: "Publish it when you are ready." });
    }
  };

  if (!isAdmin) {
    return (
      <div className="px-5 pt-12 pb-6">
        <div className="text-center py-16 px-4 rounded-2xl bg-card border border-border/50">
          <ShieldAlert className="w-6 h-6 text-destructive mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">This page is restricted to administrators.</p>
          <Link to="/events" className="inline-block mt-4 text-xs text-primary font-medium">
            Back to events
          </Link>
        </div>
      </div>
    );
  }

  // Active, draft and expired come from one lifecycle rule shared with the expiry
  // job, so this list never disagrees with what FIND is showing.
  const visible = rows.filter((row) => (filter === "all" ? true : eventLifecycle(row.event).key === filter));

  return (
    <div className="px-5 pt-12 pb-6">
      <BackButton fallback="/profile" className="mb-1" />
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Event Manager</h1>
          <p className="text-xs text-muted-foreground">Add, edit and publish events without an app update</p>
        </div>
        <Button size="sm" variant="ghost" onClick={load} disabled={loading} className="shrink-0">
          <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-4">
        <Button onClick={() => setEditor({ record: null })}>
          <Plus className="w-4 h-4 mr-1.5" />
          Add event
        </Button>
        <Button variant="secondary" onClick={() => setMapDialog(true)}>
          <MapPin className="w-4 h-4 mr-1.5" />
          Attach a map
        </Button>
      </div>

      <div className="flex gap-2 mb-4">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            onClick={() => setFilter(item.value)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
              filter === item.value
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border/60"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && <p className="text-xs text-muted-foreground text-center py-8">Loading events…</p>}

      {!loading && visible.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-8">No events here yet.</p>
      )}

      <div className="space-y-2.5">
        {visible.map((row) => (
          <EventManagerRow
            key={row.event.id}
            row={row}
            busy={busy}
            onEdit={(event) => setEditor({ record: event })}
            onPreview={(event) => setPreview(event)}
            onTogglePublished={togglePublished}
          />
        ))}
      </div>

      {editor && (
        <EventFormDialog
          key={editor.record?.id || "new"}
          open
          onOpenChange={(open) => !open && setEditor(null)}
          record={editor.record}
          onSaved={handleSaved}
        />
      )}

      <SubmitEventMapDialog open={mapDialog} onOpenChange={setMapDialog} adminMode onSubmitted={load} />

      <EventPreviewDialog
        open={!!preview}
        onOpenChange={(open) => !open && setPreview(null)}
        event={preview}
      />

      <Dialog open={!!blockers} onOpenChange={(open) => !open && setBlockers(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-accent" />
              Still needs attention
            </DialogTitle>
            <DialogDescription>"{blockers?.title}" is saved as a draft. It cannot go live until this is fixed:</DialogDescription>
          </DialogHeader>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            {(blockers?.reasons || []).map((reason) => (
              <li key={reason} className="flex gap-1.5">
                <span className="text-accent">•</span>
                {reason}
              </li>
            ))}
          </ul>
          <Button variant="secondary" onClick={() => setBlockers(null)}>
            Got it
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}