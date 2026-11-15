import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Enforces the safety-record retention the Privacy Policy states.
//
// When an account is deleted, the reports, moderation actions and appeals that
// involve it are stamped with a purge_after date 12 months out (see the
// deleteAccount function). This job, run by the nightly cleanup workflow, removes
// the records whose date has passed. Records never stamped are left alone.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dry_run === true;
    const now = new Date().toISOString();
    const svc = base44.asServiceRole.entities;
    const due = { purge_after: { $lte: now } };

    const purged: Record<string, number> = {};
    const targets: Array<[string, any]> = [
      ['reports', svc.Report],
      ['moderation_actions', svc.ModerationAction],
      ['appeals', svc.Appeal],
    ];

    for (const [label, entity] of targets) {
      if (dryRun) {
        const res = await entity.filter(due, { limit: 1 }).catch(() => ({ items: [] }));
        purged[label] = (res.items || []).length;
      } else {
        const res = await entity.deleteMany(due).catch(() => null);
        purged[label] = res?.deleted ?? 0;
      }
    }

    return Response.json({ ok: true, dry_run: dryRun, purged, at: now });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}