import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Builds the caller's own crew-matching brief for the matchmaker agent.
//
// Everything here belongs to the CALLER: their own user record, their own
// profile picture (a private file, opened through a short-lived signed URL and
// never returned or stored), their own RSVPs and their own crew memberships.
// No other member's data or picture is read.
//
// The picture is only ever turned into style/scene tags. The model is told to
// ignore anything identifying or sensitive, and the image itself is dropped as
// soon as the tags come back.

const VIBE_SCHEMA = {
  type: 'object',
  properties: {
    person_visible: { type: 'boolean' },
    style_read: { type: 'string', description: 'One short phrase on the visual style' },
    energy: { type: 'string', description: 'One short phrase on the energy the photo reads as' },
    scene_tags: {
      type: 'array',
      items: { type: 'string' },
      description: 'Two to five short electronic-music scene tags this look fits',
    },
  },
  required: ['person_visible', 'style_read', 'energy', 'scene_tags'],
};

const VIBE_PROMPT = `The attached image is a RaveUp member's own profile picture. Read it ONLY as a style and scene clue for matching them with a music-event crew: their visual style, the energy the photo reads as, and which electronic-music scenes the look fits.

Rules:
- Describe clothing, styling, lighting and setting only.
- Never guess or comment on age, ethnicity, gender, religion, health, body, wealth or any other sensitive or identifying trait.
- No identity guesses and no names. If no person is visible (a place, a poster, a pet, artwork), set person_visible to false and describe the scene instead.
- Keep every value to a short phrase.`;

function countBy(values: (string | undefined)[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const value of values) {
    if (!value) continue;
    out[value] = (out[value] || 0) + 1;
  }
  return out;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const favoriteGenres = Array.isArray(user.favorite_genres)
      ? user.favorite_genres
      : Array.isArray(user.data?.favorite_genres)
      ? user.data.favorite_genres
      : [];

    // Their own picture: read, turned into tags, then forgotten.
    let photoVibe: any = null;
    let photoNote = 'This member has not uploaded a profile picture yet.';
    const pics = await base44.entities.ProfilePicture.filter({ user_id: user.id }, { limit: 1 });
    const pic = pics.items?.[0];
    if (pic?.file_uri) {
      try {
        const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
          file_uri: pic.file_uri,
          expires_in: 900,
        });
        if (signed_url) {
          photoVibe = await base44.integrations.Core.InvokeLLM({
            prompt: VIBE_PROMPT,
            file_urls: [signed_url],
            response_json_schema: VIBE_SCHEMA,
          });
          photoNote = 'Style read from this member own profile picture.';
        } else {
          photoNote = 'This member picture could not be opened for reading.';
        }
      } catch (error) {
        photoVibe = null;
        photoNote = `This member picture could not be read (${error.message}).`;
      }
    }

    // What they have actually turned up for: RSVP'd events and crews joined.
    const [rsvpRes, memRes] = await Promise.all([
      base44.entities.EventRsvp.filter({ created_by_id: user.id }, { limit: 50 }),
      base44.entities.CrewMembership.filter({ created_by_id: user.id }, { sort: '-created_date', limit: 50 }),
    ]);

    const eventIds = [
      ...new Set(
        [...rsvpRes.items.map((r) => r.event_id), ...memRes.items.map((m) => m.event_id)].filter(Boolean)
      ),
    ] as string[];
    const events = eventIds.length
      ? (await base44.entities.Event.filter({ id: { $in: eventIds } }, { limit: 100, fields: ['id', 'genre', 'date', 'venue', 'title', 'status'] }))
          .items
      : [];
    const eventById = new Map(events.map((e) => [e.id, e]));

    return Response.json({
      member: {
        name: user.display_name || user.full_name || '',
        city: user.city || '',
        bio: user.bio || '',
      },
      favorite_genres: favoriteGenres,
      photo_vibe: photoVibe,
      photo_note: photoNote,
      rsvp_genres: countBy(rsvpRes.items.map((r) => eventById.get(r.event_id)?.genre)),
      rsvp_events: rsvpRes.items
        .map((r) => ({
          title: r.event_title,
          status: r.status,
          genre: eventById.get(r.event_id)?.genre,
          date: eventById.get(r.event_id)?.date,
        }))
        .slice(0, 15),
      crew_genres: countBy(memRes.items.map((m) => eventById.get(m.event_id)?.genre)),
      crew_history: memRes.items
        .map((m) => ({
          crew_id: m.crew_id,
          crew: m.crew_name,
          event: m.event_title,
          status: m.status,
          going_as: m.going_as,
        }))
        .slice(0, 15),
      note: 'Genres come from favorite genres, RSVPd events and crews joined. A genre that does not appear here was never chosen by them.',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}