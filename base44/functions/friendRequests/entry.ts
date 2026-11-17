import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { activeSuspension, characterOf, displayName } from '../../shared/crewAccess.ts';
import { notifyUsers } from '../../shared/notifications.ts';

// Friend requests, server side.
//
// The requester's name and avatar come from the signed-in account here, never from
// the request body, so a request cannot be sent while wearing someone else's name.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = typeof body?.action === 'string' ? body.action : 'send';

    // New outreach is closed while a suspension or ban is on file. Answering a request
    // someone already sent you stays available.
    if (action !== 'respond' && (await activeSuspension(base44, user.id))) {
      return Response.json(
        { error: 'Your account is suspended, so you cannot send friend requests right now' },
        { status: 403 }
      );
    }

    // Answering is a backend decision too: only the person who was asked can
    // accept or decline, and the other side is told from here rather than by the
    // browser. 'accepted' is what makes the two friends.
    if (action === 'respond') {
      const requestId = typeof body?.request_id === 'string' ? body.request_id.trim().slice(0, 60) : '';
      const status = body?.status === 'accepted' || body?.status === 'declined' ? body.status : '';
      if (!requestId || !status) {
        return Response.json({ error: 'request_id and status are required' }, { status: 400 });
      }
      const request = await base44.asServiceRole.entities.FriendRequest.get(requestId).catch((e) =>
        e && e.status === 404 ? null : Promise.reject(e)
      );
      if (!request) return Response.json({ error: 'Request not found' }, { status: 404 });
      if (request.recipient_id !== user.id && user.role !== 'admin') {
        return Response.json({ error: 'Only the person who was asked can answer' }, { status: 403 });
      }
      if (request.status === status) return Response.json({ request, already_answered: true });

      const saved = await base44.asServiceRole.entities.FriendRequest.update(requestId, { status });

      if (status === 'accepted') {
        await notifyUsers(base44, {
          recipients: [request.requester_id || request.created_by_id],
          type: 'friend_accepted',
          title: 'Friend request accepted',
          body: `${displayName(user)} is now on your friends list`,
          link: '/profile',
          actor: { id: user.id, name: displayName(user), avatar: characterOf(user) },
          dedupe_key: `friend-accepted:${requestId}`,
        });
      }

      return Response.json({ request: saved });
    }

    const recipientId = typeof body?.recipient_id === 'string' ? body.recipient_id.trim().slice(0, 60) : '';
    if (!recipientId) return Response.json({ error: 'recipient_id is required' }, { status: 400 });
    if (recipientId === user.id) return Response.json({ error: 'You cannot add yourself' }, { status: 400 });

    const recipient = await base44.asServiceRole.entities.User.get(recipientId).catch(() => null);
    if (!recipient) return Response.json({ error: 'That person could not be found' }, { status: 404 });

    // One request per pair, in either direction, so the list never fills with repeats.
    const existing = await base44.asServiceRole.entities.FriendRequest.filter(
      {
        $or: [
          { $and: [{ requester_id: user.id }, { recipient_id: recipientId }] },
          { $and: [{ requester_id: recipientId }, { recipient_id: user.id }] },
        ],
      },
      { sort: '-created_date', limit: 10 }
    );
    const prior = (existing.items || [])[0];
    if (prior) return Response.json({ request: prior, existing: true });

    const context = typeof body?.context === 'string' ? body.context.trim().slice(0, 120) : '';
    const request = await base44.asServiceRole.entities.FriendRequest.create({
      requester_id: user.id,
      recipient_id: recipientId,
      recipient_name: displayName(recipient),
      requester_name: displayName(user),
      requester_avatar: characterOf(user),
      status: 'pending',
      context,
      created_by_id: user.id,
    });

    await notifyUsers(base44, {
      recipients: [recipientId],
      type: 'friend_request',
      title: 'New friend request',
      body: `${displayName(user)} wants to stay friends`,
      link: '/profile',
      actor: { id: user.id, name: displayName(user), avatar: characterOf(user) },
      dedupe_key: `friend-request:${request.id}`,
    });

    return Response.json({ request });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}