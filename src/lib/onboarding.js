// Device-level first-launch state for the welcome gate: whether the person has
// accepted the Terms & Conditions here, and a phone number typed before there was
// an account to attach it to.
const TERMS_KEY = "raveup_terms_accepted";
const PHONE_KEY = "raveup_pending_phone";

export const hasAcceptedTerms = () => {
  try {
    return localStorage.getItem(TERMS_KEY) === "true";
  } catch {
    return false;
  }
};

export const acceptTerms = () => {
  try {
    localStorage.setItem(TERMS_KEY, "true");
  } catch {
    // Storage blocked (private browsing): the gate simply asks again next launch.
  }
};

export const rememberPhone = (phone) => {
  try {
    localStorage.setItem(PHONE_KEY, phone);
  } catch {
    // Same as above.
  }
};

export const getPendingPhone = () => {
  try {
    return localStorage.getItem(PHONE_KEY) || "";
  } catch {
    return "";
  }
};

export const clearPendingPhone = () => {
  try {
    localStorage.removeItem(PHONE_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
};

// What the person typed at the welcome gate: their email and the date they were
// born. It rides along until the account exists, then lands on the user record.
const SIGNUP_KEY = "raveup_pending_signup";

// Door policy for the nights this app covers.
export const MIN_AGE = 19;

export const ageFromDate = (dateStr) => {
  if (!dateStr) return null;
  const born = new Date(dateStr);
  if (Number.isNaN(born.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const beforeBirthday =
    today.getMonth() < born.getMonth() ||
    (today.getMonth() === born.getMonth() && today.getDate() < born.getDate());
  if (beforeBirthday) age -= 1;
  return age;
};

export const rememberSignup = ({ email, birthDate }) => {
  try {
    localStorage.setItem(SIGNUP_KEY, JSON.stringify({ email, birthDate }));
  } catch {
    // Storage blocked: the register page simply asks for the email again.
  }
};

export const getPendingSignup = () => {
  try {
    const raw = localStorage.getItem(SIGNUP_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const clearPendingSignup = () => {
  try {
    localStorage.removeItem(SIGNUP_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
};