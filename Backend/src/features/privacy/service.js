import { createUserStore } from "../../shared/userStore.js";

// Per-user settings (privacy mode is ON by default)
const settings = createUserStore("settings", { privacyMode: true, alerts: true });
export const getSettings = (email) => settings.load(email);
export const updateSettings = (email, patch) =>
  settings.update(email, (s) => {
    for (const k of ["privacyMode", "alerts"]) if (typeof patch[k] === "boolean") s[k] = patch[k];
    return s;
  });

const SENSITIVE = [
  /\b(otp|one[- ]?time (pass(word|code)?|code)|verification code|security code|login code|sign[- ]?in code|auth(entication)? code|2fa|two[- ]factor)\b/i,
  /\b(password|passcode|reset your password|pin)\b/i,
  /\b(cvv|card number|account number|a\/c (no|number)|ifsc|net ?banking|upi pin|aadhaar|pan card|ssn|social security)\b/i,
  /\b\d{4,8}\b[^.\n]{0,40}\b(is your|code|otp)\b/i,
];

// Emails Pip should never read out loud (OTPs, passwords, bank details)
export function isSensitive({ subject = "", snippet = "", text = "" } = {}) {
  const all = `${subject}\n${snippet}\n${text.slice(0, 2000)}`;
  return SENSITIVE.some((r) => r.test(all));
}

export function canSpeak(email, userEmail) {
  return !getSettings(userEmail).privacyMode || !isSensitive(email);
}
