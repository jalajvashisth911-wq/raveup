import { base44 } from "@/api/base44Client";

// Join requests waiting on this person as a crew leader. Filtered to crews they
// lead, so nobody ever sees another crew's requests.
export async function loadCrewRequests(userId) {
  const page = await base44.entities.CrewMembership.filter(
    { crew_leader_id: userId, status: "pending" },
    { sort: "-created_date", limit: 10 }
  );
  return page.items || [];
}

// Answering goes through the backend function: it also adds the person to the
// crew roster and posts the welcome line in the crew chat.
export async function respondToCrewRequest(membershipId, status) {
  const { data } = await base44.functions.invoke("crewMembership", {
    action: status === "accepted" ? "approve" : "decline",
    membership_id: membershipId,
  });
  if (data?.error) throw new Error(data.error);
  return data;
}