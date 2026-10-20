import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { DEFAULT_EVENT_DURATION_HOURS, eventEndInstant } from '../../shared/eventSchedule.ts';

// Automatic event expiry.
//
// Runs from the "Expire Finished Events" workflow, so an event stops being live
// even if nobody opens the app. Only the lifecycle flag is written: the event
// record, its crews, chat messages and memberships are preserved for history.
// The public feed already refuses anything that has ended, and publishing refuses
// an expired event, so a stale browser tab or an import cannot bring one back.
const MAX_EVENTS_PER_RUN = 300;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    // Loose pre-filter: nothing that starts in the future can have finished. The
    // exact end instant (verified end time, or the default duration when an event
    // has none) is applied below.
    const res = await base44.asServiceRole.entities.Event.filter(
      {
        date: { $lte: nowIso },
        status: { $nin: ['expired', 'cancelled', 'archived', 'past'] },
      },
      { limit: MAX_EVENTS_PER_RUN, sort: 'date' }
    );

    const checked = res.items || [];
    const finished = checked.filter((event) => {
      const end = eventEndInstant(event);
      return end !== null && end <= now;
    });

    if (finished.length) {
      await base44.asServiceRole.entities.Event.bulkUpdate(
        finished.map((event) => ({ id: event.id, status: 'expired', expired_at: nowIso }))
      );
    }

    return Response.json({
      checked: checked.length,
      expired: finished.length,
      expiredSamples: finished.slice(0, 10).map((event) => event.title),
      defaultDurationHours: DEFAULT_EVENT_DURATION_HOURS,
      ranAt: nowIso,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}