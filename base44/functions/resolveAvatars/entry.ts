import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// For a list of user ids, returns the avatar each of them has chosen from the
// collection (their stable avatar id, public information) alongside a signed URL
// for their uploaded picture when they are allowed to share it. The frontend uses
// the avatar id first, then the picture, then initials.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const userIds = Array.isArray(body?.user_ids)
      ? body.user_ids.map((id) => String(id || '')).filter(Boolean)
      : [];
    if (userIds.length === 0) return Response.json({ avatars: {}, characters: {} });

    // Service role bypasses RLS so we can read the records of every requested user.
    const [picturesRes, usersRes] = await Promise.allSettled([
      base44.asServiceRole.entities.ProfilePicture.filter(
        { user_id: { $in: userIds } },
        { limit: 100 }
      ),
      base44.asServiceRole.entities.User.filter({ id: { $in: userIds } }, { limit: 100 }),
    ]);

    const records = picturesRes.status === 'fulfilled' ? picturesRes.value.items || [] : [];

    // Which avatar each user chose. Public on purpose: it is the character they
    // chose to show in front of their crews.
    const characters = {};
    if (usersRes.status === 'fulfilled') {
      for (const record of usersRes.value?.items || []) {
        const avatarId = record?.character_avatar || record?.data?.character_avatar;
        if (record?.id && avatarId) characters[record.id] = avatarId;
      }
    }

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

    return Response.json({ avatars, characters });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}