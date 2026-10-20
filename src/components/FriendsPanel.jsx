import { useState, useEffect } from "react";
import { Check, X, Users } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import { useToast } from "@/components/ui/use-toast";
import { loadFriendLinks, respondToFriendRequest } from "@/lib/friends";

// Where the other side of a friend request is decided: requests sent from a crew
// chat are answered here, and the friends made in crews stay listed after those
// crews are deleted.
export default function FriendsPanel({ user }) {
  const [incoming, setIncoming] = useState([]);
  const [friends, setFriends] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const { toast } = useToast();

  const load = async () => {
    const { incoming: requests, friends: list } = await loadFriendLinks(user?.id);
    setIncoming(requests);
    setFriends(list);
  };

  useEffect(() => {
    if (user?.id) load();
  }, [user?.id]);

  const respond = async (request, status) => {
    setBusyId(request.id);
    try {
      await respondToFriendRequest(request.id, status);
      await load();
      toast({
        title:
          status === "accepted"
            ? `You and ${request.requester_name || "they"} are now friends`
            : "Friend request declined",
      });
    } catch (e) {
      toast({ title: "Could not update the request", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mb-6 p-4 rounded-2xl bg-card border border-border/50">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
        <Users className="w-3 h-3" />
        Friends{friends.length > 0 ? ` · ${friends.length}` : ""}
      </p>

      {incoming.length > 0 && (
        <div className="space-y-2 mb-3">
          {incoming.map((req) => (
            <div key={req.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-secondary/60">
              <UserAvatar name={req.requester_name} characterId={req.requester_avatar} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{req.requester_name || "Raver"}</p>
                <p className="text-xs text-muted-foreground truncate">
                  Wants to stay friends{req.context ? ` · ${req.context}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => respond(req, "accepted")}
                disabled={busyId === req.id}
                className="p-2 rounded-lg bg-accent/15 text-accent hover:bg-accent/25 disabled:opacity-50 shrink-0"
                aria-label="Accept friend request"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => respond(req, "declined")}
                disabled={busyId === req.id}
                className="p-2 rounded-lg bg-secondary text-muted-foreground hover:text-foreground disabled:opacity-50 shrink-0"
                aria-label="Decline friend request"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {friends.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No friends yet. In a crew chat, use Add on a member to stay in touch after that crew is deleted.
        </p>
      ) : (
        <div className="space-y-1.5">
          {friends.map((friend) => (
            <div key={friend.id} className="flex items-center gap-3 p-2 rounded-xl bg-secondary/60">
              <UserAvatar name={friend.name} characterId={friend.avatar} size="sm" />
              <span className="text-sm font-medium truncate">{friend.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}