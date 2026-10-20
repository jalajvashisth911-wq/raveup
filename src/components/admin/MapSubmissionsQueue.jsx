import { useCallback, useEffect, useState } from "react";
import { Inbox, Check, X, Plus, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { approveSubmission, rejectSubmission } from "@/lib/mapSubmission";
import SubmitEventMapDialog from "@/components/event/SubmitEventMapDialog";

// Organiser map submissions, waiting for an admin.
//
// A submission is for one named event, so approving it can never attach a map to a
// different event that happens to share a venue or a similar name. Until it is
// approved it is shown nowhere in the app.
export default function MapSubmissionsQueue({ onChanged }) {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const load = useCallback(async () => {
    const res = await base44.entities.MapSubmission.filter(
      { status: "pending" },
      { sort: "-created_date", limit: 20 }
    );
    setItems(res.items || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const approve = async (submission) => {
    setBusy(submission.id);
    try {
      await approveSubmission(submission);
      await load();
      onChanged?.();
    } finally {
      setBusy(null);
    }
  };

  const reject = async (submission) => {
    setBusy(submission.id);
    try {
      await rejectSubmission(submission);
      await load();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
      <div className="flex items-center gap-2 mb-1">
        <Inbox className="w-4 h-4 text-primary" />
        <h2 className="font-heading text-sm font-bold flex-1">Organizer submissions</h2>
        <span className="text-[11px] text-muted-foreground">{items.length}</span>
      </div>
      <p className="text-[11px] text-muted-foreground mb-3">
        Maps sent in by organizers for one event. Approving one attaches it to that event only and stops the automatic
        search re-checking it; rejecting one leaves the event on its current map.
      </p>

      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground mb-3">No organizer submissions waiting.</p>
      ) : (
        <div className="space-y-2 mb-3">
          {items.map((item) => (
            <div key={item.id} className="p-3 rounded-xl bg-secondary/60 border border-border/50">
              <div className="flex gap-3">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-background border border-border/50 shrink-0">
                  <Image src={item.image_url} alt="Submitted map" className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{item.event_title || "Untitled event"}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {item.venue}
                    {item.area_label ? ` · ${item.area_label}` : ""}
                    {item.event_date ? ` · ${new Date(item.event_date).toLocaleDateString()}` : ""}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {item.map_type === "site_map" ? "Outdoor site map" : "Indoor floor plan"} · submitted by{" "}
                    {item.submitter_name || "an organizer"}
                  </p>
                  {item.source_url && (
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-accent mt-1 hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Source page
                    </a>
                  )}
                </div>
              </div>

              {item.notes && <p className="text-[11px] text-muted-foreground mt-2">{item.notes}</p>}

              <div className="flex flex-wrap gap-2 mt-2.5">
                <Button size="sm" disabled={busy === item.id} onClick={() => approve(item)}>
                  {busy === item.id ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Approve for this event
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy === item.id}
                  onClick={() => reject(item)}
                >
                  <X className="w-3.5 h-3.5 mr-1.5" />
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Button size="sm" variant="secondary" onClick={() => setUploadOpen(true)}>
        <Plus className="w-3.5 h-3.5 mr-1.5" />
        Attach a map by hand
      </Button>

      <SubmitEventMapDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        adminMode
        onSubmitted={() => {
          load();
          onChanged?.();
        }}
      />
    </div>
  );
}