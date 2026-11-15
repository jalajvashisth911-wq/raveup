// One source of truth for the app's legal details and document versions.
// Bump a version when that document changes: everyone is then asked to accept it
// again at the legal gate, and the acceptance is stored with the version they said
// yes to.
export const LEGAL = {
  organization: "RAVEUP",
  address: "89 Church St",
  contactEmail: "jalajvashith911@gmail.com",

  termsVersion: "2026-10-21",
  termsEffective: "21 October 2026",

  privacyVersion: "2026-11-15",
  privacyEffective: "15 November 2026",

  // Safety records (reports, moderation actions, appeals) are kept this long after
  // an account is deleted, then purge. Set by the app owner.
  safetyRetentionMonths: 12,
};