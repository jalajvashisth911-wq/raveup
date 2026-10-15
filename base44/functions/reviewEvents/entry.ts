import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { evaluateEventEligibility, checkTorontoLocation } from '../../shared/torontoEligibility.ts';

// Admin-only review queue. Returns every event with the verdict of the same
// publication gate the public feed uses, so an admin can see exactly what is
// blocking each record and fix it.
//
// Admin permission is enforced here on the server; the UI gate alone is not
// sufficient authorisation.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin only' }, { status: 403 });

    const res = await base44.entities.Event.filter({}, { sort: 'date', limit: 500 });
    const nowIso = new Date().toISOString();

    const events = (res.items || []).map((event) => {
      const verdict = evaluateEventEligibility(event, nowIso);
      const location = checkTorontoLocation(event);
      return {
        ...event,
        eligibility: {
          eligible: verdict.eligible,
          outsideToronto: verdict.outsideToronto,
          reasons: verdict.reasons,
          locationReason: location.ok ? '' : location.reason,
        },
      };
    });

    const counts = {
      total: events.length,
      published: events.filter((event) => event.eligibility.eligible).length,
      needsReview: events.filter((event) => !event.eligibility.eligible && !event.eligibility.outsideToronto).length,
      outsideToronto: events.filter((event) => event.eligibility.outsideToronto).length,
    };

    return Response.json({ events, counts });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}