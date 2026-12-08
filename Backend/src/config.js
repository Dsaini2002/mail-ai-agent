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
  get groqApiKey() { return saved.groqApiKey || process.env.GROQ_API_KEY || ""; },
  get groqSkipped() { return Boolean(saved.groqSkipped); },
  get frontendUrl() { return process.env.FRONTEND_URL || "/"; },
};

export function status() {
  const google = Boolean(config.googleClientId && config.googleClientSecret);
  const gemini = Boolean(config.geminiApiKey);
  const groq = Boolean(config.groqApiKey);
  // Groq (Pip's voice) is optional: the setup page asks once, and you can skip it
  return { google, gemini, groq, groqAsked: groq || config.groqSkipped, done: google && gemini, redirectUri: config.googleRedirectUri };
}

export function save(values) {
  for (const key of ["googleClientId", "googleClientSecret", "geminiApiKey", "groqApiKey"]) {
    if (typeof values[key] === "string" && values[key].trim()) saved[key] = values[key].trim();
  }
  if (values.groqSkipped === true) saved.groqSkipped = true;
  write();
}
