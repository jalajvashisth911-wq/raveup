import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    // Pictures are handed out to signed-in ravers only. The session is probed first so
    // an anonymous caller is refused outright instead of reaching the account lookup.
    const authed = await base44.auth.isAuthenticated().catch(() => false);
    if (!authed) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    // The list comes from the browser, so it is capped: a roster never needs more
    // than a screen's worth of ids, and an unbounded list would turn this into a
    // cheap way to make the server run a very large query.
    const userIds = Array.isArray(body?.user_ids)
      ? [...new Set(body.user_ids.map((id) => String(id || '')).filter(Boolean))].slice(0, 100)
      : [];
    if (userIds.length === 0) return Response.json({ avatars: {} });

    // Service role bypasses RLS so we can read every requested user's picture record.
    const res = await base44.asServiceRole.entities.ProfilePicture.filter(
      { user_id: { $in: userIds } },
      { limit: 100 }
    );
    const records = res.items || [];

    const avatars = {};
    await Promise.allSettled(
      records.map(async (rec) => {
        // The owner always sees their own picture. Everyone else only when visible is ON.
        if (rec.user_id !== user.id && !rec.visible) return;
        if (!rec.file_uri) return;
        try {
          const { signed_url } = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
            file_uri: rec.file_uri,
            expires_in: 3600,
          });
          if (signed_url) avatars[rec.user_id] = signed_url;
        } catch (e) {
          // skip this one
        }
      })
    );

    return Response.json({ avatars });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}