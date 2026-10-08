import { base44 } from "@/api/base44Client";

export async function getBlockedUserIds(userId) {
  if (!userId) return [];
  const res = await base44.entities.Block.filter({ created_by_id: userId }, { limit: 200 });
  return res.items.map((b) => b.blocked_user_id);
}