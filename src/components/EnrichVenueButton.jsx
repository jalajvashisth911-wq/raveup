import { useState } from "react";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";

// AI-assisted venue research for admins only (Event write is admin-gated by RLS).
// Extracts verified venue name, street address, coordinates, official venue-map URL
// and floor-plan image from reliable web sources. Never invents indoor layouts.
export default function EnrichVenueButton({ event, onUpdated }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  if (!event) return null;

  const enrich = async () => {
    setLoading(true);
    try {
      const prompt = `You are a venue research assistant for a Canadian electronic music events app.
Research this event and its venue using reliable web sources, then return accurate factual data ONLY.

Event title: "${event.title}"
City: ${event.city}, ${event.province || ""} Canada
Venue name on file: ${event.venue || "unknown"}

Return a JSON object with:
- venue: the official venue name (string)
- address: the full street address of the venue (string)
- lat: venue latitude (number)
- lng: venue longitude (number)
- venue_map_url: the official venue or festival site-map URL if one is published (string, else "")
- floor_plan_image_url: a public URL to an official floor-plan or site-map IMAGE if one is published (string, else "")

Rules:
- Do NOT invent data. If a value is unknown, return "" (or 0 for lat/lng).
- A street address or a normal map is NOT an indoor floor plan. Only set floor_plan_image_url to an actual published floor-plan/site-map image.
- Coordinates must be the real venue location.`;
      const res = await base44.integrations.Core.InvokeLLM({
        prompt,
        add_context_from_internet: true,
        model: "gemini_3_flash",
        response_json_schema: {
          type: "object",
          properties: {
            venue: { type: "string" },
            address: { type: "string" },
            lat: { type: "number" },
            lng: { type: "number" },
            venue_map_url: { type: "string" },
            floor_plan_image_url: { type: "string" },
          },
        },
      });

      const updates = {};
      if (res.venue && res.venue !== event.venue) updates.venue = res.venue;
      if (res.address) updates.address = res.address;
      if (typeof res.lat === "number" && res.lat) updates.lat = res.lat;
      if (typeof res.lng === "number" && res.lng) updates.lng = res.lng;
      if (res.venue_map_url) updates.venue_map_url = res.venue_map_url;
      if (res.floor_plan_image_url) updates.floor_plan_image_url = res.floor_plan_image_url;

      if (Object.keys(updates).length === 0) {
        toast({ title: "No new venue details found", description: "The AI couldn't find additional verified info." });
      } else {
        updates.map_source = "AI web research (Gemini)";
        updates.map_updated_date = new Date().toISOString();
        await base44.entities.Event.update(event.id, updates);
        toast({ title: "Venue details enriched ✨", description: "Review the map — AI coordinates may need verification." });
        onUpdated?.();
      }
    } catch (e) {
      toast({ title: "Enrichment failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={enrich} disabled={loading} variant="secondary" size="sm" className="w-full">
      {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
      {loading ? "Researching venue…" : "Enrich Venue Details (AI)"}
    </Button>
  );
}