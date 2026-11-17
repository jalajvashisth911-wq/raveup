import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

/**
 * A native-friendly filter picker built on the Vaul drawer.
 * Replaces native <select> filters so they feel right on mobile.
 */
// `containerRef` keeps the sheet inside a dialog's content when the picker is used
// inside one, so the open dialog can't swallow its taps.
export default function FilterDrawer({
  label,
  value,
  options,
  onChange,
  icon: Icon,
  disabled = false,
  containerRef,
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  const display = selected ? selected.label : label;

  const handleSelect = (v) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      shouldScaleBackground={!containerRef}
      container={containerRef?.current || undefined}
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className={cn(
          "flex items-center gap-1.5 min-h-[44px] w-full px-3 rounded-md border border-input bg-card text-sm text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
          disabled && "opacity-60"
        )}
      >
        {Icon && <Icon className="w-4 h-4 text-primary shrink-0" />}
        <span className={cn("flex-1 truncate", !selected && "text-muted-foreground")}>{display}</span>
        <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>
      <DrawerContent className="max-h-[70vh]">
        <DrawerHeader className="text-left pb-2">
          <DrawerTitle>{label}</DrawerTitle>
        </DrawerHeader>
        <div className="overflow-y-auto px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {options.map((o) => {
            const active = o.value === value;
            return (
              <button
                key={o.value || "all"}
                type="button"
                onClick={() => handleSelect(o.value)}
                className={cn(
                  "w-full flex items-center justify-between px-3 min-h-[44px] py-3 rounded-xl text-sm text-left transition-colors",
                  active ? "bg-primary/10 text-primary" : "hover:bg-secondary text-foreground"
                )}
              >
                <span className="truncate">{o.label}</span>
                {active && <Check className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </DrawerContent>
    </Drawer>
  );
}