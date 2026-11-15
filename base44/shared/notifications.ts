// Creating notifications, server side only.
//
// Every notification starts from a backend event that has already been checked —
// a crew request the sender is allowed to make, a message posted into a crew the
// sender is in, an event an admin actually changed. Nothing here trusts a user
// id sent by a browser: the recipient list is built by the calling function from
// the crew, event or request record.
//
// For each recipient this module:
//   • drops the person who caused the event (nobody is notified of their own action),
//   • drops anyone whose settings switch that kind off,
//   • refuses a duplicate by its dedupe key,
//   • stores one record, which is what the in-app bell reads,
//   • and only then tries push, which needs the installed mobile app.

import { secrets } from 'base44:runtime';

const PREF_FOR_TYPE: Record<string, string> = {
  crew_request: 'notify_crew_requests',
  crew_request_answered: 'notify_crew_requests',
  crew_member: 'notify_crew_requests',
  crew_message: 'notify_crew_messages',
  friend_request: 'notify_friends',
  friend_accepted: 'notify_friends',
  event_update: 'notify_events',
  event_cancelled: 'notify_events',
  event_postponed: 'notify_events',
  system: 'notify_system',
};

export type NotificationInput = {
  recipients: (string | null | undefined)[];
  type: string;
  title: string;
  body?: string;
  link?: string;
  crew_id?: string;
  event_id?: string;
  actor?: { id?: string; name?: string; avatar?: string | null };
  // Set it from the record that caused the notification (a request id, a message
  // window, an event change) so the same event can never notify twice.
  dedupe_key?: string;
};

// Push needs an installed iOS/Android build whose push credentials are configured
// for this app. Until that exists the sender stays switched off, so nothing is
// attempted and no credits are spent; the stored record still reaches the bell.
function pushEnabled(): boolean {
  try {
    return String(secrets.get('PUSH_NOTIFICATIONS_ENABLED') || '') === 'true';
  } catch {
    // The switch does not exist yet: in-app notifications only.
    return false;
  }
}

async function pushTo(base44: any, userId: string, person: any, input: NotificationInput) {
  if (!pushEnabled()) return;
  if (person?.notify_push === false) return;
  try {
    await base44.asServiceRole.integrations.Core.SendPushNotification({
      user_id: userId,
      title: input.title,
      // Lock-screen safe: the body never carries chat content.
      content: input.body || input.title,
      action_url: input.link || '/',
    });
  } catch (error) {
    // A push that could not be delivered must never lose the stored notification.
    console.error('push delivery failed', error?.message);
  }
}

export async function notifyUsers(base44: any, input: NotificationInput): Promise<number> {
  const actorId = input.actor?.id || '';
  const recipients = [...new Set((input.recipients || []).filter(Boolean) as string[])].filter(
    (id) => id !== actorId
  );
  if (!recipients.length) return 0;

  const prefField = PREF_FOR_TYPE[input.type] || 'notify_system';
  let created = 0;

  for (const userId of recipients) {
    if (input.dedupe_key) {
      const seen = await base44.asServiceRole.entities.Notification.filter(
        { user_id: userId, dedupe_key: input.dedupe_key },
        { limit: 1 }
      ).catch(() => ({ items: [] }));
      if ((seen.items || []).length) continue;
    }

    const person = await base44.asServiceRole.entities.User.get(userId).catch(() => null);
    if (!person) continue;
    if (person[prefField] === false) continue;

    await base44.asServiceRole.entities.Notification.create({
      user_id: userId,
      type: input.type,
      title: input.title,
      body: input.body || '',
      link: input.link || '',
      crew_id: input.crew_id || '',
      event_id: input.event_id || '',
      actor_id: actorId,
      actor_name: input.actor?.name || '',
      actor_avatar: input.actor?.avatar || '',
      dedupe_key: input.dedupe_key || '',
      read: false,
    });
    created += 1;

    await pushTo(base44, userId, person, input);
  }

  return created;
}