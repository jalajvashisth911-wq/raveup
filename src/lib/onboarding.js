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