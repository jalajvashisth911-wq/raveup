import { useMemo, useState } from "react";
import { ArrowUpDown, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { eventDateShort } from "@/lib/eventStatus";

const COLUMNS = [
  { id: "title", label: "Event", numeric: false },
  { id: "views", label: "Views", numeric: true },
  { id: "unique_viewers", label: "Unique viewers", numeric: true },
  { id: "interest_unique", label: "Interested", numeric: true },
  { id: "interest_clicks", label: "Interest clicks", numeric: true },
  { id: "ticket_clicks", label: "Ticket clicks", numeric: true },
  { id: "crews", label: "Crews", numeric: true },
  { id: "crew_joins", label: "Crew joins", numeric: true },
  { id: "engagement_rate", label: "Engagement", numeric: true },
];

function toCsv(rows) {
  const header = ["Event", "Date", "Views", "Unique viewers", "Interested", "Interest clicks", "Ticket clicks", "Crews", "Crew joins", "Engagement %"];
  const lines = rows.map((row) =>
    [
      `"${(row.title || "").replace(/"/g, '""')}"`,
      row.date ? new Date(row.date).toISOString().slice(0, 10) : "",
      row.views,
      row.unique_viewers,
      row.interest_unique,
      row.interest_clicks,
      row.ticket_clicks,
      row.crews,
      row.crew_joins,
      row.engagement_rate,
    ].join(",")
  );
  return [header.join(","), ...lines].join("\n");
}

// Every event with the numbers the app actually recorded for it in the selected
// window: views, people who showed interest, ticket clicks and crew activity —
// each kept apart, never blended into one "popularity" figure.
export default function EventPerformanceTable({ rows = [] }) {
  const [sort, setSort] = useState({ id: "views", dir: "desc" });

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const left = a[sort.id];
      const right = b[sort.id];
      if (typeof left === "string" || typeof right === "string") {
        return sort.dir === "asc"
          ? String(left || "").localeCompare(String(right || ""))
          : String(right || "").localeCompare(String(left || ""));
      }
      return sort.dir === "asc" ? left - right : right - left;
    });
    return copy;
  }, [rows, sort]);

  const download = () => {
    const blob = new Blob([toCsv(sorted)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `raveup-event-performance-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggleSort = (id) =>
    setSort((current) =>
      current.id === id ? { id, dir: current.dir === "asc" ? "desc" : "asc" } : { id, dir: "desc" }
    );

  return (
    <div className="rounded-2xl bg-card border border-border/50 overflow-hidden">
      <div className="flex items-center justify-between gap-2 p-4 pb-3">
        <div>
          <h2 className="font-heading text-sm font-bold">Event performance</h2>
          <p className="text-[10px] text-muted-foreground">
            Engagement = interested + ticket clicks, over unique viewers
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={download} disabled={!sorted.length}>
          <Download className="w-3.5 h-3.5 mr-1.5" />
          CSV
        </Button>
      </div>

      {!sorted.length ? (
        <p className="px-4 pb-5 text-sm text-muted-foreground">
          No event activity in this window yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-border/50">
                {COLUMNS.map((column) => (
                  <th
                    key={column.id}
                    className={cn(
                      "px-3 py-2 text-[10px] uppercase tracking-wide text-muted-foreground font-medium whitespace-nowrap",
                      column.numeric ? "text-right" : "text-left"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(column.id)}
                      className={cn(
                        "inline-flex items-center gap-1 hover:text-foreground",
                        sort.id === column.id && "text-foreground"
                      )}
                    >
                      {column.label}
                      {column.numeric && <ArrowUpDown className="w-2.5 h-2.5 opacity-60" />}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr key={row.event_id} className="border-b border-border/30 last:border-0">
                  <td className="px-3 py-2 min-w-[180px]">
                    <p className="font-medium truncate max-w-[220px]">{row.title}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {row.date ? eventDateShort(row.date) : "No date"}
                      {row.venue ? ` · ${row.venue}` : ""}
                    </p>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.views}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.unique_viewers}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-primary">{row.interest_unique}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.interest_clicks}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.ticket_clicks}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.crews}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.crew_joins}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.engagement_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}