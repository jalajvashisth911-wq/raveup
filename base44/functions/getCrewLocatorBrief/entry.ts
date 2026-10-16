import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Builds the member's own "where is my crew" brief for the crew locator agent.
//
// Everything is scoped to the caller's own crews: their accepted memberships
// decide which crews, pins and shared locations can be read at all, so a crew
// the member does not belong to is never even looked at.
//
// How close something is gets worked out here, in code, and handed over in plain
// words ("a short walk from Stage B"). Deliberately vague: a member needs to know
// which way to head, not a measurement, so no metres, bearings or coordinates
// ever reach the agent or the member.

const SHARING_HOURS_AFTER_EVENT = 24; // mirrors the app's Find My Buddy window
const MAX_POINTS = 200;

const toRad = (deg: number) => (deg * Math.PI) / 180;

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const earth = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.sqrt(h));
}

// Round wording on purpose, never a figure.
function sayProximity(meters: number): string {
  if (meters < 40) return 'right by';
  if (meters < 120) return 'a short walk from';
  if (meters < 350) return 'a few minutes walk from';
  return 'across the venue from';
}

function sayAgo(minutes: number | null): string {
  if (minutes === null) return 'at an unknown time';
  if (minutes < 2) return 'just now';
  if (minutes < 10) return 'a few minutes ago';
  if (minutes < 45) return 'a while ago';
  return 'over an hour ago';
}

function pointName(point: any): string {
  return point?.label || String(point?.type || 'venue point').replace(/_/g, ' ');
}

// How close a spot is to the venue place nearest to it, in plain words only.
function nearestPoint(points: any[], lat: number, lng: number) {
  let best: any = null;
  for (const point of points) {
    if (typeof point.lat !== 'number' || typeof point.lng !== 'number') continue;
    const distance = distanceMeters(lat, lng, point.lat, point.lng);
    if (!best || distance < best.distance) best = { point, distance };
  }
  if (!best) return null;
  return {
    venue_point: pointName(best.point),
    venue_point_type: best.point.type,
    proximity: sayProximity(best.distance),
    description: `${sayProximity(best.distance)} ${pointName(best.point)}`,
  };
}

// Pins dropped on an event's map image carry x/y (0-1) instead of coordinates,
// so they are described by the part of the map they sit on.
function zoneFromXY(x: number, y: number): string {
  const across = x < 1 / 3 ? 'left' : x > 2 / 3 ? 'right' : 'centre';
  const down = y < 1 / 3 ? 'upper' : y > 2 / 3 ? 'lower' : 'middle';
  if (across === 'centre' && down === 'middle') return 'the centre';
  if (across === 'centre') return `the ${down} centre`;
  if (down === 'middle') return `the ${across === 'left' ? 'left' : 'right'} side`;
  return `the ${down}-${across}`;
}

