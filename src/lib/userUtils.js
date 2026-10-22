export function getDisplayName(user) {
  if (!user) return "Unknown";
  return user.data?.display_name || user.full_name || user.email?.split("@")[0] || "Raver";
}

// An email usually already carries the person's first name, so nobody has to type
// it: "sam.rave@mail.com" becomes "Sam". They can still change it in their profile.
export function firstNameFromEmail(email) {
  const local = (email || "").split("@")[0];
  if (!local) return "";
  const first = local.split(/[._\-+\d]+/).filter(Boolean)[0] || local;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

export function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

const GRADIENTS = [
  "from-fuchsia-500 to-purple-600",
  "from-cyan-500 to-blue-600",
  "from-pink-500 to-rose-600",
  "from-violet-500 to-indigo-600",
  "from-teal-500 to-emerald-600",
  "from-orange-500 to-red-600",
];

export function getAvatarGradient(name) {
  const idx = (name?.charCodeAt(0) || 0) % GRADIENTS.length;
  return GRADIENTS[idx];
}