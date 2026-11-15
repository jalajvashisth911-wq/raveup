import { useState, useEffect } from "react";
import { Users, Crown, ChevronDown } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import FriendRequestButton from "@/components/FriendRequestButton";
import MemberSafetyMenu from "@/components/MemberSafetyMenu";
import { removeCrewMember } from "@/lib/crewMembers";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { loadFriendLinks, sendFriendRequest, respondToFriendRequest } from "@/lib/friends";
import { cn } from "@/lib/utils";

export default function CrewMembersDropdown({ crew, user, avatars = {}, verifiedIds = new Set() }) {
  const [open, setOpen] = useState(false);
  const [memberships, setMemberships] = useState([]);
  const [links, setLinks] = useState({ state: {}, incoming: [], friends: [] });
  const [linksLoaded, setLinksLoaded] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    base44.functions
      .invoke("crewRoster", { crew_id: crew.id })
      .then(({ data }) => setMemberships(data?.members || []))
      .catch(() => {});
  }, [crew.id]);

  useEffect(() => {
    if (!open || !user?.id) return;
    setLinksLoaded(false);
    loadFriendLinks(user.id)
      .then((data) => {
        setLinks(data);
        setLinksLoaded(true);
      })
      .catch(() => setLinksLoaded(true));
  }, [open, user?.id]);

  const count = memberships.length || crew.member_ids?.length || 0;
  const isLeader = crew.leader_id === user?.id;

  const removeMember = async (mem) => {
    try {
      await removeCrewMember({
        crew,
        membership: mem,
        memberUserId: mem.created_by_id,
        memberName: mem.user_name,
      });
      setMemberships((prev) => prev.filter((m) => m.id !== mem.id));
      toast({ title: `${mem.user_name || "Member"} removed` });
    } catch (e) {
      toast({ title: "Failed to remove member", description: e.message, variant: "destructive" });
    }
  };

  const addFriend = async (mem) => {
    setBusyId(mem.id);
    try {
      await sendFriendRequest({ user, member: mem, crew });
      setLinks((prev) => ({ ...prev, state: { ...prev.state, [mem.created_by_id]: "outgoing" } }));
      toast({ title: `Friend request sent to ${mem.user_name || "them"}` });
    } catch (e) {
      toast({ title: "Could not send the request", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const acceptFriend = async (mem) => {
    const request = links.incoming.find(
      (r) => (r.requester_id || r.created_by_id) === mem.created_by_id
    );
    if (!request) return;
    setBusyId(mem.id);
    try {
      await respondToFriendRequest(request.id, "accepted");
      setLinks((prev) => ({
        ...prev,
        state: { ...prev.state, [mem.created_by_id]: "friends" },
        incoming: prev.incoming.filter((r) => r.id !== request.id),
      }));
      toast({ title: `You and ${mem.user_name || "they"} are now friends` });
    } catch (e) {
      toast({ title: "Could not accept the request", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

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
                  {linksLoaded && mem.created_by_id !== user?.id && (
                    <FriendRequestButton
                      state={links.state[mem.created_by_id]}
                      busy={busyId === mem.id}
                      onAdd={() => addFriend(mem)}
                      onAccept={() => acceptFriend(mem)}
                    />
                  )}
                  {isLeader && mem.created_by_id !== user?.id && (
                    <MemberSafetyMenu
                      member={{ id: mem.created_by_id, name: mem.user_name }}
                      crewId={crew?.id}
                      onRemove={() => removeMember(mem)}
                    />
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}