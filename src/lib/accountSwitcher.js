// Keeps the accounts signed in on this device so the owner can hop between their
// own profiles without typing a password. Nothing leaves the device: each account's
// session token is stored in the same local storage the app already uses for the
// signed-in session.
const REGISTRY_KEY = "raveup_saved_accounts";
const TOKEN_KEYS = ["base44_access_token", "token"];

// Account switching belongs to the app owner only. Everyone else who signs up or
// opens a shared link never sees the switcher, and nothing is stored for them.
const OWNER_IDS = ["6ac692030914150aa0597657", "6ad8440bfd1fdf381ddf5f41"];

export const canSwitchAccounts = (user) => !!user?.id && OWNER_IDS.includes(user.id);

const activeToken = () => {
  for (const key of TOKEN_KEYS) {
    const value = window.localStorage.getItem(key);
    if (value) return value;
  }
  return null;
};

export const savedAccounts = () => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(REGISTRY_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
};

const persist = (accounts) => {
  window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(accounts));
};

// Called whenever an account is signed in, so it shows up in the long-press switcher
// the next time it is needed.
export const rememberActiveAccount = (user) => {
  if (!canSwitchAccounts(user)) return;
  const token = activeToken();
  if (!token) return;

  const account = {
    id: user.id,
    email: user.email || "",
    name: user.display_name || user.full_name || user.email || "Account",
    role: user.role,
    characterId: user.character_avatar || null,
    token,
  };
  persist([account, ...savedAccounts().filter((a) => a.id !== user.id)]);
};

// Swaps the device session to another saved account and reloads so every screen
// loads as that account.
export const switchToAccount = (id) => {
  const account = savedAccounts().find((a) => a.id === id);
  if (!account) return false;
  TOKEN_KEYS.forEach((key) => window.localStorage.setItem(key, account.token));
  window.location.href = "/profile";
  return true;
};