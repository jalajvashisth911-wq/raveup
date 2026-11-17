import { CalendarDays, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import FilterDrawer from "@/components/FilterDrawer";
import { cn } from "@/lib/utils";

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "custom", label: "Custom" },
];

// Range, event and admin-activity controls for the dashboard. Every change here
// is a new server query, so what is on screen always matches the filter.
export default function AnalyticsFilters({ filters, onChange, events, onRefresh, refreshing }) {
  return (
    <div className="rounded-2xl bg-card border border-border/50 p-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onChange({ range: preset.id })}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
              filters.range === preset.id
                ? "gradient-primary text-white"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            )}
          >
            {preset.label}
          </button>
        ))}

        <Button
          size="sm"
          variant="ghost"
          className="ml-auto text-muted-foreground"
          onClick={onRefresh}
          disabled={refreshing}
        >
          <RotateCw className={cn("w-3.5 h-3.5 mr-1.5", refreshing && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {filters.range === "custom" && (
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-muted-foreground shrink-0" />
          <Input
            type="date"
            value={filters.from}
            onChange={(e) => onChange({ from: e.target.value })}
            className="h-9 text-sm"
            aria-label="From date"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={filters.to}
            onChange={(e) => onChange({ to: e.target.value })}
            className="h-9 text-sm"
            aria-label="To date"
          />
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Event</span>
          <div className="mt-1">
            <FilterDrawer
              label="Event"
              value={filters.event_id}
              onChange={(event_id) => onChange({ event_id })}
              options={[
                { value: "", label: "All events" },
                ...events.map((event) => ({ value: event.id, label: event.title })),
              ]}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 shrink-0 pt-3 sm:pt-4">
          <Switch
            checked={filters.include_admin}
            onCheckedChange={(checked) => onChange({ include_admin: checked })}
          />
          <span className="text-xs text-muted-foreground">Include admin activity</span>
        </label>
      </div>
    </div>
  );
}