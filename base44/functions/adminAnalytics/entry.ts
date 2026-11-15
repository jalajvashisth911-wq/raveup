import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// The owner's analytics, computed from real records.
//
// Nothing here is stored as a running counter that could drift: engagement is
// counted from Crew, CrewMembership, ChatMessage, FriendRequest, EventInterest,
// User and AnalyticsEvent rows inside the selected window. Actions that leave no
// record of their own (views, ticket clicks, sign-ins) come from AnalyticsEvent,
// which the server writes with the account taken from the session.
//
// Admin accounts are excluded from user engagement unless the caller asks for
// them, so testing the app does not read as real activity.

const DAY = 86400000;
const RECORD_CAP = 5000;

function fail(message, status) {
  return Response.json({ error: message }, { status });
}

function iso(value) {
  return new Date(value).toISOString();
}

function resolveRange(body) {
  const preset = String(body?.range || '30d');
  const now = Date.now();

  if (preset === 'custom' && body?.from && body?.to) {
    const from = new Date(body.from);
    const to = new Date(body.to);
    to.setHours(23, 59, 59, 999);
    const days = Math.max(1, Math.round((to.getTime() - from.getTime()) / DAY) + 1);
    return { preset, from: iso(from), to: iso(to), days };
  }

  if (preset === 'today') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return { preset, from: iso(start), to: iso(now), days: 1 };
  }

  const days = preset === '7d' ? 7 : preset === '90d' ? 90 : 30;
  return { preset, from: iso(now - (days - 1) * DAY), to: iso(now), days };
}

