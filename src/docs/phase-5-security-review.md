# Phase 5 — security review

Scope: the trust boundaries added in Phases 1–4 of the buddy navigation work, plus the crew data path
they depend on. Method: read the server functions and the client storage code that carry user data,
then fix what the code actually showed. Nothing below is inferred from a checklist — every "verified"
line names the code that enforces it.

## 1. Verified controls

| Area | Control | Evidence |
| --- | --- | --- |
| Map pins | Session required, crew membership required to drop a pin, member or admin required to delete | `crewMap`: 401 without a session, 403 for a non-member, delete checked separately |
| Map pins | Author is never taken from the request | `user_id` and `created_by_id` written from the signed-in user |
| Chat | Session, crew membership, content limits, images stored server-side | `crewChat`: 401 / 403 branches, upload through `UploadPrivateFile` |
| Roster | Only display data leaves the server; management gated on leader or admin | `crewRoster`: `viewerIsLeader`, `canManage`, `is_member` |
| Friend requests | No self-requests, deduplicated both directions, requester fields from the session | `friendRequests`: self check, `$or` duplicate query |
| Membership | Join, approve, decline, leave, remove, disband all server-side; user id from the session | `crewMembership`: `userId = user.id`, one-crew-per-event rule |
| Events and maps | Admin-only mutations; research triggers are server-side so credits cannot be spent from a browser | `adminEvents`, `findEventImage`, `findEventMap`, `geocodeEventVenues` |
| Row rules | Every entity carries RLS; crew-scoped records read by `members`/`user_id`, never open | entity schemas: `CrewMapPin`, `CrewLocation`, `ChatMessage`, `CrewMembership`, `ProfilePicture` |
| Cross-site scripting | No raw HTML injection anywhere in the app | no `dangerouslySetInnerHTML` or `innerHTML` outside the UI primitives |
| Session tokens | Never written to browser storage; legacy keys actively removed | `app-params.js` removes `base44_access_token` and `token` |

## 2. Findings fixed in this pass

### F1 — Cached crew positions were kept forever (medium, privacy)

- **What:** `raveup:last-known-positions` stored every crew member's coordinates, name and avatar in
  device storage. Entries were never expired and never removed.
- **Why it matters:** a phone handed over, resold, or simply borrowed still held where named people
  were on past nights. Positions for crews the user had left stayed readable.
- **Fixed:** entries expire after 12 hours, every write prunes all crews, and the cache is deleted
  when the user leaves or disbands a crew, when a member is removed, and when a member is blocked.

### F2 — Queued offline pins were kept forever (low, hygiene)

- **What:** `raveup:pending-pins` held pins dropped with no connection until they flushed. A pin that
  never flushed stayed on the device indefinitely, including after leaving the crew.
- **Fixed:** entries older than 24 hours are discarded on read, and queued pins for a crew are
  dropped when the user leaves or the crew is disbanded. The server still checks membership on
  every flush, so a stale queue could never have written to a crew the user had left.

### F3 — Blocking did not clear the blocked member's cached position (low, privacy)

- **What:** blocking hid a member from live lists, but the compass could still point at the last spot
  saved for them on that device.
- **Fixed:** blocking, and a leader removing a member, now deletes that person's cached position.

## 3. Residual risks accepted, with the reason

1. **`Crew` is readable by any signed-in user, including `member_ids` and `leader_id`.** Needed for
   crew discovery and for the row rules on pins and chat. Ids are opaque and no names are exposed.
   Tightening it would mean moving discovery behind a server function; worth doing if crews ever
   become private by default.
2. **No rate limiting on friend or join requests.** Abuse is bounded by existing rules (one request
   per pair, one crew per event), so it is a spam nuisance rather than a data risk. A per-user
   throttle is the right next step if requests are ever opened beyond crews.
3. **A shared position can be spoofed by the member who shares it.** GPS cannot be verified
   server-side. The honest labelling (LIVE / LAST KNOWN) limits the damage; nothing claims the
   position is authenticated.
4. **Cached positions are per device, not per account.** On a shared phone, a second signed-in
   account could read the first account's cache until it expires. The 12-hour window limits it;
   keying the cache by user id is the clean fix if shared devices matter.
5. **Screenshots of chat cannot be prevented** in a web build. The in-app report flow is the answer,
   and it already exists.
6. **Runtime behaviour is not proven by reading code.** Row rules, function auth and the retention
   windows above need the checks in the device testing matrix run against the published app, with a
   second account playing the outsider.

## 4. Owner checklist

- Any staff who need full access must be made **admins** — admins can see and change all data and
  manage users.
- Review blocks and reports in the Safety Center monthly; the block list is what removes someone
  from your crew's map and chat.
- Do not promise users that positions are verified or that Bluetooth tracking exists in the web app;
  it does not, and the app says so.
