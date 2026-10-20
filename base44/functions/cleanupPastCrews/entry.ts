import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Crews are tied to one event, so once that event is over the whole crew goes:
// the chat, the memberships, the meet-up pins and the shared locations, not just
// the messages. Anything still worth keeping (friendships) lives on its own record
// and is untouched here.
const DEFAULT_HOURS_AFTER_EVENT = 24;
const MAX_CREWS_PER_RUN = 200;

function eventEndTime(event, crew) {
  const end = Date.parse(event?.end_date || '');
  if (Number.isFinite(end)) return end;
  const start = Date.parse(event?.date || crew?.event_date || '');
  return Number.isFinite(start) ? start : null;
}

async function removeCrew(base44, crew) {
  const parts = await Promise.allSettled([
    base44.asServiceRole.entities.ChatMessage.deleteMany({ crew_id: crew.id }),
    base44.asServiceRole.entities.CrewMembership.deleteMany({ crew_id: crew.id }),
    base44.asServiceRole.entities.CrewMapPin.deleteMany({ crew_id: crew.id }),
    base44.asServiceRole.entities.CrewLocation.deleteMany({ crew_id: crew.id }),
  ]);
  const labels = ['chat', 'members', 'pins', 'locations'];
  const failed = parts.map((p, i) => (p.status === 'rejected' ? labels[i] : null)).filter(Boolean);
  await base44.asServiceRole.entities.Crew.delete(crew.id);
  return { id: crew.id, name: crew.name, event_title: crew.event_title, failed_parts: failed };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dry_run === true;
    const requestedHours = Number(body?.hours_after_event);
    const hoursAfter = Number.isFinite(requestedHours) && requestedHours > 0 ? requestedHours : DEFAULT_HOURS_AFTER_EVENT;
    const cutoff = Date.now() - hoursAfter * 60 * 60 * 1000;

    const { items: crews } = await base44.asServiceRole.entities.Crew.filter({}, { sort: 'created_date', limit: MAX_CREWS_PER_RUN });
    const eventIds = [...new Set(crews.map((c) => c.event_id).filter(Boolean))];
    const events = eventIds.length
      ? (await base44.asServiceRole.entities.Event.filter({ id: { $in: eventIds } }, { limit: 500 })).items
      : [];
    const eventById = new Map(events.map((e) => [e.id, e]));

    const due = [];
    let withoutDate = 0;
    for (const crew of crews) {
      const endedAt = eventEndTime(eventById.get(crew.event_id), crew);
      if (endedAt === null) {
        withoutDate += 1;
        continue;
      }
      if (endedAt <= cutoff) {
        due.push({ crew, endedAt });
      }
    }

    if (dryRun) {
      return Response.json({
        dry_run: true,
        hours_after_event: hoursAfter,
        crews_scanned: crews.length,
        due_now: due.length,
        skipped_without_date: withoutDate,
        crews: due.map(({ crew, endedAt }) => ({
          id: crew.id,
          name: crew.name,
          event_title: crew.event_title,
          ended_at: new Date(endedAt).toISOString(),
        })),
      });
    }

    const removed = [];
    const problems = [];
    for (let i = 0; i < due.length; i += 6) {
      const chunk = due.slice(i, i + 6);
      const settled = await Promise.allSettled(chunk.map(({ crew }) => removeCrew(base44, crew)));
      settled.forEach((res, idx) => {
        const crew = chunk[idx].crew;
        if (res.status === 'fulfilled') {
          removed.push(res.value);
          if (res.value.failed_parts.length) {
            problems.push(`${crew.name}: could not clear ${res.value.failed_parts.join(', ')}`);
          }
        } else {
          problems.push(`${crew.name}: ${res.reason?.message || 'delete failed'}`);
        }
      });
    }

    return Response.json({
      ok: true,
      hours_after_event: hoursAfter,
      crews_scanned: crews.length,
      crews_deleted: removed.length,
      skipped_without_date: withoutDate,
      deleted: removed.map((r) => ({ id: r.id, name: r.name, event_title: r.event_title })),
      problems,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}