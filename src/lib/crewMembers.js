import { base44 } from "@/api/base44Client";

// A leader taking someone out of a crew: the membership goes, the crew's id list
// is rewritten, and the chat gets a system line so everyone knows.
export async function removeCrewMember({ crew, membership, memberUserId, memberName }) {
  await base44.entities.CrewMembership.delete(membership.id);
  const newMemberIds = (crew.member_ids || []).filter((uid) => uid !== memberUserId);
  await base44.entities.Crew.update(crew.id, { member_ids: newMemberIds });
  await base44.entities.ChatMessage.create({
    crew_id: crew.id,
    type: "system",
    text: `${memberName || membership.user_name || "A member"} was removed from the crew.`,
    members: newMemberIds,
  });
  return newMemberIds;
}