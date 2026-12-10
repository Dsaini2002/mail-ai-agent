import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(__dirname, "..", "config.json");

// Keys saved from the setup page (config.json) win over .env
let saved = {};
try {
  saved = JSON.parse(fs.readFileSync(FILE, "utf8"));
} catch {}

if (!saved.sessionSecret && !process.env.SESSION_SECRET) {
  saved.sessionSecret = crypto.randomBytes(32).toString("hex");
  write();
}

function write() {
  fs.writeFileSync(FILE, JSON.stringify(saved, null, 2), { mode: 0o600 });
}

const PORT = process.env.PORT || 3000;

export const config = {
  get port() { return PORT; },
  get sessionSecret() { return saved.sessionSecret || process.env.SESSION_SECRET; },
  get googleClientId() { return saved.googleClientId || process.env.GOOGLE_CLIENT_ID || ""; },
  get googleClientSecret() { return saved.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET || ""; },
  get googleRedirectUri() {
    return process.env.GOOGLE_REDIRECT_URI || `http://localhost:${PORT}/auth/google/callback`;
  },
  get geminiApiKey() { return saved.geminiApiKey || process.env.GEMINI_API_KEY || ""; },
  get elevenlabsApiKey() { return saved.elevenlabsApiKey || process.env.ELEVENLABS_API_KEY || ""; },
  get elevenlabsVoiceId() { return saved.elevenlabsVoiceId || process.env.ELEVENLABS_VOICE_ID || ""; },
  get voiceSkipped() { return Boolean(saved.voiceSkipped || saved.groqSkipped); }, // groqSkipped: older saves
  get frontendUrl() { return process.env.FRONTEND_URL || "/"; },
};

export function status() {
  const google = Boolean(config.googleClientId && config.googleClientSecret);
  const gemini = Boolean(config.geminiApiKey);
  const elevenlabs = Boolean(config.elevenlabsApiKey);
  // Pip's voice (ElevenLabs) is optional: the setup page asks once, and you can skip it
  return { google, gemini, elevenlabs, voiceAsked: elevenlabs || config.voiceSkipped, done: google && gemini, redirectUri: config.googleRedirectUri };
}

// ---- Settings page: change or remove one key ----
const SETTING_KEYS = {
  gemini: "geminiApiKey", elevenlabs: "elevenlabsApiKey", elevenlabsVoice: "elevenlabsVoiceId",
  googleId: "googleClientId", googleSecret: "googleClientSecret",
};
export const settingNames = Object.keys(SETTING_KEYS);
const mask = (v) => (v ? (v.length > 8 ? `••••${v.slice(-4)}` : "••••") : "");

// For each setting: is it set, a masked hint (never the full key), and where it comes from
export function keyInfo() {
  const env = { gemini: process.env.GEMINI_API_KEY, elevenlabs: process.env.ELEVENLABS_API_KEY, elevenlabsVoice: process.env.ELEVENLABS_VOICE_ID, googleId: process.env.GOOGLE_CLIENT_ID, googleSecret: process.env.GOOGLE_CLIENT_SECRET };
  const out = {};
  for (const [name, key] of Object.entries(SETTING_KEYS)) {
    const fromSaved = saved[key], value = fromSaved || env[name] || "";
    out[name] = { set: Boolean(value), hint: name === "elevenlabsVoice" ? value : mask(value), source: fromSaved ? "saved" : value ? "env" : "none" };
  }
  return out;
}

export function setKey(name, value) {
  const key = SETTING_KEYS[name];
  if (!key) throw new Error("Unknown setting");
  const v = String(value || "").trim();
  if (v) saved[key] = v;
  else delete saved[key];
  if (name === "elevenlabs" && !v) saved.voiceSkipped = true; // removed on purpose: don't ask again on the setup page
  write();
}

export function save(values) {
  for (const key of ["googleClientId", "googleClientSecret", "geminiApiKey", "elevenlabsApiKey"]) {
    if (typeof values[key] === "string" && values[key].trim()) saved[key] = values[key].trim();
  }
  if (values.voiceSkipped === true) saved.voiceSkipped = true;
  write();
}
