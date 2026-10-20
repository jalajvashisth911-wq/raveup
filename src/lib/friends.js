import { base44 } from "@/api/base44Client";
import { getDisplayName } from "@/lib/userUtils";

// Friendships are their own records, not part of a crew, so a connection made in a
// crew survives that crew being deleted after the event.
// Per person: "friends", "outgoing" (you asked), "incoming" (they asked), or absent.
export async function loadFriendLinks(userId) {
  if (!userId) return { state: {}, incoming: [], friends: [] };
  const { items } = await base44.entities.FriendRequest.filter(
    { $or: [{ created_by_id: userId }, { recipient_id: userId }] },
    { limit: 500 }
  );

  const state = {};
  const incoming = [];
  const friends = [];
  for (const req of items) {
    const sentByMe = req.created_by_id === userId;
    const otherId = sentByMe ? req.recipient_id : req.created_by_id;
    if (!otherId) continue;

    if (req.status === "accepted") {
      state[otherId] = "friends";
      friends.push({
        id: otherId,
        name: (sentByMe ? req.recipient_name : req.requester_name) || "Raver",
        avatar: sentByMe ? null : req.requester_avatar,
      });
    } else if (req.status === "pending" && state[otherId] !== "friends") {
      state[otherId] = sentByMe ? "outgoing" : "incoming";
      if (!sentByMe) incoming.push(req);
    }
  }
  return { state, incoming, friends };
}

export async function sendFriendRequest({ user, member, crew }) {
  return base44.entities.FriendRequest.create({
    recipient_id: member.created_by_id,
    recipient_name: member.user_name || "Raver",
    requester_name: getDisplayName(user),
    requester_avatar: user?.data?.character_avatar || null,
    status: "pending",
    context: crew ? `${crew.name} · ${crew.event_title || "crew"}` : "",
  });
}

export async function respondToFriendRequest(requestId, status) {
  return base44.entities.FriendRequest.update(requestId, { status });
}