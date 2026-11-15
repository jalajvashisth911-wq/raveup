import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  activeSuspension,
  captainLimit,
  characterOf,
  displayName,
  dropMemberAccess,
  findMyMembership,
  getCrew,
  getMembership,
  isCrewLeader,
  isCrewMember,
  memberIdsOf,
} from '../../shared/crewAccess.ts';
import { notifyUsers } from '../../shared/notifications.ts';

// Every crew membership change, server side.
//
// The browser can no longer create or approve a membership: this function decides
// who may join, who may approve, and who may remove. Membership records are built
// from the crew and the caller here, so a request cannot claim a role, a status or
// another person's name. Actions:
//   create_crew / request_join / approve / decline / leave / remove / disband / set_avatar

const GOING_AS = ['alone', 'with-friends', 'looking-for-crew'];
const VIBES = ['Energetic', 'Chill', 'Party', 'Explorers', 'First-Timers', 'Music Lovers'];
const MAX_TEXT = 2000;

function fail(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function text(value: any, limit: number = MAX_TEXT): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return fail('Unauthorized', 401);

    const body = await req.json().catch(() => ({}));
    const action = text(body?.action, 40);
    const isAdmin = user.role === 'admin';
    const userId = user.id;

    // ---- Join a crew ------------------------------------------------------
    if (action === 'request_join') {
      const crew = await getCrew(base44, text(body?.crew_id, 60));
      if (!crew) return fail('Crew not found', 404);

      const mine = await findMyMembership(base44, crew.id, userId);
      if (mine && mine.status === 'declined') {
        return fail('The crew leader declined your request for this crew', 403);
      }
      if (mine) return Response.json({ membership: mine, already_requested: true });
      if (isCrewMember(crew, userId)) return fail('You are already in this crew', 409);
      if (crew.status !== 'open') return fail('This crew is not taking new members', 400);
      if (memberIdsOf(crew).length >= captainLimit(crew)) return fail('This crew is full', 409);

      const suspension = await activeSuspension(base44, userId);
      if (suspension) return fail('Your account is suspended, so you cannot join a crew right now', 403);

      // One crew per event, checked here rather than trusted from the page.
      if (crew.event_id) {
        const forEvent = await base44.asServiceRole.entities.CrewMembership.filter(
          {
            $or: [{ user_id: userId }, { created_by_id: userId }],
            event_id: crew.event_id,
            status: { $in: ['pending', 'accepted'] },
          },
          { limit: 10 }
        );
        const clash = (forEvent.items || []).find((m: any) => m.crew_id !== crew.id);
        if (clash) return fail('You are already in a crew for this event', 409);
      }

      const goingAs = GOING_AS.includes(text(body?.going_as, 30)) ? text(body?.going_as, 30) : 'looking-for-crew';
      const membership = await base44.asServiceRole.entities.CrewMembership.create({
        crew_id: crew.id,
        crew_name: crew.name || '',
        event_id: crew.event_id || '',
        event_title: crew.event_title || '',
        event_image_url: crew.event_image_url || '',
        user_name: displayName(user),
        user_avatar: characterOf(user),
        status: 'pending',
        role: 'member',
        going_as: goingAs,
        crew_leader_id: crew.leader_id || '',
        user_id: userId,
        created_by_id: userId,
      });

      // The leader is told from here, where the request was just recorded.
      await notifyUsers(base44, {
        recipients: [crew.leader_id],
        type: 'crew_request',
        title: 'New crew request',
        body: `${displayName(user)} wants to join ${crew.name}`,
        link: `/crew/${crew.id}`,
        crew_id: crew.id,
        event_id: crew.event_id || '',
        actor: { id: userId, name: displayName(user), avatar: characterOf(user) },
        dedupe_key: `crew-request:${membership.id}`,
      });

      return Response.json({ membership });
    }

    // ---- Create a crew ----------------------------------------------------
    // The crew record is built here, never in the browser: member_ids and leader_id
    // are the fields every crew permission is read from, so the server writes them
    // from the caller and the event record instead of the request body.
    if (action === 'create_crew') {
      const eventId = text(body?.event_id, 60);
      if (!eventId) return fail('event_id is required', 400);

      const event = await base44.asServiceRole.entities.Event.get(eventId).catch((e: any) =>
        e && e.status === 404 ? null : Promise.reject(e)
      );
      if (!event) return fail('Event not found', 404);
      if (event.publication_status !== 'published' && !isAdmin) {
        return fail('This event is not taking crews', 400);
      }

      const suspension = await activeSuspension(base44, userId);
      if (suspension) return fail('Your account is suspended, so you cannot create a crew right now', 403);

      const name = text(body?.name, 40);
      if (!name) return fail('Give your crew a name', 400);
      const vibe = VIBES.includes(text(body?.vibe, 30)) ? text(body?.vibe, 30) : 'Party';
      const requestedMax = Number(body?.max_members);
      const maxMembers = Number.isFinite(requestedMax)
        ? Math.min(20, Math.max(2, Math.round(requestedMax)))
        : 8;
      const goingAs = GOING_AS.includes(text(body?.going_as, 30))
        ? text(body?.going_as, 30)
        : 'looking-for-crew';

      const crew = await base44.asServiceRole.entities.Crew.create({
        name,
        event_id: event.id,
        event_title: event.title || '',
        event_date: event.date || null,
        event_image_url: event.image_url || '',
        description: text(body?.description, 200),
        vibe,
        max_members: maxMembers,
        status: 'open',
        member_ids: [userId],
        leader_id: userId,
        // Kept so the crew still belongs to this person for their account deletion.
        created_by_id: userId,
      });

      const membership = await base44.asServiceRole.entities.CrewMembership.create({
        crew_id: crew.id,
        crew_name: crew.name || '',
        event_id: crew.event_id || '',
        event_title: crew.event_title || '',
        event_image_url: crew.event_image_url || '',
        user_name: displayName(user),
        user_avatar: characterOf(user),
        status: 'accepted',
        role: 'leader',
        going_as: goingAs,
        crew_leader_id: userId,
        user_id: userId,
        created_by_id: userId,
      });

      await base44.asServiceRole.entities.ChatMessage.create({
        crew_id: crew.id,
        type: 'system',
        text: `${displayName(user)} created this crew. Say hi! 👋`,
        members: [userId],
      });

      return Response.json({ crew, membership });
    }

    // ---- Leader decisions -------------------------------------------------
    if (action === 'approve' || action === 'decline') {
      const membership = await getMembership(base44, text(body?.membership_id, 60));
      if (!membership) return fail('Request not found', 404);
      const crew = await getCrew(base44, membership.crew_id);
      if (!crew) return fail('Crew not found', 404);
      if (!isCrewLeader(crew, userId) && !isAdmin) {
        return fail('Only the crew leader can answer join requests', 403);
      }
      if (membership.status !== 'pending') {
        return Response.json({ membership, already_answered: true });
      }

      if (action === 'decline') {
        const declined = await base44.asServiceRole.entities.CrewMembership.update(membership.id, {
          status: 'declined',
        });
        await notifyUsers(base44, {
          recipients: [membership.user_id || membership.created_by_id],
          type: 'crew_request_answered',
          title: `Request declined`,
          body: `${crew.name} can't take you this time`,
          link: '/crew',
          crew_id: crew.id,
          event_id: crew.event_id || '',
          actor: { id: userId, name: displayName(user), avatar: characterOf(user) },
          dedupe_key: `crew-declined:${membership.id}`,
        });
        return Response.json({ membership: declined });
      }

      const applicant = membership.user_id || membership.created_by_id;
      if (!applicant) return fail('That request is malformed', 400);
      const ids = memberIdsOf(crew);
      if (!ids.includes(applicant)) {
        if (ids.length >= captainLimit(crew)) return fail('This crew is full', 409);
        ids.push(applicant);
      }
      const patch: any = { member_ids: ids };
      if (ids.length >= captainLimit(crew)) patch.status = 'full';
      await base44.asServiceRole.entities.Crew.update(crew.id, patch);
      const accepted = await base44.asServiceRole.entities.CrewMembership.update(membership.id, {
        status: 'accepted',
      });
      await base44.asServiceRole.entities.ChatMessage.create({
        crew_id: crew.id,
        type: 'system',
        text: `${String(membership.user_name || 'A new member').slice(0, 60)} joined the crew! 🎉`,
        members: ids,
      });
      // Two audiences: the person who was accepted, and the rest of the crew.
      await notifyUsers(base44, {
        recipients: [applicant],
        type: 'crew_request_answered',
        title: `You're in: ${crew.name}`,
        body: `${displayName(user)} accepted your request`,
        link: `/crew/${crew.id}`,
        crew_id: crew.id,
        event_id: crew.event_id || '',
        actor: { id: userId, name: displayName(user), avatar: characterOf(user) },
        dedupe_key: `crew-accepted:${membership.id}`,
      });
      await notifyUsers(base44, {
        recipients: ids,
        type: 'crew_member',
        title: 'New crew member',
        body: `${membership.user_name || 'Someone'} joined ${crew.name}`,
        link: `/crew/${crew.id}`,
        crew_id: crew.id,
        event_id: crew.event_id || '',
        actor: { id: userId, name: displayName(user), avatar: characterOf(user) },
        dedupe_key: `crew-joined:${membership.id}`,
      });
      return Response.json({ membership: accepted, crew: { ...crew, ...patch } });
    }

    // ---- Leave / remove ---------------------------------------------------
    if (action === 'leave') {
      const crew = await getCrew(base44, text(body?.crew_id, 60));
      if (!crew) return fail('Crew not found', 404);
      if (isCrewLeader(crew, userId)) {
        return fail('The leader cannot leave their own crew - disband it instead', 400);
      }
      const mine = await findMyMembership(base44, crew.id, userId);
      if (!mine) return Response.json({ left: true, member_ids: memberIdsOf(crew) });
      const nextIds = await dropMemberAccess(base44, {
        crew,
        userId,
        name: mine.user_name || displayName(user),
      });
      await notifyUsers(base44, {
        recipients: [crew.leader_id],
        type: 'crew_member',
        title: 'Someone left your crew',
        body: `${mine.user_name || displayName(user)} left ${crew.name}`,
        link: `/crew/${crew.id}`,
        crew_id: crew.id,
        event_id: crew.event_id || '',
        actor: { id: userId, name: displayName(user), avatar: characterOf(user) },
        dedupe_key: `crew-left:${crew.id}:${userId}:${new Date().toISOString().slice(0, 10)}`,
      });
      return Response.json({ left: true, member_ids: nextIds });
    }

    if (action === 'remove') {
      const crew = await getCrew(base44, text(body?.crew_id, 60));
      if (!crew) return fail('Crew not found', 404);
      if (!isCrewLeader(crew, userId) && !isAdmin) {
        return fail('Only the crew leader can remove members', 403);
      }
      const targetId = text(body?.user_id, 60);
      if (!targetId) return fail('user_id is required', 400);
      if (targetId === crew.leader_id) return fail('The crew leader cannot be removed', 400);
      if (!memberIdsOf(crew).includes(targetId)) return fail('That person is not in this crew', 404);

      const target = await base44.asServiceRole.entities.CrewMembership.filter(
        { crew_id: crew.id, $or: [{ user_id: targetId }, { created_by_id: targetId }] },
        { limit: 1 }
      );
      const name = ((target.items || [])[0] || {}).user_name || 'A member';
      const nextIds = await dropMemberAccess(base44, { crew, userId: targetId, name });
      await notifyUsers(base44, {
        recipients: [targetId],
        type: 'crew_member',
        title: `Removed from ${crew.name}`,
        body: `${displayName(user)} removed you from the crew`,
        link: '/crew',
        crew_id: crew.id,
        event_id: crew.event_id || '',
        actor: { id: userId, name: displayName(user), avatar: characterOf(user) },
        dedupe_key: `crew-removed:${crew.id}:${targetId}:${new Date().toISOString().slice(0, 10)}`,
      });
      return Response.json({ removed: true, member_ids: nextIds });
    }

    if (action === 'disband') {
      const crew = await getCrew(base44, text(body?.crew_id, 60));
      if (!crew) return fail('Crew not found', 404);
      if (!isCrewLeader(crew, userId) && !isAdmin) return fail('Only the crew leader can disband it', 403);
      const parts = await Promise.allSettled([
        base44.asServiceRole.entities.ChatMessage.deleteMany({ crew_id: crew.id }),
        base44.asServiceRole.entities.CrewMembership.deleteMany({ crew_id: crew.id }),
        base44.asServiceRole.entities.CrewMapPin.deleteMany({ crew_id: crew.id }),
        base44.asServiceRole.entities.CrewLocation.deleteMany({ crew_id: crew.id }),
      ]);
      const labels = ['chat', 'members', 'pins', 'locations'];
      const failed = parts
        .map((p, i) => (p.status === 'rejected' ? labels[i] : null))
        .filter(Boolean);
      await base44.asServiceRole.entities.Crew.delete(crew.id);
      return Response.json({ disbanded: true, failed_parts: failed });
    }

    // ---- Avatar change follows the member everywhere ----------------------
    if (action === 'set_avatar') {
      const avatar = text(body?.avatar, 60) || null;
      await base44.asServiceRole.entities.CrewMembership.updateMany(
        { user_id: userId },
        { $set: { user_avatar: avatar } }
      );
      await base44.asServiceRole.entities.CrewMembership.updateMany(
        { created_by_id: userId },
        { $set: { user_avatar: avatar } }
      );
      return Response.json({ ok: true, avatar });
    }

    return fail('Unknown action', 400);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}