import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { activeSuspension } from '../../shared/crewAccess.ts';

// Event interest, server side.
//
// One record per account per event is the whole rule, and the server owns it:
// the record is created with the caller's id from the session, any duplicate
// that slipped in through a race is swept, and the count returned to the app is
// the number of distinct accounts behind those records — never a value sent by
// the browser.
//
// Trending is a separate, honest measure: distinct accounts that showed interest
// in the last 14 days, with a minimum to keep a single click from looking hot.

const TRENDING_WINDOW_DAYS = 14;
const TRENDING_MIN_INTERESTS = 3;
const TRENDING_LIMIT = 10;
const CLICK_DEDUPE_MS = 60 * 1000;

function fail(message, status) {
  return Response.json({ error: message }, { status });
}

function uniqueUsers(records) {
  return new Set(records.map((r) => r.user_id).filter(Boolean)).size;
}

async function countForEvent(base44, eventId) {
  const res = await base44.asServiceRole.entities.EventInterest.filter(
    { event_id: eventId },
    { limit: 5000 }
  );
  return uniqueUsers(res.items || []);
}

async function summary(base44, user, body) {
  const ids = Array.isArray(body?.event_ids)
    ? [...new Set(body.event_ids.map(String))].slice(0, 200)
    : [];
  if (!ids.length) return Response.json({ counts: {}, mine: [], trending: [], recent: {} });

  const [mineRes, allRes] = await Promise.all([
    base44.asServiceRole.entities.EventInterest.filter(
      { user_id: user.id, event_id: { $in: ids } },
      { limit: 500 }
    ),
    base44.asServiceRole.entities.EventInterest.filter(
      { event_id: { $in: ids } },
      { limit: 5000 }
    ),
  ]);

  const mine = (mineRes.items || []).map((r) => r.event_id);
  const records = allRes.items || [];

  // Counts are built from distinct accounts per event, so a duplicate record can
  // never inflate a number the app displays.
  const seen = new Set();
  const counts = {};
  const recentCounts = {};
  const windowStart = Date.now() - TRENDING_WINDOW_DAYS * 86400000;

  for (const record of records) {
    const key = `${record.event_id}:${record.user_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    counts[record.event_id] = (counts[record.event_id] || 0) + 1;
    const at = record.created_date ? new Date(record.created_date).getTime() : 0;
    if (at >= windowStart) {
      recentCounts[record.event_id] = (recentCounts[record.event_id] || 0) + 1;
    }
  }

  const trending = Object.entries(recentCounts)
    .filter(([, count]) => count >= TRENDING_MIN_INTERESTS)
    .sort((a, b) => b[1] - a[1])
    .slice(0, TRENDING_LIMIT)
    .map(([id]) => id);

  return Response.json({ counts, mine, trending, recent: recentCounts });
}

async function register(base44, user, body) {
  const eventId = String(body?.event_id || '');
  if (!eventId) return fail('An event is required', 400);

  const event = await base44.asServiceRole.entities.Event.get(eventId).catch(() => null);
  if (!event || event.publication_status !== 'published') return fail('Event not found', 404);
  if (event.status === 'cancelled' || event.status === 'past' || event.status === 'expired') {
    return fail('This event has already finished', 400);
  }
  if (event.date && new Date(event.date).getTime() < Date.now() - 6 * 3600 * 1000) {
    return fail('This event has already finished', 400);
  }

  const existing = await base44.asServiceRole.entities.EventInterest.filter(
    { event_id: eventId, user_id: user.id },
    { sort: 'created_date', limit: 20 }
  );
  const already = (existing.items || []).length > 0;

  if (!already) {
    await base44.asServiceRole.entities.EventInterest.create({
      event_id: eventId,
      user_id: user.id,
      created_by_id: user.id,
    });
    // Two devices pressing at the same moment can both get past the check above;
    // the sweep keeps the first record and removes the rest, so one account is
    // still exactly one interest.
    const after = await base44.asServiceRole.entities.EventInterest.filter(
      { event_id: eventId, user_id: user.id },
      { sort: 'created_date', limit: 20 }
    );
    const extras = (after.items || []).slice(1);
    for (const extra of extras) {
      await base44.asServiceRole.entities.EventInterest.delete(extra.id).catch(() => {});
    }
  }

  // Every press is kept as an interaction so the dashboard can tell repeat
  // presses apart from unique people. Bucketed per minute to swallow double taps.
  // An event that was merely opened arrives quiet: the count still rises, but the
  // dashboard's press figure stays a count of deliberate presses.
  if (!body?.quiet) {
    try {
      const bucket = Math.floor(Date.now() / CLICK_DEDUPE_MS);
      const dedupeKey = `interest_click:${user.id}:${eventId}:${bucket}`;
      const logged = await base44.asServiceRole.entities.AnalyticsEvent.filter(
        { dedupe_key: dedupeKey },
        { limit: 1 }
      );
      if (!(logged.items || []).length) {
        await base44.asServiceRole.entities.AnalyticsEvent.create({
          action: 'interest_click',
          user_id: user.id,
          event_id: eventId,
          dedupe_key: dedupeKey,
          is_admin: user.role === 'admin',
          created_by_id: user.id,
        });
      }
    } catch {
      /* the interest itself is already saved; the log must not fail the action */
    }
  }

  return Response.json({ interested: true, already, count: await countForEvent(base44, eventId) });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return fail('Sign in to show interest in events', 401);

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || 'summary');

    if (action === 'summary') return summary(base44, user, body);
    if (action === 'register') {
      // Showing interest is a write, and a suspension or ban on file closes it.
      if (await activeSuspension(base44, user.id)) {
        return fail('Your account is suspended, so you cannot show interest in events right now', 403);
      }
      return register(base44, user, body);
    }
    return fail('Unknown action', 400);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}