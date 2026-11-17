import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import {
  BellRing,
  CalendarDays,
  CheckCheck,
  MessageSquare,
  ShieldAlert,
  UserPlus,
  Users,
} from "lucide-react";
import UserAvatar from "@/components/UserAvatar";

const ICONS = {
  crew_request: Users,
  crew_request_answered: Users,
  crew_member: Users,
  crew_message: MessageSquare,
  friend_request: UserPlus,
  friend_accepted: UserPlus,
  event_update: CalendarDays,
  event_cancelled: CalendarDays,
  event_postponed: CalendarDays,
  system: ShieldAlert,
};

function whenReceived(note) {
  if (!note?.created_date) return "";
  try {
    return formatDistanceToNow(new Date(note.created_date), { addSuffix: true });
  } catch {
    return "";
  }
}

// One notification in the centre: who it is about, what happened, when, and where
// it takes you. Opening it marks it read; the link is the crew, chat, event or
// profile it is actually about.
export default function NotificationList({ items, onOpen }) {
  if (!items.length) {
    return (
      <p className="px-4 py-3 text-xs text-muted-foreground">
        Nothing yet. Crew requests, messages and event changes land here.
      </p>
    );
  }

  return (
    <div className="divide-y divide-border/40">
      {items.map((note) => {
        const Icon = ICONS[note.type] || BellRing;
        const content = (
          <>
            {note.actor_name ? (
              <UserAvatar name={note.actor_name} characterId={note.actor_avatar} size="sm" />
            ) : (
              <span className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-primary" />
              </span>
            )}
            <div className="flex-1 min-w-0">
              <p className={`text-sm truncate ${note.read ? "font-medium text-foreground/80" : "font-bold"}`}>
                {note.title}
              </p>
              {note.body && <p className="text-xs text-muted-foreground truncate">{note.body}</p>}
              <p className="text-xs text-muted-foreground/80 mt-0.5">{whenReceived(note)}</p>
            </div>
            {!note.read && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
          </>
        );

        const rowClass =
          "flex items-center gap-2.5 px-3 min-h-[44px] py-2.5 hover:bg-secondary/60 transition-colors";

        return note.link ? (
          <Link key={note.id} to={note.link} onClick={() => onOpen(note)} className={rowClass}>
            {content}
          </Link>
        ) : (
          <button key={note.id} type="button" onClick={() => onOpen(note)} className={`${rowClass} w-full text-left`}>
            {content}
          </button>
        );
      })}
    </div>
  );
}

export function NotificationCentreActions({ hasUnread, onMarkAllRead, onClear }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-border/60">
      <button
        type="button"
        onClick={onMarkAllRead}
        disabled={!hasUnread}
        className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] text-xs font-medium text-primary disabled:text-muted-foreground disabled:opacity-60"
      >
        <CheckCheck className="w-4 h-4" />
        Mark all read
      </button>
      <button
        type="button"
        onClick={onClear}
        className="ml-auto inline-flex items-center justify-end min-h-[44px] min-w-[44px] text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        Clear
      </button>
    </div>
  );
}