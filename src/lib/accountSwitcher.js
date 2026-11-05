import { base44 } from "@/api/base44Client";

// Remembers which accounts have signed in on this device, so an admin can get back
// to one quickly. Only labels are kept here: never a session token. Choosing an
// account signs the current session out and returns to the sign-in screen with that
// email filled in, so every account is entered with its own password.
const REGISTRY_KEY = "raveup_saved_accounts";

// Account switching belongs to administrators. The role comes from the server
// (auth.me()), so nothing kept in the browser can grant it.
export const canSwitchAccounts = (user) => user?.role === "admin";

const persist = (accounts) => {
  window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(accounts));
};

// Earlier builds kept each account's raw session token beside its label. Those
// tokens are dropped the first time the registry is read.
const sanitize = (accounts) =>
  accounts
    .filter((a) => a && typeof a.id === "string" && a.id)
    .map(({ token, ...rest }) => rest);

export const savedAccounts = () => {
  try {
    const raw = window.localStorage.getItem(REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const clean = sanitize(parsed);
    const hadTokens = parsed.some((a) => a && "token" in a);
    if (hadTokens || clean.length !== parsed.length) persist(clean);
    return clean;
  } catch (e) {
    return [];
  }
};

export const rememberActiveAccount = (user) => {
  if (!canSwitchAccounts(user)) return;
  const account = {
    id: user.id,
    email: user.email || "",
    name: user.display_name || user.full_name || user.email || "Account",
    role: user.role,
    characterId: user.character_avatar || null,
  };
  persist([account, ...savedAccounts().filter((a) => a.id !== user.id)]);
};

// Ends this session and sends the sign-in screen to the chosen account, with its
// email prefilled. No token is handed over: the password is required again.
export const switchToAccount = (id) => {
  const account = savedAccounts().find((a) => a.id === id);
  if (!account || !account.email) return false;
  base44.auth.logout(`/login?email=${encodeURIComponent(account.email)}`);
  return true;
};