import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";

// AI-assisted venue research for admins only. The AI call runs in the enrichVenue
// backend function, which checks the admin role server-side before spending
// integration credits and writes the verified fields itself.
export default function EnrichVenueButton({ event, onUpdated }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  if (!event) return null;

  const enrich = async () => {
    setLoading(true);
    try {
      const { data } = await base44.functions.invoke("enrichVenue", { event_id: event.id });

      if (!data?.updated) {
        toast({ title: "No new venue details found", description: "No additional verified info was found." });
      } else {
        toast({ title: "Venue details enriched ✨", description: "Review the map — coordinates may need verification." });
        onUpdated?.();
      }
    } catch (e) {
      const message = e?.response?.data?.error || e.message;
      toast({ title: "Enrichment failed", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={enrich} disabled={loading} variant="secondary" size="sm" className="w-full">
      {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
      {loading ? "Researching venue…" : "Research Venue Details"}
    </Button>
  );
}