import { cn } from "@/lib/utils";

// What the venue library actually holds, in three honest numbers: the maps an
// admin has confirmed, the maps found automatically that still need that review,
// and the venues with no indoor map at all — which are the ones on the work queue.
//
// The counts describe the catalogue loaded on this screen: every venue the app's
// events are held at, plus any venue record already created.
export default function VenueLibrarySummary({ venues = [] }) {
  const withMap = venues.filter((venue) => venue.venue?.map_image_url);
  const verified = withMap.filter((venue) => venue.venue.verification_status === "verified").length;
  const awaiting = withMap.length - verified;
  const missing = venues.length - withMap.length;

  const stats = [
    { label: "Verified indoor maps", value: verified, className: "text-emerald-300" },
    { label: "Awaiting review", value: awaiting, className: "text-primary" },
    { label: "No indoor map", value: missing, className: "text-muted-foreground" },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 mb-5">
      {stats.map((stat) => (
        <div key={stat.label} className="p-3 rounded-2xl bg-card border border-border/50">
          <p className={cn("font-heading text-xl font-bold", stat.className)}>{stat.value}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{stat.label}</p>
        </div>
      ))}
    </div>
  );
}