import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Users, Crown, Check, X, LogOut, Trash2, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/UserAvatar";
import CrewChat from "@/components/CrewChat";
import MemberSafetyMenu from "@/components/MemberSafetyMenu";
import FriendRequestButton from "@/components/FriendRequestButton";
import { loadFriendLinks, respondToFriendRequest, sendFriendRequest } from "@/lib/friends";
import { removeCrewMember } from "@/lib/crewMembers";
import CrewLockBanner from "@/components/CrewLockBanner";
import VerifiedBadge from "@/components/VerifiedBadge";
import { isCrewLocked } from "@/lib/crewLock";
import { getVerifiedUserIds } from "@/lib/safety";
import { useAvatars } from "@/lib/avatars";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function CrewDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, suspension } = useAuth();
  const { toast } = useToast();
  const [crew, setCrew] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [verifiedIds, setVerifiedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [links, setLinks] = useState({ state: {}, incoming: [], friends: [] });
  const [friendBusyId, setFriendBusyId] = useState(null);

  const memberIds = crew?.member_ids || [];
  const avatars = useAvatars(memberIds);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const c = await base44.entities.Crew.get(id);
      setCrew(c);
      const memRes = await base44.entities.CrewMembership.filter({ crew_id: id }, { limit: 50 });
      setMemberships(memRes.items);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (crew?.member_ids?.length) {
      getVerifiedUserIds(crew.member_ids).then(setVerifiedIds).catch(() => {});
    }
  }, [crew?.id, crew?.member_ids]);

  useEffect(() => {
    if (!user?.id) return;
    loadFriendLinks(user.id).then(setLinks).catch(() => {});
  }, [user?.id]);

  const addFriend = async (mem) => {
    setFriendBusyId(mem.id);
    try {
      await sendFriendRequest({ user, member: mem, crew });
      setLinks((prev) => ({ ...prev, state: { ...prev.state, [mem.created_by_id]: "outgoing" } }));
      toast({ title: `Friend request sent to ${mem.user_name || "them"}` });
    } catch (e) {
      toast({ title: "Could not send the request", variant: "destructive" });
    } finally {
      setFriendBusyId(null);
    }
  };

  const acceptFriend = async (mem) => {
    const request = links.incoming.find((r) => r.created_by_id === mem.created_by_id);
    if (!request) return;
    setFriendBusyId(mem.id);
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
      setFriendBusyId(null);
    }
  };

  const handleRemoveMember = async (mem) => {
    try {
      await removeCrewMember({
        crew,
        membership: mem,
        memberUserId: mem.created_by_id,
        memberName: mem.user_name,
      });
      toast({ title: `${mem.user_name || "Member"} removed` });
      loadData();
    } catch (e) {
      toast({ title: "Failed to remove member", description: e.message, variant: "destructive" });
    }
  };

  const isMember = crew?.member_ids?.includes(user?.id);
  const isLeader = crew?.leader_id === user?.id;
  const myMembership = memberships.find((m) => m.created_by_id === user?.id);
  const acceptedMembers = memberships.filter((m) => m.status === "accepted");
  const pendingMembers = memberships.filter((m) => m.status === "pending");
  const crewLocked = isCrewLocked(crew?.event_date);
  // The avatar each member chose, carried on their membership so every member
  // listing and the chat show the same character.
  const memberAvatars = Object.fromEntries(
    memberships.filter((m) => m.user_avatar).map((m) => [m.created_by_id, m.user_avatar])
  );

  const handleJoin = async () => {
    if (suspension) {
      toast({
        title: "You can't join a crew right now",
        description: "Your account is suspended. See your profile for details and to request a review.",
        variant: "destructive",
      });
      return;
    }
    try {
      const existing = await base44.entities.CrewMembership.filter(
        { created_by_id: user.id, event_id: crew.event_id, status: { $in: ["pending", "accepted"] } },
        { limit: 1 }
      );
      if (existing.items?.length > 0) {
        toast({ title: "You're already in a crew for this event", description: "You can only join one crew per event.", variant: "destructive" });
        return;
      }
      await base44.entities.CrewMembership.create({
        crew_id: crew.id,
        crew_name: crew.name,
        event_id: crew.event_id,
        event_title: crew.event_title,
        event_image_url: crew.event_image_url,
        user_name: getDisplayName(user),
        user_avatar: user?.data?.character_avatar || null,
        status: "pending",
        role: "member",
        going_as: "looking-for-crew",
        crew_leader_id: crew.leader_id,
      });
      toast({ title: "Request sent! 🎉", description: "The crew leader will review your request." });
      loadData();
    } catch (e) {
      toast({ title: "Failed to join", description: e.message, variant: "destructive" });
    }
  };

  const handleAccept = async (mem) => {
    try {
      await base44.entities.CrewMembership.update(mem.id, { status: "accepted" });
      const newMemberIds = [...(crew.member_ids || []), mem.created_by_id];
      await base44.entities.Crew.update(crew.id, { member_ids: newMemberIds });
      await base44.entities.ChatMessage.create({
        crew_id: crew.id,
        type: "system",
        text: `${mem.user_name} joined the crew! 🎉`,
        members: newMemberIds,
      });
      toast({ title: "Member accepted! 🎉" });
      loadData();
    } catch (e) {
      toast({ title: "Failed to accept", description: e.message, variant: "destructive" });
    }
  };

  const handleDecline = async (mem) => {
    try {
      await base44.entities.CrewMembership.update(mem.id, { status: "declined" });
      toast({ title: "Request declined" });
      loadData();
    } catch (e) {
      toast({ title: "Failed to decline", description: e.message, variant: "destructive" });
    }
  };

  const handleLeave = async () => {
    try {
      // Leaving stops location sharing at the same moment: the position record goes
      // with the membership, so the crew cannot keep following someone who left.
      await base44.entities.CrewLocation.deleteMany({ crew_id: crew.id, created_by_id: user.id }).catch(() => {});
      await base44.entities.CrewMembership.delete(myMembership.id);
      const newMemberIds = (crew.member_ids || []).filter((uid) => uid !== user.id);
      await base44.entities.Crew.update(crew.id, { member_ids: newMemberIds });
      toast({ title: "You left the crew" });
      navigate("/crew");
    } catch (e) {
      toast({ title: "Failed to leave", description: e.message, variant: "destructive" });
    }
  };

  const handleDisband = async () => {
    try {
      await base44.entities.CrewMembership.deleteMany({ crew_id: crew.id });
      await base44.entities.Crew.delete(crew.id);
      toast({ title: "Crew disbanded" });
      navigate("/crew");
    } catch (e) {
      toast({ title: "Failed to disband", description: e.message, variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!crew) {
    return <div className="text-center py-24 text-muted-foreground">Crew not found.</div>;
  }

  return (
    <div className="px-3 pt-12 pb-6">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back
      </button>

      {/* Crew Header */}
      <div className="mb-5">
        <h1 className="font-heading text-2xl font-bold">{crew.name}</h1>
        <p className="text-sm text-muted-foreground mt-1">{crew.event_title}</p>
        {crew.event_date && (
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {format(new Date(crew.event_date), "EEE, MMM d")}
          </p>
        )}
        {crew.description && (
          <p className="text-sm text-muted-foreground mt-3">{crew.description}</p>
        )}
        <div className="flex items-center gap-3 mt-3 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium">{crew.vibe}</span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Users className="w-3.5 h-3.5" />
            {crew.member_ids?.length || 0}/{crew.max_members} members
          </span>
        </div>
      </div>

      {/* Not a member */}
      {!isMember && !myMembership && (
        <div className="py-8 text-center rounded-2xl bg-card border border-border/50">
          <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">Want to join this crew?</p>
          {crewLocked ? (
            <div className="px-4">
              <CrewLockBanner eventDate={crew.event_date} className="text-left" />
            </div>
          ) : (
            <Button onClick={handleJoin} className="gradient-primary text-white border-0">
              Request to Join
            </Button>
          )}
        </div>
      )}

      {/* Pending */}
      {myMembership?.status === "pending" && (
        <div className="py-8 text-center rounded-2xl bg-card border border-accent/30">
          <Clock className="w-10 h-10 text-accent mx-auto mb-3" />
          <p className="text-sm font-medium">Request sent</p>
          <p className="text-xs text-muted-foreground mt-1">Waiting for the crew leader to approve</p>
        </div>
      )}

      {/* Member view */}
      {isMember && (
        <>
          {/* Members */}
          <div className="mb-5">
            <h2 className="font-heading text-lg font-bold mb-3">Members</h2>
            <div className="space-y-2">
              {acceptedMembers.map((mem) => (
                <div key={mem.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border/50">
                  <UserAvatar
                    name={mem.user_name}
                    avatar_url={avatars[mem.created_by_id]}
                    characterId={mem.user_avatar}
                    size="md"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate flex items-center gap-1">
                      {mem.user_name}
                      {verifiedIds.has(mem.created_by_id) && <VerifiedBadge label="Email verified" />}
                    </p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {mem.going_as?.replace("-", " ")}
                    </p>
                  </div>
                  {mem.role === "leader" && (
                    <Crown className="w-4 h-4 text-yellow-500" />
                  )}
                  {mem.created_by_id !== user?.id && (
                    <FriendRequestButton
                      state={links.state[mem.created_by_id]}
                      busy={friendBusyId === mem.id}
                      onAdd={() => addFriend(mem)}
                      onAccept={() => acceptFriend(mem)}
                    />
                  )}
                  {mem.created_by_id !== user?.id && (
                    <MemberSafetyMenu
                      member={{ id: mem.created_by_id, name: mem.user_name }}
                      onRemove={isLeader ? () => handleRemoveMember(mem) : undefined}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Leader: Pending requests */}
          {isLeader && pendingMembers.length > 0 && (
            <div className="mb-5">
              <h2 className="font-heading text-lg font-bold mb-3">Pending Requests</h2>
              <div className="space-y-2">
                {pendingMembers.map((mem) => (
                  <div key={mem.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border/50">
                    <UserAvatar name={mem.user_name} size="md" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{mem.user_name}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {mem.going_as?.replace("-", " ")}
                      </p>
                    </div>
                    <button
                      onClick={() => handleAccept(mem)}
                      className="p-2 rounded-lg bg-primary/20 text-primary hover:bg-primary/30"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDecline(mem)}
                      className="p-2 rounded-lg bg-destructive/20 text-destructive hover:bg-destructive/30"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Chat */}
          <div className="mb-5">
            <h2 className="font-heading text-lg font-bold mb-3">Crew Chat</h2>
            <CrewChat crew={crew} user={user} memberAvatars={memberAvatars} />
          </div>

          {/* Map Link — opens this crew's specific event floor plan/map */}
          <Link to={`/events/${crew.event_id}/map?crew=${crew.id}`}>
            <Button className="w-full mb-3 gradient-primary text-white border-0">
              <MapPin className="w-4 h-4 mr-2" />
              Meetup &amp; Event Map
            </Button>
          </Link>

          {/* Leave / Disband */}
          {isLeader ? (
            <Button
              onClick={handleDisband}
              variant="ghost"
              className="w-full text-destructive hover:text-destructive"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Disband Crew
            </Button>
          ) : (
            <Button
              onClick={handleLeave}
              variant="ghost"
              className="w-full text-destructive hover:text-destructive"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Leave Crew
            </Button>
          )}
        </>
      )}
    </div>
  );
}