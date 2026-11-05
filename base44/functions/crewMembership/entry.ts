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

// Every crew membership change, server side.
//
// The browser can no longer create or approve a membership: this function decides
// who may join, who may approve, and who may remove. Membership records are built
// from the crew and the caller here, so a request cannot claim a role, a status or
// another person's name. Actions:
//   request_join / bootstrap_leader / approve / decline / leave / remove / disband / set_avatar

const GOING_AS = ['alone', 'with-friends', 'looking-for-crew'];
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
      return Response.json({ membership });
    }

    // ---- The leader's own membership, created with the crew ----------------
    if (action === 'bootstrap_leader') {
      const crew = await getCrew(base44, text(body?.crew_id, 60));
      if (!crew) return fail('Crew not found', 404);
      if (crew.created_by_id !== userId && crew.leader_id !== userId) {
        return fail('This is not your crew', 403);
      }
      const goingAs = GOING_AS.includes(text(body?.going_as, 30)) ? text(body?.going_as, 30) : 'looking-for-crew';
      let membership = await findMyMembership(base44, crew.id, userId);
      if (!membership) {
        membership = await base44.asServiceRole.entities.CrewMembership.create({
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
      }
      const ids = memberIdsOf(crew);
      const nextIds = ids.includes(userId) ? ids : [...ids, userId];
      await base44.asServiceRole.entities.Crew.update(crew.id, { member_ids: nextIds, leader_id: userId });
      await base44.asServiceRole.entities.ChatMessage.create({
        crew_id: crew.id,
        type: 'system',
        text: `${displayName(user)} created this crew. Say hi! 👋`,
        members: nextIds,
      });
      return Response.json({ membership, member_ids: nextIds });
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