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

// The only way a crew chat message or meetup point is created, changed or removed.
//
// Membership is read from the crew record on the server, and the message's own
// member list is written from that same record, so a message can never be posted
// into a crew the sender is not in and can never be shown to people the crew does
// not contain. The sender's name and avatar come from their account, not the page.
//
// Photos are uploaded by this function too. A message never stores a storage
// location named by the browser, so a member cannot point the crew at a private
// file that is not theirs: the only images that can appear in a chat are the bytes
// the sender just posted.
//
// A meetup point is a message of type "meetup": a short title, an optional
// description, an optional reference photo, and at most one position — either a
// spot on the event's own map image (x/y) or real coordinates on the venue's
// location map. Nothing here invents a position: a point without one is shared as
// text and photo only.

const MAX_TEXT = 1000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = /^image\/(png|jpe?g|webp|gif)$/;

const MAX_MEETUP_TITLE = 60;
const MAX_MEETUP = 160;
const MEETUP_HEADER = '📍 MEETUP LOCATION';
const MEETUP_CTA = 'Come meet me here!';

function fail(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

// Everything the browser sends is reduced to one clean line: no line breaks, no
// control characters, no repeated spacing, no header of its own and no duplicate
// sign-off.
function cleanLine(input: any): string {
  return String(input == null ? '' : input)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/^📍\s*(MEETUP LOCATION)?\s*/i, '')
    .replace(/\s*come meet me here[.!]*\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// A point on a map image: fractions of the image, 0 to 1.
function fraction(value: any): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1) return null;
  return Number(n.toFixed(4));
}

// A real coordinate. Anything outside the valid range is refused, never clamped
// to a place the member did not tap.
function degrees(value: any, limit: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > limit) return null;
  return Number(n.toFixed(5));
}

// The map image a point was dropped on, so the marker is only ever drawn on the
// map it actually belongs to.
function mapSource(value: any): string {
  const src = String(value == null ? '' : value).trim().slice(0, 500);
  return /^https:\/\//i.test(src) ? src : '';
}

async function savePhoto(base44: any, file: File) {
  if (!IMAGE_TYPES.test(String(file.type || ''))) {
    return { error: 'Only PNG, JPG, WEBP or GIF images can be shared' };
  }
  if (file.size > MAX_IMAGE_BYTES) return { error: 'Images must be 8 MB or smaller' };
  const uploaded = await base44.asServiceRole.integrations.Core.UploadPrivateFile({ file });
  const uri = uploaded?.file_uri || '';
  if (!uri) return { error: 'That image could not be saved' };
  return { uri };
}

type Fields = {
  action: string;
  crew_id: string;
  message_id: string;
  type: string;
  text: string;
  title: string;
  x: string;
  y: string;
  lat: string;
  lng: string;
  map_src: string;
  remove_photo: boolean;
};

