import { useState } from "react";
import { MoreVertical, Flag, Ban, UserMinus } from "lucide-react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import ReportUserDialog from "@/components/ReportUserDialog";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { clearLastKnownMember } from "@/lib/lastKnown";

// Safety options for one crew member, in a bottom sheet rather than a popover:
// every row is a 44px target within thumb reach on a phone.
export default function MemberSafetyMenu({ member, crewId, onRemove }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const close = () => setOpen(false);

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
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Safety options for ${member.name}`}
        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="max-h-[70vh]">
          <DrawerHeader className="text-left pb-2">
            <DrawerTitle>{member.name}</DrawerTitle>
          </DrawerHeader>
          <div className="px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => {
                close();
                setReportOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm text-left text-foreground hover:bg-secondary"
            >
              <Flag className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
              Report
            </button>
            <button
              type="button"
              onClick={() => {
                close();
                block();
              }}
              className="w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm text-left text-foreground hover:bg-secondary"
            >
              <Ban className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
              Block
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={() => {
                  close();
                  onRemove();
                }}
                className="w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm text-left text-destructive hover:bg-destructive/10"
              >
                <UserMinus className="w-4 h-4" aria-hidden="true" />
                Remove from crew
              </button>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      <ReportUserDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        reportedUser={member}
        context="crew"
      />
    </>
  );
}