import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  activeSuspension,
  characterOf,
  displayName,
  getCrew,
  isChatClosed,
  isCrewMember,
  memberIdsOf,
} from '../../shared/crewAccess.ts';
import { notifyUsers } from '../../shared/notifications.ts';

// The only way a crew chat message is created.
//
// Membership is read from the crew record on the server, and the message's own
// member list is written from that same record, so a message can never be posted
// into a crew the sender is not in and can never be shown to people the crew does
// not contain. The sender's name and avatar come from their account, not the page.
//
// Images are uploaded by this function too. A message never stores a storage
// location named by the browser, so a member cannot point the crew at a private
// file that is not theirs: the only images that can appear in a chat are the bytes
// the sender just posted.

const MAX_TEXT = 1000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = /^image\/(png|jpe?g|webp|gif)$/;

// A meetup message is one short sentence about where someone is standing, so it
// gets its own small limit and is rebuilt here rather than trusted as written.
const MAX_MEETUP = 160;
const MEETUP_HEADER = '📍 MEETUP LOCATION';

function fail(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

// Everything the browser sends is reduced to one clean sentence: no line breaks,
// no control characters, no repeated spacing, and no header of its own.
function cleanMeetup(input: string): string {
  return input
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/^📍\s*(MEETUP LOCATION)?\s*/i, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*come meet me here[.!]*\s*$/i, '')
    .trim();
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return fail('Unauthorized', 401);

    // A suspension or ban on file stops posting here on the server, so staying in a
    // crew you already belong to is not a way around it.
    if (await activeSuspension(base44, user.id)) {
      return fail('Your account is suspended, so you cannot post in crew chat right now', 403);
    }

    const isUpload = String(req.headers.get('content-type') || '').includes('multipart/form-data');

    let action = 'send';
    let crewId = '';
    let text = '';
    let imageType: any = '';
    let wantsMeetup = false;
    let file: File | null = null;

    if (isUpload) {
      const form = await req.formData().catch(() => null);
      if (!form) return fail('That upload could not be read', 400);
      action = String(form.get('action') || 'send');
      crewId = String(form.get('crew_id') || '');
      text = typeof form.get('text') === 'string' ? String(form.get('text')).trim() : '';
      const posted = form.get('file');
      if (posted instanceof File) {
        file = posted;
        imageType = posted.type;
      }
    } else {
      const body = await req.json().catch(() => ({}));
      action = String(body?.action || 'send');
      crewId = String(body?.crew_id || '');
      text = typeof body?.text === 'string' ? body.text.trim() : '';
      wantsMeetup = body?.type === 'meetup';
      // An image can only arrive as an upload this function performs itself.
      if (body?.type === 'image' || body?.image_uri) {
        return fail('Post the image with the message', 400);
      }
    }

    if (action !== 'send') return fail('Unknown action', 400);

    const crew = await getCrew(base44, crewId);
    if (!crew) return fail('Crew not found', 404);
    if (!isCrewMember(crew, user.id)) return fail('You are not a member of this crew', 403);
    if (isChatClosed(crew.event_date)) return fail('This crew chat has closed', 400);

    const type = file ? 'image' : wantsMeetup ? 'meetup' : 'text';

    if (type === 'text' && !text) return fail('A message needs some text', 400);
    if (type === 'text' && text.length > MAX_TEXT) return fail(`Messages are limited to ${MAX_TEXT} characters`, 400);

    // Meetup messages are stored in one fixed shape, so every crew sees the same
    // "MEET HERE" card whatever the browser sent.
    let meetupText = '';
    if (type === 'meetup') {
      meetupText = cleanMeetup(text);
      if (!meetupText) return fail('Pick a spot or describe where you are', 400);
      if (meetupText.length > MAX_MEETUP) {
        return fail(`Meetup points are limited to ${MAX_MEETUP} characters`, 400);
      }
    }

    let imageUri = '';
    if (type === 'image' && file) {
      if (!IMAGE_TYPES.test(String(imageType || ''))) {
        return fail('Only PNG, JPG, WEBP or GIF images can be shared', 400);
      }
      if (file.size > MAX_IMAGE_BYTES) return fail('Images must be 8 MB or smaller', 400);
      const uploaded = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
      imageUri = uploaded?.file_uri || '';
      if (!imageUri) return fail('That image could not be saved', 500);
    }

    const members = memberIdsOf(crew);
    const message = await base44.asServiceRole.entities.ChatMessage.create({
      crew_id: crew.id,
      type,
      text: type === 'meetup' ? `${MEETUP_HEADER}\n${meetupText} Come meet me here!` : type === 'text' ? text : '',
      image_uri: imageUri,
      user_name: displayName(user),
      user_avatar: characterOf(user),
      members,
      user_id: user.id,
      created_by_id: user.id,
    });

    // The rest of the crew is told, from the member list this function just read.
    // The body names the sender only: chat content never leaves the crew, so a
    // lock screen cannot show a message before it is opened. One notification per
    // crew per ten minutes keeps a fast chat from flooding the bell.
    const window = new Date().toISOString().slice(0, 15);
    await notifyUsers(base44, {
      recipients: members,
      type: 'crew_message',
      title: crew.name || 'Crew chat',
      body:
        type === 'image'
          ? `${displayName(user)} shared a photo`
          : type === 'meetup'
          ? `${displayName(user)} shared a meetup point`
          : `${displayName(user)} sent a message`,
      link: `/crew/${crew.id}`,
      crew_id: crew.id,
      event_id: crew.event_id || '',
      actor: { id: user.id, name: displayName(user), avatar: characterOf(user) },
      dedupe_key: `crew-message:${crew.id}:${window}`,
    });

    return Response.json({ message });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}