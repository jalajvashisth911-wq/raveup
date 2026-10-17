import { useState, useEffect } from "react";
import { Users, Crown, ChevronDown } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

export default function CrewMembersDropdown({ crew, user, avatars = {}, verifiedIds = new Set() }) {
  const [open, setOpen] = useState(false);
  const [memberships, setMemberships] = useState([]);

  useEffect(() => {
    base44.entities.CrewMembership
      .filter({ crew_id: crew.id, status: "accepted" }, { limit: 50 })
      .then((res) => setMemberships(res.items))
      .catch(() => {});
  }, [crew.id]);

  const count = memberships.length || crew.member_ids?.length || 0;

  return (
    <div className="relative mb-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-secondary/60 border border-border/50 text-sm hover:bg-secondary transition-colors"
      >
        <Users className="w-4 h-4 text-primary shrink-0" />
        <span className="font-medium">Members</span>
        <span className="text-muted-foreground">{count}</span>
        <ChevronDown className={cn("w-4 h-4 ml-auto text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 right-0 top-full mt-2 z-20 rounded-2xl bg-popover border border-border/60 shadow-2xl max-h-72 overflow-y-auto p-1.5">
            {memberships.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No members yet.</p>
            ) : (
              memberships.map((mem) => (
                <div key={mem.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-secondary">
                  <UserAvatar
                    name={mem.user_name}
                    avatar_url={avatars[mem.created_by_id]}
                    characterId={mem.user_avatar}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate flex items-center gap-1">
                      {mem.user_name || "Unknown"}
                      {mem.created_by_id === user?.id && (
                        <span className="text-[10px] text-muted-foreground">(you)</span>
                      )}
                      {verifiedIds.has(mem.created_by_id) && <VerifiedBadge label="Email verified" />}
                    </p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {mem.going_as?.replace(/-/g, " ") || "crew member"}
                    </p>
                  </div>
                  {mem.role === "leader" && <Crown className="w-4 h-4 text-yellow-500 shrink-0" />}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}