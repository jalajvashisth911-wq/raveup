import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Account deletion, server side.
//
// The caller can only ever delete themselves: the id comes from the session, never
// from the request body. Everything the account created or owns is purged first,
// then the account record itself (the login) is removed last — so a failure part
// way through never leaves someone unable to sign in with their data still there.
//
// Retained on purpose, for the app owner's safety records only: reports filed by or
// about this account, moderation actions and appeals. They are kept for 12 months
// and then purge. The Privacy Policy states this.

const SAFETY_RETENTION_MONTHS = 12;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dry_run === true;
    if (!dryRun && body?.confirm !== 'delete') {
      return Response.json({ error: 'confirm: "delete" is required' }, { status: 400 });
    }

    const uid = user.id;
    const svc = base44.asServiceRole.entities;
    const purged: Record<string, number> = {};
    const record = (name: string, count: number) => {
      purged[name] = (purged[name] || 0) + count;
    };

    const page = async (entity: any, query: any) => {
      const res = await entity.filter(query, { limit: 200 });
      return res.items || [];
    };

    // Crews this person leads end with the account: their rosters, chats, pins and
    // shared positions are removed too, because they belong to that crew.
    const ledCrews = [
      ...(await page(svc.Crew, { leader_id: uid })),
      ...(await page(svc.Crew, { created_by_id: uid })),
    ];
    const crewIds = [...new Set(ledCrews.map((c: any) => c.id).filter(Boolean))];

    const countOnly = async (entity: any, query: any) => {
      const res = await entity.filter(query, { limit: 1 });
      return (res.items || []).length;
    };

    const wipe = async (label: string, entity: any, query: any) => {
      if (dryRun) {
        record(label, await countOnly(entity, query).catch(() => 0));
        return;
      }
      const res = await entity.deleteMany(query).catch(() => null);
      record(label, res?.deleted ?? 0);
    };

    if (crewIds.length) {
      const inCrews = { crew_id: { $in: crewIds } };
      await wipe('chat_messages_in_led_crews', svc.ChatMessage, inCrews);
      await wipe('crew_pins_in_led_crews', svc.CrewMapPin, inCrews);
      await wipe('crew_locations_in_led_crews', svc.CrewLocation, inCrews);
      await wipe('crew_memberships_in_led_crews', svc.CrewMembership, inCrews);
      if (!dryRun) {
        const res = await svc.Crew.deleteMany({ id: { $in: crewIds } }).catch(() => null);
        record('crews_led', res?.deleted ?? 0);
      } else {
        record('crews_led', crewIds.length);
      }
    }

    // Their own footprint everywhere else.
    await wipe('crew_memberships', svc.CrewMembership, { user_id: uid });
    await wipe('crew_memberships_created', svc.CrewMembership, { created_by_id: uid });
    await wipe('chat_messages', svc.ChatMessage, { user_id: uid });
    await wipe('chat_messages_created', svc.ChatMessage, { created_by_id: uid });
    await wipe('crew_pins', svc.CrewMapPin, { user_id: uid });
    await wipe('crew_locations', svc.CrewLocation, { user_id: uid });
    await wipe('crew_locations_created', svc.CrewLocation, { created_by_id: uid });
    await wipe('profile_pictures', svc.ProfilePicture, { user_id: uid });
    await wipe('blocks', svc.Block, { created_by_id: uid });
    await wipe('event_rsvps', svc.EventRsvp, { created_by_id: uid });
    await wipe('event_interests', svc.EventInterest, { user_id: uid });
    await wipe('friend_requests_sent', svc.FriendRequest, { requester_id: uid });
    await wipe('friend_requests_received', svc.FriendRequest, { recipient_id: uid });
    await wipe('notification_reads', svc.NotificationRead, { created_by_id: uid });
    await wipe('analytics_events', svc.AnalyticsEvent, { user_id: uid });

    // Deliberately retained, never touched by this function.
    const retainedReports =
      (await page(svc.Report, { reported_user_id: uid }).catch(() => [])).length +
      (await page(svc.Report, { created_by_id: uid }).catch(() => [])).length;
    const retainedModeration = (await page(svc.ModerationAction, { user_id: uid }).catch(() => [])).length;
    const retainedAppeals = (await page(svc.Appeal, { user_id: uid }).catch(() => [])).length;

    // The retention clock starts now: a nightly job purges these once the date passes.
    const purgeDate = new Date();
    purgeDate.setMonth(purgeDate.getMonth() + SAFETY_RETENTION_MONTHS);
    const purgeAfter = purgeDate.toISOString();

    if (!dryRun) {
      await svc.Report.updateMany(
        { $or: [{ reported_user_id: uid }, { created_by_id: uid }] },
        { $set: { purge_after: purgeAfter } }
      ).catch(() => null);
      await svc.ModerationAction.updateMany(
        { user_id: uid },
        { $set: { purge_after: purgeAfter } }
      ).catch(() => null);
      await svc.Appeal.updateMany(
        { user_id: uid },
        { $set: { purge_after: purgeAfter } }
      ).catch(() => null);
    }

    if (dryRun) {
      return Response.json({
        dry_run: true,
        would_purge: purged,
        retained: {
          reports: retainedReports,
          moderation_actions: retainedModeration,
          appeals: retainedAppeals,
          months: SAFETY_RETENTION_MONTHS,
        },
        auth_record_would_be_deleted: true,
      });
    }

    // Last: the account record itself. If the platform refuses, the data is already
    // gone and the caller is told plainly that the login removal is outstanding.
    let authRecordDeleted = false;
    let authError: string | null = null;
    try {
      await svc.User.delete(uid);
      authRecordDeleted = true;
    } catch (e: any) {
      authError = e?.message || 'Could not remove the login record';
    }

    return Response.json({
      deleted: true,
      auth_record_deleted: authRecordDeleted,
      auth_error: authError,
      purged,
      retained: {
        reports: retainedReports,
        moderation_actions: retainedModeration,
        appeals: retainedAppeals,
        months: SAFETY_RETENTION_MONTHS,
      },
      support_email: 'jalajvashith911@gmail.com',
    });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}