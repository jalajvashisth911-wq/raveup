import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { captainLimit, getCrew, isCrewLeader, isCrewMember, memberIdsOf } from '../../shared/crewAccess.ts';

// The crew roster, server side.
//
// Membership records are no longer readable by everyone, so the crew page asks for a
// roster instead. It returns exactly what the screen draws: the names, characters and
// roles of accepted members. Join requests are only included for the crew's leader
// (or an admin) — a visitor never sees who has asked to join, or anyone's answer.

function fail(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function memberView(record: any) {
  return {
    id: record.id,
    created_by_id: record.user_id || record.created_by_id,
    user_name: record.user_name || 'Unknown',
    user_avatar: record.user_avatar || null,
    role: record.role || 'member',
    going_as: record.going_as || '',
    status: record.status || 'pending',
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return fail('Unauthorized', 401);

    const body = await req.json().catch(() => ({}));
    const crew = await getCrew(base44, String(body?.crew_id || ''));
    if (!crew) return fail('Crew not found', 404);

    const res = await base44.asServiceRole.entities.CrewMembership.filter(
      { crew_id: crew.id },
      { sort: '-created_date', limit: 100 }
    );
    const records = res.items || [];

    const members = records.filter((m: any) => m.status === 'accepted').map(memberView);
    const viewerIsLeader = isCrewLeader(crew, user.id);
    const canManage = viewerIsLeader || user.role === 'admin';
    const pending = canManage
      ? records.filter((m: any) => m.status === 'pending').map(memberView)
      : [];

    const mine = records.find((m: any) => (m.user_id || m.created_by_id) === user.id) || null;

    return Response.json({
      crew_id: crew.id,
      name: crew.name || '',
      member_count: memberIdsOf(crew).length,
      max_members: captainLimit(crew),
      status: crew.status || 'open',
      is_member: isCrewMember(crew, user.id),
      is_leader: viewerIsLeader,
      can_manage: canManage,
      my_status: mine ? mine.status : null,
      my_membership: mine ? memberView(mine) : null,
      members,
      pending,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}