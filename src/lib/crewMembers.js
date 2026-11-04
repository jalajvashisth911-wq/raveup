import { base44 } from "@/api/base44Client";

// A leader taking someone out of a crew. The server confirms the caller really leads
// this crew, then drops the membership, revokes the position that person was sharing
// and rewrites the crew's member list — none of which depends on what the page sends.
export async function removeCrewMember({ crew, membership, memberUserId }) {
  const { data } = await base44.functions.invoke("crewMembership", {
    action: "remove",
    crew_id: crew.id,
    user_id: memberUserId || membership?.created_by_id,
  });
  return data?.member_ids || [];
}