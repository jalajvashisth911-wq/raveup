import { base44 } from "@/api/base44Client";

export async function getBlockedUserIds(userId) {
  if (!userId) return [];
  try {
    const res = await base44.entities.Block.filter({ created_by_id: userId }, { limit: 200 });
    return res.items.map((b) => b.blocked_user_id);
  } catch {
    return [];
  }
}

// One report per reporter per reported user. If a report already exists for this
// pair, update it instead of creating a duplicate — so repeat reports cannot
// inflate the distinct-reporter count that drives moderation review.
export async function submitReport({ reportedUser, reason, details, evidence, context, reporterName }) {
  if (!reportedUser?.id || !reason) throw new Error("Missing report info");
  const existing = await base44.entities.Report.filter(
    { created_by_id: reportedUser.reporterId, reported_user_id: reportedUser.id },
    { limit: 1 }
  );
  const payload = {
    reported_user_id: reportedUser.id,
    reported_user_name: reportedUser.name,
    reporter_name: reporterName,
    reason,
    details: (details || "").trim(),
    evidence: (evidence || "").trim(),
    context: context || "crew",
    status: "open",
  };
  if (existing.items?.length > 0) {
    await base44.entities.Report.update(existing.items[0].id, payload);
    return { updated: true };
  }
  await base44.entities.Report.create(payload);
  return { updated: false };
}

// Active suspension/ban for a user, or null. A regular user can read their own
// ModerationAction records (RLS allows self). Expired suspensions are ignored.
export async function getActiveSuspension(userId) {
  if (!userId) return null;
  try {
    const res = await base44.entities.ModerationAction.filter(
      { user_id: userId, status: "active", type: { $in: ["suspension", "ban"] } },
      { sort: "-created_date", limit: 10 }
    );
    const now = Date.now();
    const active = res.items.find((a) => !a.expires_at || new Date(a.expires_at).getTime() > now);
    return active || null;
  } catch {
    return null;
  }
}

// Returns a Set of user IDs whose email is verified (platform is_verified).
export async function getVerifiedUserIds(userIds) {
  if (!userIds || userIds.length === 0) return new Set();
  try {
    const res = await base44.entities.User.filter({ id: { $in: userIds } });
    const list = Array.isArray(res) ? res : res.items || [];
    return new Set(list.filter((u) => u.is_verified).map((u) => u.id));
  } catch {
    return new Set();
  }
}