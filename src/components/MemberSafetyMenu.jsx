import { useState } from "react";
import { MoreVertical, Flag, Ban, UserMinus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ReportUserDialog from "@/components/ReportUserDialog";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { clearLastKnownMember } from "@/lib/lastKnown";

export default function MemberSafetyMenu({ member, crewId, onRemove }) {
  const { toast } = useToast();
  const [reportOpen, setReportOpen] = useState(false);

  const block = async () => {
    try {
      await base44.entities.Block.create({
        blocked_user_id: member.id,
        blocked_user_name: member.name,
      });
      // Blocking also drops the spot they last shared on this phone, so they do
      // not stay reachable through the offline copy.
      clearLastKnownMember(crewId, member.id);
      toast({
        title: `${member.name} blocked`,
        description: "Their messages in crew chat are hidden from you. Manage blocks in the Safety Center.",
      });
    } catch (e) {
      toast({ title: "Could not block", description: e.message, variant: "destructive" });
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Safety options for ${member.name}`}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setReportOpen(true)}>
            <Flag />
            Report
          </DropdownMenuItem>
          <DropdownMenuItem onClick={block}>
            <Ban />
            Block
          </DropdownMenuItem>
          {onRemove && (
            <DropdownMenuItem
              onClick={onRemove}
              className="text-destructive focus:text-destructive"
            >
              <UserMinus />
              Remove from crew
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ReportUserDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        reportedUser={member}
        context="crew"
      />
    </>
  );
}