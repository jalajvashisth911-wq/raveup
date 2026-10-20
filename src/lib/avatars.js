import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

export const AVATAR_ACCEPT = "image/jpeg,image/png,image/webp";

export function validateAvatarFile(file) {
  if (!file) return "Select an image file.";
  if (!ACCEPTED_TYPES.includes(file.type)) return "Use a JPG, PNG, or WebP image.";
  if (file.size > MAX_SIZE) return "Image must be under 5MB.";
  return null;
}

// Resolve signed avatar URLs for a list of user ids. The backend function only
// returns a URL when the target user's visibility is ON (or when it's the caller's
// own id), so a private picture's URL is never handed to unauthorized users.
export async function resolveAvatars(userIds) {
  const ids = (userIds || []).filter(Boolean);
  if (ids.length === 0) return {};
  try {
    const res = await base44.functions.invoke("resolveAvatars", { user_ids: ids });
    return res.data?.avatars || {};
  } catch (e) {
    return {};
  }
}

// Hook: returns a map of user_id -> signed avatar URL for the given ids.
// Entries missing from the map mean "no picture" or "hidden" -> caller shows the default avatar.
export function useAvatars(userIds) {
  const [avatars, setAvatars] = useState({});
  const key = (userIds || []).slice().sort().join(",");
  useEffect(() => {
    let cancelled = false;
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setAvatars({});
      return;
    }
    resolveAvatars(ids).then((map) => {
      if (!cancelled) setAvatars(map);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return avatars;
}

// Owner-only: read the caller's own ProfilePicture record and produce a preview
// signed URL. The owner sees their picture regardless of the visibility toggle.
export async function getOwnProfilePicture(userId) {
  if (!userId) return null;
  try {
    // Newest record wins, so a replaced picture is the one that comes back.
    const res = await base44.entities.ProfilePicture.filter(
      { user_id: userId },
      { sort: "-updated_date", limit: 1 }
    );
    const rec = res.items?.[0];
    if (!rec || !rec.file_uri) return null;
    let url = null;
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
        file_uri: rec.file_uri,
        expires_in: 3600,
      });
      url = signed_url;
    } catch (e) {}
    return { id: rec.id, file_uri: rec.file_uri, visible: !!rec.visible, url };
  } catch (e) {
    return null;
  }
}