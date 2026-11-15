import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";

const METRICS = [
  { id: "views", label: "Event views", color: "#d946ef" },
  { id: "interests", label: "Interests", color: "#22d3ee" },
  { id: "active_users", label: "Active users", color: "#a3e635" },
  { id: "signups", label: "Sign-ups", color: "#fb923c" },
];

const tooltipStyle = {
  background: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 12,
  color: "hsl(var(--foreground))",
  fontSize: 12,
};

// Daily trend for the selected window. One metric at a time keeps the axis
// readable on a phone, where four lines would overlap.
export default function ActivityTrendChart({ series = [] }) {
  const [metric, setMetric] = useState("views");
  const active = METRICS.find((m) => m.id === metric) || METRICS[0];

  const data = series.map((row) => ({
    ...row,
    short: row.date?.slice(5) || "",
  }));

  return (
    <div className="rounded-2xl bg-card border border-border/50 p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-heading text-sm font-bold">Activity over time</h2>
        <span className="text-[10px] text-muted-foreground">per day</span>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3">
        {METRICS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMetric(item.id)}
            className={cn(
              "px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors",
              metric === item.id
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="h-56 -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="short"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={false}
              width={34}
              allowDecimals={false}
            />
            <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "hsl(var(--muted-foreground))" }} />
            <Line
              type="monotone"
              dataKey={active.id}
              name={active.label}
              stroke={active.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}