export function getDisplayName(user) {
  if (!user) return "Unknown";
  return user.data?.display_name || user.full_name || user.email?.split("@")[0] || "Raver";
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