import { cn } from "@/lib/utils";

const TONES = {
  on: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  off: "bg-secondary/70 text-muted-foreground border-border/60",
  warn: "bg-amber-500/15 text-amber-200 border-amber-500/40",
  bad: "bg-destructive/15 text-red-300 border-destructive/40",
};

export default function CompassStatusChip({ tone = "off", children }) {
  return (
    <span
      className={cn(
        "px-2 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wider whitespace-nowrap",
        TONES[tone]
      )}
    >
      {children}
    </span>
  );
}