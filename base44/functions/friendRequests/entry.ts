import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { characterOf, displayName } from '../../shared/crewAccess.ts';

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

    return Response.json({ request });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}