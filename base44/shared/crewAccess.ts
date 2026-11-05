// Shared crew authorization helpers.
//
// Every crew write in the app now runs through a backend function, so the browser
// never gets to name its own membership. The checks below read the crew record the
// server owns (member_ids, leader_id) instead of a member list sent by the client,
// which is what makes "am I in this crew?" trustworthy.

export const CHAT_OPEN_HOURS = 24;
const MAX_NAME = 60;

export function displayName(user: any): string {
  if (!user) return 'Unknown';
  const fromEmail = String(user.email || '').split('@')[0];
  const name = (user.data && user.data.display_name) || user.full_name || fromEmail || 'Raver';
  return String(name).slice(0, MAX_NAME);
}

export function characterOf(user: any): string | null {
  const avatar = user && user.data ? user.data.character_avatar : null;
  return typeof avatar === 'string' && avatar ? avatar : null;
}

// A crew chat image must be a file this app uploaded to its own private storage.
// Anything else (an external URL, a signed URL, a path belonging to another app)
// is refused before it can be stored, so a message can never make other members'
// browsers sign a file the sender does not own.
export function isAppPrivateUri(uri: string, appId: string): boolean {
  if (typeof uri !== 'string' || !uri || uri.length > 300) return false;
  if (/[\s\\?#]/.test(uri) || uri.includes('..') || uri.includes('//') || uri.includes(':')) return false;
  if (!appId) return false;
  const prefix = `mp/private/${appId}/`;
  return uri.startsWith(prefix) && uri.length > prefix.length;
}

// A member may only post a private file that is theirs to share. Profile pictures
// are the only other private files in the app, and a hidden one stays hidden: the
// same rule resolveAvatars applies when it hands avatars out.
export async function canSharePrivateFile(base44: any, uri: string, userId: string): Promise<boolean> {
  const res = await base44.asServiceRole.entities.ProfilePicture.filter({ file_uri: uri }, { limit: 5 });
  const records = res?.items || [];
  return records.every((rec: any) => rec.user_id === userId || rec.visible === true);
}

export function memberIdsOf(crew: any): string[] {
  const ids = Array.isArray(crew && crew.member_ids) ? crew.member_ids : [];
  return ids.filter((id: any) => typeof id === 'string' && id);
}

export function isCrewLeader(crew: any, userId: string): boolean {
  return !!userId && !!crew && crew.leader_id === userId;
}

// member_ids only ever holds accepted members, so this is also the "may chat,
// pin and share a location" test.
export function isCrewMember(crew: any, userId: string): boolean {
  if (!userId || !crew) return false;
  return isCrewLeader(crew, userId) || memberIdsOf(crew).includes(userId);
}

export function captainLimit(crew: any): number {
  const limit = Number(crew && crew.max_members);
  return Number.isFinite(limit) && limit > 0 ? limit : 8;
}

export function chatClosesAt(eventDate: any): number | null {
  const start = Date.parse(String(eventDate || ''));
  return Number.isFinite(start) ? start + CHAT_OPEN_HOURS * 3600000 : null;
}

export function isChatClosed(eventDate: any, now: number = Date.now()): boolean {
  const closes = chatClosesAt(eventDate);
  return closes !== null && now >= closes;
}

export async function getCrew(base44: any, crewId: string): Promise<any> {
  if (!crewId) return null;
  return await base44.asServiceRole.entities.Crew.get(crewId).catch((e: any) =>
    e && e.status === 404 ? null : Promise.reject(e)
  );
}

export async function getMembership(base44: any, membershipId: string): Promise<any> {
  if (!membershipId) return null;
  return await base44.asServiceRole.entities.CrewMembership.get(membershipId).catch((e: any) =>
    e && e.status === 404 ? null : Promise.reject(e)
  );
}

export async function findMyMembership(base44: any, crewId: string, userId: string): Promise<any> {
  if (!crewId || !userId) return null;
  // Records written by a function carry the person in user_id (a service write cannot
  // own a record), while older ones still carry them in created_by_id.
  const res = await base44.asServiceRole.entities.CrewMembership.filter(
    { crew_id: crewId, $or: [{ user_id: userId }, { created_by_id: userId }] },
    { sort: '-created_date', limit: 1 }
  );
  return (res.items || [])[0] || null;
}

// A suspension or ban on file stops new crew requests, on the server, so it cannot
// be skipped by calling the endpoint directly.
export async function activeSuspension(base44: any, userId: string): Promise<any> {
  const res = await base44.asServiceRole.entities.ModerationAction.filter(
    { user_id: userId, status: 'active', type: { $in: ['suspension', 'ban'] } },
    { sort: '-created_date', limit: 10 }
  );
  const now = Date.now();
  return (res.items || []).find((a: any) => !a.expires_at || Date.parse(a.expires_at) > now) || null;
}

// Takes one member out of a crew completely: their membership record, the position
// they were sharing, and their id in the crew. The chat line is written here rather
// than by the browser, so nobody can post a fake "X was removed" notice.
export async function dropMemberAccess(base44: any, { crew, userId, name }: any) {
  // Both shapes are cleared: records written by a function hold the person in user_id.
  await base44.asServiceRole.entities.CrewLocation.deleteMany({ crew_id: crew.id, user_id: userId });
  await base44.asServiceRole.entities.CrewLocation.deleteMany({ crew_id: crew.id, created_by_id: userId });
  await base44.asServiceRole.entities.CrewMembership.deleteMany({ crew_id: crew.id, user_id: userId });
  await base44.asServiceRole.entities.CrewMembership.deleteMany({ crew_id: crew.id, created_by_id: userId });

  const nextIds = memberIdsOf(crew).filter((id) => id !== userId);
  const patch: any = { member_ids: nextIds };
  if (crew.status === 'full' && nextIds.length < captainLimit(crew)) patch.status = 'open';
  await base44.asServiceRole.entities.Crew.update(crew.id, patch);

  if (nextIds.length > 0) {
    await base44.asServiceRole.entities.ChatMessage.create({
      crew_id: crew.id,
      type: 'system',
      text: `${String(name || 'A member').slice(0, MAX_NAME)} left the crew.`,
      members: nextIds,
    });
  }
  return nextIds;
}