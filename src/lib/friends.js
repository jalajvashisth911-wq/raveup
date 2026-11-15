import { base44 } from "@/api/base44Client";

// Friendships are their own records, not part of a crew, so a connection made in a
// crew survives that crew being deleted after the event.
// Per person: "friends", "outgoing" (you asked), "incoming" (they asked), or absent.
export async function loadFriendLinks(userId) {
  if (!userId) return { state: {}, incoming: [], friends: [] };
  const { items } = await base44.entities.FriendRequest.filter(
    {
      $or: [
        { requester_id: userId },
        { created_by_id: userId },
        { recipient_id: userId },
      ],
    },
    { limit: 500 }
  );

  // Requests made by a function carry the sender in requester_id; older ones
  // still carry them in created_by_id.
  const requesterOf = (req) => req.requester_id || req.created_by_id;

  const state = {};
  const incoming = [];
  const friends = [];
  for (const req of items) {
    const sentByMe = requesterOf(req) === userId;
    const otherId = sentByMe ? req.recipient_id : requesterOf(req);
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

// The sender's name and avatar are set by the server from the signed-in account, so a
// request can never arrive under someone else's name.
export async function sendFriendRequest({ member, crew }) {
  const { data } = await base44.functions.invoke("friendRequests", {
    recipient_id: member.user_id || member.created_by_id,
    context: crew ? `${crew.name} · ${crew.event_title || "crew"}` : "",
  });
  return data.request;
}

// Answered on the server so the person who asked is notified from a verified
// event, and so only the person who was asked can accept or decline.
export async function respondToFriendRequest(requestId, status) {
  const { data } = await base44.functions.invoke("friendRequests", {
    action: "respond",
    request_id: requestId,
    status,
  });
  if (data?.error) throw new Error(data.error);
  return data.request;
}