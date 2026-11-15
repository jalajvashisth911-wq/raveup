import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Server-side activity recording for the things that leave no record of their
// own: a sign-in, an event page being read, and a ticket link being opened.
// Everything else (crews, joins, messages, friend requests, sign-ups) is counted
// from its real records by the analytics function, so it is never double-logged.
//
// The account always comes from the session, never from the request, and each
// activity is recorded at most once per account per time bucket.

const ALLOWED = ['login', 'event_view', 'ticket_click'];

function fail(message, status) {
  return Response.json({ error: message }, { status });
}

function dayKey() {
  return new Date().toISOString().slice(0, 10);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return fail('Unauthorized', 401);

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');
    if (!ALLOWED.includes(action)) return fail('Unknown action', 400);

    const eventId = body?.event_id ? String(body.event_id) : '';

    if (eventId) {
      const event = await base44.asServiceRole.entities.Event.get(eventId).catch(() => null);
      if (!event || event.publication_status !== 'published') return fail('Event not found', 404);
    } else if (action !== 'login') {
      return fail('An event is required', 400);
    }

    // One sign-in per account per day, one view and one ticket click per account
    // per event per day: refreshing or reopening the page never double counts.
    const dedupeKey = `${action}:${user.id}:${eventId || '-'}:${dayKey()}`;

    const existing = await base44.asServiceRole.entities.AnalyticsEvent.filter(
      { dedupe_key: dedupeKey },
      { limit: 1 }
    );
    if ((existing.items || []).length) return Response.json({ recorded: false });

    await base44.asServiceRole.entities.AnalyticsEvent.create({
      action,
      user_id: user.id,
      event_id: eventId || undefined,
      dedupe_key: dedupeKey,
      is_admin: user.role === 'admin',
      created_by_id: user.id,
    });

    return Response.json({ recorded: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}