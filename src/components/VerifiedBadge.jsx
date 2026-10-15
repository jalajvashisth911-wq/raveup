import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

// label: "Email verified" | "Phone verified" | null (defaults to "Verified")
export default function VerifiedBadge({ label = "Verified", className }) {
  return (
    <span
      title={label}
      aria-label={label}
      className={cn("inline-flex items-center text-accent shrink-0", className)}
    >
      <BadgeCheck className="w-3.5 h-3.5" />
    </span>
  );
}