function dayKeyOf(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function items(res) {
  return (res && res.items) || [];
}

function distinctUsers(records) {
  return new Set(records.map((r) => r.user_id).filter(Boolean));
}

// Everything the dashboard needs for one window, fetched once and reused for the
// totals, the per-event table and the daily series.
async function collect(base44, from, to, includeAdmin, eventId) {
  const range = { created_date: { $gte: from, $lte: to } };

  const [analyticsRes, interestsRes, crewsRes, membershipsRes, messagesRes, friendCount, eventsRes, usersRes, profileCount] =
    await Promise.all([
      base44.asServiceRole.entities.AnalyticsEvent.filter(range, { limit: RECORD_CAP, sort: '-created_date' }),
      base44.asServiceRole.entities.EventInterest.filter(range, { limit: RECORD_CAP, sort: '-created_date' }),
      base44.asServiceRole.entities.Crew.filter(range, { limit: RECORD_CAP, sort: '-created_date' }),
      base44.asServiceRole.entities.CrewMembership.filter(range, { limit: RECORD_CAP, sort: '-created_date' }),
      base44.asServiceRole.entities.ChatMessage.filter(range, { limit: RECORD_CAP, sort: '-created_date' }),
      base44.asServiceRole.entities.FriendRequest.count(range).catch(() => 0),
      base44.asServiceRole.entities.Event.filter({ publication_status: 'published' }, { limit: 300 }),
      base44.asServiceRole.entities.User.list().catch(() => []),
      base44.asServiceRole.entities.ProfilePicture.count({}).catch(() => 0),
    ]);

  const analyticsAll = items(analyticsRes);
  const analytics = includeAdmin ? analyticsAll : analyticsAll.filter((r) => !r.is_admin);
  const interests = eventId
    ? items(interestsRes).filter((r) => r.event_id === eventId)
    : items(interestsRes);
  const crews = eventId ? items(crewsRes).filter((r) => r.event_id === eventId) : items(crewsRes);
  const memberships = eventId
    ? items(membershipsRes).filter((r) => r.event_id === eventId)
    : items(membershipsRes);
  const messages = items(messagesRes);
  const users = Array.isArray(usersRes) ? usersRes : [];

  return {
    analytics,
    analyticsAll,
    interests,
    crews,
    memberships,
    messages,
    friendCount: Number(friendCount) || 0,
    events: items(eventsRes),
    users,
    profileCount: Number(profileCount) || 0,
    capped:
      analyticsAll.length >= RECORD_CAP ||
      items(interestsRes).length >= RECORD_CAP ||
      items(membershipsRes).length >= RECORD_CAP,
  };
}

function totalsOf(data) {
  const views = data.analytics.filter((r) => r.action === 'event_view');
  const interestClicks = data.analytics.filter((r) => r.action === 'interest_click');
  const ticketClicks = data.analytics.filter((r) => r.action === 'ticket_click');
  const accepted = data.memberships.filter((m) => m.status === 'accepted');
  const uniqueInterested = new Set(data.interests.map((r) => `${r.event_id}:${r.user_id}`));

  return {
    event_views: views.length,
    unique_viewers: distinctUsers(views).size,
    interest_clicks: interestClicks.length,
    interest_unique: uniqueInterested.size,
    ticket_clicks: ticketClicks.length,
    crews_total: data.crews.length,
    join_requests: data.memberships.length,
    crew_joins: accepted.length,
    messages_total: data.messages.length,
    friend_requests_total: data.friendCount,
    event_interactions:
      interestClicks.length + ticketClicks.length + data.crews.length + accepted.length,
    active_users: distinctUsers(data.analytics).size,
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return fail('Unauthorized', 401);
    if (user.role !== 'admin') return fail('Analytics are for administrators only', 403);

    const body = await req.json().catch(() => ({}));
    const range = resolveRange(body);
    const includeAdmin = body?.include_admin === true;
    const eventId = body?.event_id ? String(body.event_id) : '';

    const current = await collect(base44, range.from, range.to, includeAdmin, eventId);
    const length = new Date(range.to).getTime() - new Date(range.from).getTime();
    const previousFrom = iso(new Date(range.from).getTime() - length - 1);
    const previousTo = iso(new Date(range.from).getTime() - 1);
    const previous = await collect(base44, previousFrom, previousTo, includeAdmin, eventId);

    // Windows for the active-user counts, independent of the selected range.
    const now = Date.now();
    const activeAnalytics =
      new Date(range.from).getTime() <= now - 30 * DAY
        ? current.analytics
        : (await base44.asServiceRole.entities.AnalyticsEvent.filter(
            { created_date: { $gte: iso(now - 30 * DAY), $lte: iso(now) } },
            { limit: RECORD_CAP }
          )).items?.filter((r) => includeAdmin || !r.is_admin) || [];

    const users = current.users;
    const newUsers = users.filter((u) => {
      const at = u.created_date ? new Date(u.created_date).getTime() : 0;
      return at >= new Date(range.from).getTime() && at <= new Date(range.to).getTime();
    });
    const totalEvents = await base44.asServiceRole.entities.Event.count({ publication_status: 'published' }).catch(() => current.events.length);

    const activeIn = (ms) =>
      distinctUsers(
        activeAnalytics.filter((r) => r.created_date && new Date(r.created_date).getTime() >= now - ms)
      ).size;

    const totals = totalsOf(current);
    const active = totals.active_users;
    const newIds = new Set(newUsers.map((u) => u.id));

    const summary = {
      ...totals,
      users_total: users.length,
      new_registrations: newUsers.length,
      returning_users: Math.max(0, active - [...distinctUsers(current.analytics)].filter((id) => newIds.has(id)).length),
      events_total: Number(totalEvents) || current.events.length,
      dau: activeIn(DAY),
      wau: activeIn(7 * DAY),
      mau: activeIn(30 * DAY),
      profile_complete: current.profileCount,
      profile_rate: users.length ? Math.round((current.profileCount / users.length) * 1000) / 10 : 0,
    };
    const previousTotals = {
      ...totalsOf(previous),
      users_total: users.length,
      events_total: summary.events_total,
    };

    // Per-event performance.
    const viewsByEvent = new Map();
    const viewersByEvent = new Map();
    const ticketsByEvent = new Map();
    const interestsByEvent = new Map();
    const interestUsersByEvent = new Map();
    const crewsByEvent = new Map();
    const joinsByEvent = new Map();

    const bump = (map, key) => {
      if (!key) return;
      map.set(key, (map.get(key) || 0) + 1);
    };
    const addUser = (map, key, userId) => {
      if (!key || !userId) return;
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(userId);
    };

    for (const record of current.analytics) {
      if (record.action === 'event_view') {
        bump(viewsByEvent, record.event_id);
        addUser(viewersByEvent, record.event_id, record.user_id);
      }
      if (record.action === 'ticket_click') bump(ticketsByEvent, record.event_id);
      if (record.action === 'interest_click') bump(interestsByEvent, record.event_id);
    }
    for (const record of current.interests) {
      bump(interestsByEvent, record.event_id);
      addUser(interestUsersByEvent, record.event_id, record.user_id);
    }
    for (const crew of current.crews) bump(crewsByEvent, crew.event_id);
    for (const membership of current.memberships) {
      if (membership.status === 'accepted') bump(joinsByEvent, membership.event_id);
    }

    const eventRows = current.events
      .filter((event) => !eventId || event.id === eventId)
      .map((event) => {
        const viewers = viewersByEvent.get(event.id)?.size || 0;
        const interested = interestUsersByEvent.get(event.id)?.size || 0;
        const tickets = ticketsByEvent.get(event.id) || 0;
        return {
          event_id: event.id,
          title: event.title,
          date: event.date || null,
          venue: event.venue || '',
          views: viewsByEvent.get(event.id) || 0,
          unique_viewers: viewers,
          interest_clicks: interestsByEvent.get(event.id) || 0,
          interest_unique: interested,
          ticket_clicks: tickets,
          crews: crewsByEvent.get(event.id) || 0,
          crew_joins: joinsByEvent.get(event.id) || 0,
          engagement_rate: viewers ? Math.round(((interested + tickets) / viewers) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => b.views - a.views || b.interest_unique - a.interest_unique)
      .slice(0, 100);

    // Daily series across the selected window.
    const seriesMap = new Map();
    const dayStart = new Date(range.from);
    dayStart.setHours(0, 0, 0, 0);
    for (let i = 0; i < range.days; i += 1) {
      const key = dayKeyOf(dayStart.getTime() + i * DAY);
      seriesMap.set(key, { date: key, views: 0, interests: 0, ticket_clicks: 0, active_users: 0, signups: 0 });
    }
    const touch = (value, field) => {
      const key = dayKeyOf(value);
      const bucket = key ? seriesMap.get(key) : null;
      if (bucket) bucket[field] += 1;
    };
    for (const record of current.analytics) {
      if (record.action === 'event_view') touch(record.created_date, 'views');
      if (record.action === 'ticket_click') touch(record.created_date, 'ticket_clicks');
    }
    for (const record of current.interests) touch(record.created_date, 'interests');
    for (const user of newUsers) touch(user.created_date, 'signups');

    const perDayUsers = new Map();
    for (const record of current.analytics) {
      const key = dayKeyOf(record.created_date);
      if (!key) continue;
      if (!perDayUsers.has(key)) perDayUsers.set(key, new Set());
      perDayUsers.get(key).add(record.user_id);
    }
    for (const [key, set] of perDayUsers) {
      const bucket = seriesMap.get(key);
      if (bucket) bucket.active_users = set.size;
    }

    return Response.json({
      range: { ...range, previous_from: previousFrom, previous_to: previousTo },
      summary,
      previous: previousTotals,
      series: [...seriesMap.values()],
      events: eventRows,
      coverage: {
        analytics_records: current.analyticsAll.length,
        interest_records: current.interests.length,
        membership_records: current.memberships.length,
        message_records: current.messages.length,
        capped: current.capped,
        include_admin: includeAdmin,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}