function readFields(source: (key: string) => string): Fields {
  return {
    action: source('action') || 'send',
    crew_id: source('crew_id'),
    message_id: source('message_id'),
    type: source('type'),
    text: source('text'),
    title: source('title'),
    x: source('x'),
    y: source('y'),
    lat: source('lat'),
    lng: source('lng'),
    map_src: source('map_src'),
    remove_photo: source('remove_photo') === 'true',
  };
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

    let fields: Fields;
    let file: File | null = null;
    let rawText = '';

    if (isUpload) {
      const form = await req.formData().catch(() => null);
      if (!form) return fail('That upload could not be read', 400);
      fields = readFields((key) => {
        const value = form.get(key);
        return typeof value === 'string' ? value.trim() : '';
      });
      const posted = form.get('file');
      if (posted instanceof File) file = posted;
    } else {
      const body = await req.json().catch(() => ({}));
      fields = readFields((key) => {
        const value = body?.[key];
        return value === null || value === undefined ? '' : String(value).trim();
      });
      rawText = typeof body?.text === 'string' ? body.text.trim() : '';
      // An image can only arrive as an upload this function performs itself.
      if (body?.type === 'image' || body?.image_uri) {
        return fail('Post the image with the message', 400);
      }
    }

    const crew = await getCrew(base44, fields.crew_id);
    if (!crew) return fail('Crew not found', 404);
    if (!isCrewMember(crew, user.id)) return fail('You are not a member of this crew', 403);

    const action = fields.action || 'send';

    // Changing or removing a point someone already shared: only its author (or an
    // admin) may, and only while it is still a meetup point of this crew. Removing
    // it follows the chat's own rule — the message goes, and the crew chat sweep
    // handles anything left over after the event.
    if (action === 'update_meetup' || action === 'delete_meetup') {
      const message = fields.message_id
        ? await base44.asServiceRole.entities.ChatMessage.get(fields.message_id).catch(() => null)
        : null;
      if (!message || message.crew_id !== crew.id || message.type !== 'meetup') {
        return fail('Meetup point not found', 404);
      }
      const author = message.user_id || message.created_by_id;
      if (author !== user.id && user.role !== 'admin') {
        return fail('Only the person who shared this meetup point can change it', 403);
      }

      if (action === 'delete_meetup') {
        await base44.asServiceRole.entities.ChatMessage.delete(message.id);
        return Response.json({ deleted: message.id });
      }

      if (isChatClosed(crew.event_date)) return fail('This crew chat has closed', 400);

      const title = cleanLine(fields.title);
      const description = cleanLine(fields.text);
      if (!title && !description) return fail('Give your meetup point a title', 400);
      if (title.length > MAX_MEETUP_TITLE) {
        return fail(`Meetup titles are limited to ${MAX_MEETUP_TITLE} characters`, 400);
      }
      if (description.length > MAX_MEETUP) {
        return fail(`Meetup descriptions are limited to ${MAX_MEETUP} characters`, 400);
      }

      let imageUri = fields.remove_photo ? '' : message.image_uri || '';
      if (file) {
        const saved = await savePhoto(base44, file);
        if (saved.error) return fail(saved.error, 400);
        imageUri = saved.uri;
      }

      const line = description || title;
      const updated = await base44.asServiceRole.entities.ChatMessage.update(message.id, {
        meetup_title: title || line,
        text: `${MEETUP_HEADER}\n${line} ${MEETUP_CTA}`,
        image_uri: imageUri,
      });
      return Response.json({ message: updated });
    }

    if (action !== 'send') return fail('Unknown action', 400);

    if (isChatClosed(crew.event_date)) return fail('This crew chat has closed', 400);

    const wantsMeetup = fields.type === 'meetup';
    const type = wantsMeetup ? 'meetup' : file ? 'image' : 'text';

    if (type === 'text' && !rawText) return fail('A message needs some text', 400);
    if (type === 'text' && rawText.length > MAX_TEXT) {
      return fail(`Messages are limited to ${MAX_TEXT} characters`, 400);
    }

    // Meetup points are stored in one fixed shape, so every crew sees the same
    // card whatever the browser sent.
    let meetupTitle = '';
    let meetupText = '';
    const position: Record<string, any> = {};

    if (type === 'meetup') {
      meetupTitle = cleanLine(fields.title);
      const description = cleanLine(fields.text);
      if (!meetupTitle && !description) return fail('Give your meetup point a title', 400);
      if (meetupTitle.length > MAX_MEETUP_TITLE) {
        return fail(`Meetup titles are limited to ${MAX_MEETUP_TITLE} characters`, 400);
      }
      if (description.length > MAX_MEETUP) {
        return fail(`Meetup descriptions are limited to ${MAX_MEETUP} characters`, 400);
      }

      const line = description || meetupTitle;
      meetupText = `${MEETUP_HEADER}\n${line} ${MEETUP_CTA}`;
      if (!meetupTitle) meetupTitle = line;

      // At most one position: a spot on the event's map image, or real coordinates.
      // A position that was sent but cannot be read is refused rather than
      // quietly dropped, so a point never loses the place it was marked at.
      const x = fraction(fields.x);
      const y = fraction(fields.y);
      const sentMapPoint = fields.x !== '' || fields.y !== '';
      if (sentMapPoint && (x === null || y === null)) {
        return fail('That spot on the map could not be read', 400);
      }
      if (x !== null && y !== null) {
        position.meetup_x = x;
        position.meetup_y = y;
        const src = mapSource(fields.map_src);
        if (src) position.meetup_map_src = src;
      } else {
        const lat = degrees(fields.lat, 90);
        const lng = degrees(fields.lng, 180);
        const sentCoordinates = fields.lat !== '' || fields.lng !== '';
        if (sentCoordinates && (lat === null || lng === null)) {
          return fail('That location could not be read', 400);
        }
        if (lat !== null && lng !== null) {
          position.meetup_lat = lat;
          position.meetup_lng = lng;
        }
      }
    }

    let imageUri = '';
    if (file) {
      const saved = await savePhoto(base44, file);
      if (saved.error) return fail(saved.error, 400);
      imageUri = saved.uri;
    }

    const members = memberIdsOf(crew);
    const message = await base44.asServiceRole.entities.ChatMessage.create({
      crew_id: crew.id,
      type,
      text: type === 'meetup' ? meetupText : type === 'text' ? rawText : '',
      image_uri: imageUri,
      user_name: displayName(user),
      user_avatar: characterOf(user),
      members,
      user_id: user.id,
      created_by_id: user.id,
      ...(type === 'meetup' ? { meetup_title: meetupTitle, ...position } : {}),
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