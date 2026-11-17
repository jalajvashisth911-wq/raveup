import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  activeSuspension,
  characterOf,
  displayName,
  getCrew,
  isCrewMember,
  memberIdsOf,
} from '../../shared/crewAccess.ts';

// Crew map writes: meet-up pins and shared positions.
//
// Membership is verified against the crew record before anything is written, and the
// member list stored on the record is copied from that same crew — never taken from
// the browser. That means a pin or a live position can only ever appear to people who
// are genuinely in the crew, and nobody can plant one in someone else's crew.
//
// Actions: add_pin, delete_pin, share_location, stop_sharing

const PIN_TYPES = [
  'stage',
  'entrance',
  'exit',
  'bathroom',
  'medical',
  'water',
  'food',
  'bar',
  'meeting',
  'info',
  'coat_check',
  'accessible',
  'assembly',
];

function fail(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function num(value: any): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return fail('Unauthorized', 401);

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');

    // Anything that puts something new on the crew map is refused while a suspension
    // or ban is on file, even for someone still inside the crew. Deleting your own pin
    // and stopping your own location sharing stay open, so you can still go private.
    if (['add_pin', 'update_pin', 'share_location'].includes(action)) {
      if (await activeSuspension(base44, user.id)) {
        return fail('Your account is suspended, so you cannot change the crew map right now', 403);
      }
    }

    const crew = await getCrew(base44, String(body?.crew_id || ''));
    if (!crew) return fail('Crew not found', 404);
    const isAdmin = user.role === 'admin';

    if (action === 'add_pin') {
      if (!isCrewMember(crew, user.id)) return fail('You are not a member of this crew', 403);
      const type = PIN_TYPES.includes(String(body?.type)) ? String(body?.type) : 'meeting';
      const label = typeof body?.label === 'string' ? body.label.trim().slice(0, 80) : '';

      // A pin lives either on the event's published map (x/y, 0-1) or on the street
      // map (lat/lng). Anything else is refused rather than stored as a broken point.
      const x = num(body?.x);
      const y = num(body?.y);
      const lat = num(body?.lat);
      const lng = num(body?.lng);
      const onImage = x !== null && y !== null && x >= 0 && x <= 1 && y >= 0 && y <= 1;
      const onMap = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
      if (!onImage && !onMap) return fail('A pin needs either map coordinates or a real location', 400);

      const pin = await base44.asServiceRole.entities.CrewMapPin.create({
        crew_id: crew.id,
        event_id: crew.event_id || '',
        event_title: crew.event_title || '',
        type,
        label,
        ...(onImage ? { x, y } : { lat, lng }),
        user_name: displayName(user),
        user_avatar: characterOf(user),
        members: memberIdsOf(crew),
        user_id: user.id,
        created_by_id: user.id,
      });
      return Response.json({ pin });
    }

    if (action === 'delete_pin') {
      const pinId = String(body?.pin_id || '');
      if (!pinId) return fail('pin_id is required', 400);
      const pin = await base44.asServiceRole.entities.CrewMapPin.get(pinId).catch((e: any) =>
        e && e.status === 404 ? null : Promise.reject(e)
      );
      if (!pin) return fail('Pin not found', 404);
      if (pin.crew_id !== crew.id) return fail('That pin belongs to another crew', 400);
      if (!isCrewMember(crew, user.id) && !isAdmin) {
        return fail('You are not a member of this crew', 403);
      }
      await base44.asServiceRole.entities.CrewMapPin.delete(pin.id);
      return Response.json({ deleted: true });
    }

    if (action === 'update_pin') {
      if (!isCrewMember(crew, user.id)) return fail('You are not a member of this crew', 403);
      const pinId = String(body?.pin_id || '');
      if (!pinId) return fail('pin_id is required', 400);
      const pin = await base44.asServiceRole.entities.CrewMapPin.get(pinId).catch((e: any) =>
        e && e.status === 404 ? null : Promise.reject(e)
      );
      if (!pin) return fail('Pin not found', 404);
      if (pin.crew_id !== crew.id) return fail('That pin belongs to another crew', 400);

      const patch: Record<string, any> = {};
      if (typeof body?.type === 'string' && PIN_TYPES.includes(body.type)) patch.type = body.type;
      if (typeof body?.label === 'string') patch.label = body.label.trim().slice(0, 80);

      // Moving a pin keeps it on the same kind of map it was dropped on: a real
      // coordinate stays a real coordinate, a spot on the map image stays x/y.
      const x = num(body?.x);
      const y = num(body?.y);
      const lat = num(body?.lat);
      const lng = num(body?.lng);
      if (x !== null && y !== null && x >= 0 && x <= 1 && y >= 0 && y <= 1) {
        patch.x = x;
        patch.y = y;
      } else if (lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        patch.lat = lat;
        patch.lng = lng;
      }

      if (!Object.keys(patch).length) return fail('Nothing to update', 400);
      const updated = await base44.asServiceRole.entities.CrewMapPin.update(pin.id, patch);
      return Response.json({ pin: updated });
    }

    if (action === 'share_location') {
      if (!isCrewMember(crew, user.id)) return fail('You are not a member of this crew', 403);
      const lat = num(body?.lat);
      const lng = num(body?.lng);
      if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        return fail('A shared location needs real coordinates', 400);
      }
      const payload = {
        crew_id: crew.id,
        user_name: displayName(user),
        avatar: characterOf(user),
        lat,
        lng,
        members: memberIdsOf(crew),
        user_id: user.id,
      };
      const existing = await base44.asServiceRole.entities.CrewLocation.filter(
        { crew_id: crew.id, $or: [{ user_id: user.id }, { created_by_id: user.id }] },
        { limit: 1 }
      );
      const mine = (existing.items || [])[0];
      const location = mine
        ? await base44.asServiceRole.entities.CrewLocation.update(mine.id, payload)
        : await base44.asServiceRole.entities.CrewLocation.create({ ...payload, created_by_id: user.id });
      return Response.json({ location });
    }

    if (action === 'stop_sharing') {
      await base44.asServiceRole.entities.CrewLocation.deleteMany({ crew_id: crew.id, user_id: user.id });
      await base44.asServiceRole.entities.CrewLocation.deleteMany({
        crew_id: crew.id,
        created_by_id: user.id,
      });
      return Response.json({ stopped: true });
    }

    return fail('Unknown action', 400);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}