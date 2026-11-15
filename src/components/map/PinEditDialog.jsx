import { useEffect, useState } from "react";
import { Move, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VENUE_CATEGORIES } from "@/components/map/venueIcons";
import { cn } from "@/lib/utils";

// Rename, recategorise, move or delete a pin the crew already dropped.
export default function PinEditDialog({ pin, onClose, onSave, onMove, onDelete }) {
  const [label, setLabel] = useState("");
  const [type, setType] = useState("meeting");

  useEffect(() => {
    if (!pin) return;
    setLabel(pin.label || "");
    setType(pin.type || "meeting");
  }, [pin]);

  return (
    <Dialog open={!!pin} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit pin</DialogTitle>
          <DialogDescription>Your crew sees these changes straight away.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5">
          {VENUE_CATEGORIES.map((category) => (
            <button
              key={category.key}
              type="button"
              onClick={() => setType(category.key)}
              className={cn(
                "px-2.5 py-1.5 rounded-full text-xs border flex items-center gap-1.5 transition-all",
                type === category.key
                  ? "border-primary/50 bg-primary/15 text-foreground"
                  : "border-border/50 bg-secondary text-muted-foreground"
              )}
            >
              <span>{category.emoji}</span>
              {category.label}
            </button>
          ))}
        </div>

        <Input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Label — e.g. Meet by the smoking area"
          maxLength={60}
        />

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={onDelete} className="text-destructive hover:text-destructive">
            <Trash2 className="w-4 h-4 mr-2" />
            Delete
          </Button>
          <Button variant="secondary" onClick={onMove}>
            <Move className="w-4 h-4 mr-2" />
            Move on map
          </Button>
          <Button onClick={() => onSave({ label: label.trim(), type })}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}