function minutesSince(value: string): number | null {
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.round((Date.now() - time) / 60000));
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const normalize = (value: any) => String(value || '').trim().toLowerCase();

    // Only the crews this member has actually been accepted into.
    const memRes = await base44.asServiceRole.entities.CrewMembership.filter(
      { created_by_id: user.id, status: 'accepted' },
      { limit: 50 }
    );
    const crewIds = [...new Set(memRes.items.map((m) => m.crew_id).filter(Boolean))] as string[];
    if (crewIds.length === 0) {
      return Response.json({
        matched: false,
        reason: 'no_crews',
        message: 'This member is not in any crew yet, so there is no crew to locate.',
      });
    }

    const crews = (await base44.asServiceRole.entities.Crew.filter({ id: { $in: crewIds } }, { limit: 50 })).items;

    // Which crew are they asking about? An explicit id or name wins, then the
    // event's name, otherwise the crew for their next event.
    const bySoonest = (list: any[]) =>
      [...list].sort((a, b) => {
        const aTime = Date.parse(a.event_date || '') || Infinity;
        const bTime = Date.parse(b.event_date || '') || Infinity;
        return aTime - bTime;
      })[0];

    let target: any = null;
    if (body?.crew_id) target = crews.find((c) => c.id === body.crew_id) || null;
    if (!target && body?.crew_name) {
      const wanted = normalize(body.crew_name);
      target = bySoonest(crews.filter((c) => normalize(c.name).includes(wanted) || wanted.includes(normalize(c.name)))) || null;
    }
    if (!target && body?.event_id) target = bySoonest(crews.filter((c) => c.event_id === body.event_id)) || null;
    if (!target && body?.event_title) {
      const wanted = normalize(body.event_title);
      target = bySoonest(
        crews.filter((c) => normalize(c.event_title).includes(wanted) || wanted.includes(normalize(c.event_title)))
      ) || null;
    }
    if (!target) {
      const upcoming = crews.filter((c) => {
        const time = Date.parse(c.event_date || '');
        return !Number.isNaN(time) && time > Date.now();
      });
      target = bySoonest(upcoming.length ? upcoming : crews) || null;
    }

    const yourCrews = crews.map((c) => ({
      crew_id: c.id,
      crew_name: c.name,
      event_id: c.event_id,
      event_title: c.event_title,
      event_date: c.event_date || null,
    }));

    if (!target) {
      return Response.json({
        matched: false,
        reason: 'no_crews',
        your_crews: yourCrews,
        message: 'No crew of this member could be matched to the question asked.',
      });
    }

    const event = target.event_id
      ? await base44.asServiceRole.entities.Event.get(target.event_id).catch(() => null)
      : null;

    const [pointRes, pinRes, crewMemRes, locRes] = await Promise.all([
      target.event_id
        ? base44.asServiceRole.entities.VenuePoint.filter({ event_id: target.event_id }, { limit: MAX_POINTS })
        : Promise.resolve({ items: [] }),
      base44.asServiceRole.entities.CrewMapPin.filter(
        { crew_id: target.id, event_id: target.event_id },
        { limit: MAX_POINTS }
      ),
      base44.asServiceRole.entities.CrewMembership.filter({ crew_id: target.id }, { limit: 100 }),
      base44.asServiceRole.entities.CrewLocation.filter({ crew_id: target.id }, { limit: 100 }),
    ]);

    const points = (pointRes.items || []).filter(
      (p) => typeof p.lat === 'number' && typeof p.lng === 'number'
    );

    const eventStart = event?.date ? Date.parse(event.date) : NaN;
    const sharingOpen = Number.isNaN(eventStart)
      ? true
      : Date.now() < eventStart + SHARING_HOURS_AFTER_EVENT * 60 * 60 * 1000;

    const notes: string[] = [];
    if (!event) notes.push('The event this crew is for could not be read, so venue places are unknown.');
    if (event && points.length === 0) {
      notes.push('This event has no verified venue places yet (no stages, bars or meeting spots on record).');
    }
    if (!sharingOpen) notes.push('Location sharing for this event has ended, so nobody is sharing a live position.');
    const locations = sharingOpen ? locRes.items || [] : [];

    const crewPins = (pinRes.items || []).map((pin) => {
      const onImage = typeof pin.x === 'number' && typeof pin.y === 'number';
      const relation = !onImage && typeof pin.lat === 'number' ? nearestPoint(points, pin.lat, pin.lng) : null;
      return {
        label: pin.label || pointName({ type: pin.type }),
        type: pin.type,
        dropped_by: pin.user_name || null,
        placed_on: onImage ? 'venue_map_image' : 'street_map',
        map_position: onImage ? zoneFromXY(pin.x, pin.y) : null,
        relation,
      };
    });
    if (crewPins.some((p) => p.placed_on === 'venue_map_image')) {
      notes.push(
        'Some crew pins sit on the venue map image and have no coordinates, so they are described by the part of the map they are on.'
      );
    }

    const shared = locations.map((loc) => {
      const relation = typeof loc.lat === 'number' ? nearestPoint(points, loc.lat, loc.lng) : null;
      const minutes = minutesSince(loc.updated_date);
      return {
        who: loc.created_by_id === user.id ? 'this member' : loc.user_name || 'a crew member',
        is_caller: loc.created_by_id === user.id,
        relation,
        updated: {
          ago: sayAgo(minutes),
          stale: minutes === null || minutes > 15,
        },
      };
    });

    const sharingIds = new Set(locations.map((l) => l.created_by_id).filter(Boolean));
    const accepted = (crewMemRes.items || []).filter((m) => m.status === 'accepted');
    const members = accepted.map((m) => ({
      name: m.created_by_id === user.id ? `${m.user_name || 'You'} (you)` : m.user_name || 'A crew member',
      is_caller: m.created_by_id === user.id,
      sharing_location: sharingIds.has(m.created_by_id),
    }));

    if (sharingOpen && locations.length === 0) {
      notes.push('Nobody in this crew is sharing a live position right now.');
    }

    return Response.json({
      matched: true,
      crew: {
        id: target.id,
        name: target.name,
        event_id: target.event_id,
        event_title: target.event_title,
        event_date: target.event_date || null,
        member_count: (target.member_ids || []).length,
        members,
      },
      event: event
        ? {
            id: event.id,
            title: event.title,
            date: event.date,
            venue: event.venue,
            address: event.address || null,
            city: event.city || null,
            has_venue_map_image: !!event.floor_plan_image_url,
            street_map_available: typeof event.lat === 'number' && typeof event.lng === 'number',
          }
        : null,
      venue_points: points.map((p) => ({
        type: p.type,
        label: p.label || null,
        description: p.description || null,
      })),
      venue_points_by_type: points.reduce((acc: any, p: any) => {
        acc[p.type] = acc[p.type] || [];
        acc[p.type].push(pointName(p));
        return acc;
      }, {}),
      crew_pins: crewPins,
      shared_locations: shared,
      sharing_window_open: sharingOpen,
      notes,
      your_crews: yourCrews,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}