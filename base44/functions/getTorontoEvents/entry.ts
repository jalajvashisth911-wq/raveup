import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  ACTIVE_REGION,
  TORONTO_QUERY_BOUNDS,
  evaluateEventEligibility,
} from '../../shared/torontoEligibility.ts';

// Server-side source of truth for the public event feed.
//
// The Toronto-only restriction, the lifecycle rules and the publication gate are
// all applied here, in one place, so that no frontend filter can bypass them.
// Only published, verified, still-active Toronto events are returned.
//
// An admin may pass { includePending: true } to also receive the events that were
// rejected, together with the reason each one failed.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // The feed is for signed-in ravers: the session is checked before anything is
    // read, so an anonymous caller gets a plain refusal instead of an internal error.
    const authed = await base44.auth.isAuthenticated().catch(() => false);
    if (!authed) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let body = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const genre = typeof body?.genre === 'string' ? body.genre : '';
    const search = typeof body?.search === 'string' ? body.search.trim().toLowerCase() : '';
    const datePreset = body?.datePreset === 'next-30' || body?.datePreset === 'next-90' ? body.datePreset : 'all';
    // Elevated view is only ever granted to an admin, regardless of what was sent.
    const includePending = user.role === 'admin' && body?.includePending === true;

    const now = new Date();

    // Loose pre-filter at the database layer: Canada, not cancelled/postponed/past,
    // not already ended more than 48h ago (so overnight events survive), inside the
    // greater Toronto bounding box. The precise polygon test happens below.
    const cutoff = new Date(now.getTime() - 48 * 3600 * 1000).toISOString();
    const query = {
      country: ACTIVE_REGION.country,
      status: { $nin: ['cancelled', 'postponed', 'expired', 'past', 'archived'] },
      date: { $gte: cutoff },
      lat: TORONTO_QUERY_BOUNDS.lat,
      lng: TORONTO_QUERY_BOUNDS.lng,
    };
    if (genre) query.genre = genre;

    const res = await base44.entities.Event.filter(query, { sort: 'date', limit: 200 });
    const nowIso = now.toISOString();

    const verdicts = (res.items || []).map((event) => ({
      event,
      verdict: evaluateEventEligibility(event, nowIso),
    }));

    let eligible = verdicts.filter((entry) => entry.verdict.eligible).map((entry) => entry.event);

    if (search) {
      eligible = eligible.filter((event) =>
        [event.title, event.venue, event.organizer, ...(Array.isArray(event.lineup) ? event.lineup : [])].some(
          (value) => String(value || '').toLowerCase().includes(search)
        )
      );
    }

    if (datePreset !== 'all') {
      const days = datePreset === 'next-30' ? 30 : 90;
      const horizon = now.getTime() + days * 86400000;
      eligible = eligible.filter((event) => new Date(event.date).getTime() <= horizon);
    }

    const payload = {
      events: eligible,
      generatedAt: nowIso,
      region: `${ACTIVE_REGION.city}, ${ACTIVE_REGION.province}`,
    };

    if (includePending) {
      payload.pending = verdicts
        .filter((entry) => !entry.verdict.eligible)
        .map((entry) => ({
          id: entry.event.id,
          title: entry.event.title,
          city: entry.event.city,
          venue: entry.event.venue,
          date: entry.event.date,
          reasons: entry.verdict.reasons,
        }));
    }

    return Response.json(payload);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}