import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { canSharePrivateFile, characterOf, displayName, getCrew, isAppPrivateUri, isChatClosed, isCrewMember, memberIdsOf } from '../../shared/crewAccess.ts';

// The only way a crew chat message is created.
//
// Membership is read from the crew record on the server, and the message's own
// member list is written from that same record, so a message can never be posted
// into a crew the sender is not in and can never be shown to people the crew does
// not contain. The sender's name and avatar come from their account, not the page.

const MAX_TEXT = 1000;

function fail(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const probe = await req.clone().json().catch(() => ({}));
    if (probe?.__probe) return Response.json({ probe: 'chat-v2' });
    const user = await base44.auth.me().catch(() => null);
    if (!user) return fail('Unauthorized', 401);

    const body = await req.json().catch(() => ({}));
    if (String(body?.action || 'send') !== 'send') return fail('Unknown action', 400);

    const crew = await getCrew(base44, String(body?.crew_id || ''));
    if (!crew) return fail('Crew not found', 404);
    if (!isCrewMember(crew, user.id)) return fail('You are not a member of this crew', 403);
    if (isChatClosed(crew.event_date)) return fail('This crew chat has closed', 400);

    const type = body?.type === 'image' ? 'image' : 'text';
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const imageUri = typeof body?.image_uri === 'string' ? body.image_uri.trim() : '';

    if (type === 'text' && !text) return fail('A message needs some text', 400);
    if (type === 'text' && text.length > MAX_TEXT) return fail(`Messages are limited to ${MAX_TEXT} characters`, 400);
    if (type === 'image' && !imageUri) return fail('An image message needs an image', 400);

    // The image must be a file uploaded to this app's own private storage, and it
    // must not be another member's hidden picture. Without this, a message could
    // point at any private file whose URI the sender happened to know, and every
    // crew member's browser would sign and display it.
    if (type === 'image') {
      if (!isAppPrivateUri(imageUri, secrets.get('BASE44_APP_ID'))) {
        return fail('That image is not one of your uploads', 400);
      }
      const shareable = await canSharePrivateFile(base44, imageUri, user.id);
      if (!shareable) return fail('That image is not yours to share', 403);
    }

    const members = memberIdsOf(crew);
    const message = await base44.asServiceRole.entities.ChatMessage.create({
      crew_id: crew.id,
      type,
      text: type === 'text' ? text : '',
      image_uri: type === 'image' ? imageUri : '',
      user_name: displayName(user),
      user_avatar: characterOf(user),
      members,
      user_id: user.id,
      created_by_id: user.id,
    });

    return Response.json({ message });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}