import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Pip's voice settings live in their own file, Backend/voice-settings.json (never uploaded to GitHub):
//   { "provider": "groq", "keys": { "groq": "gsk_..." }, "voices": { "groq": "hannah" } }
// Each voice provider has its own key and its own voice here, separate from the other keys in config.json.
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "voice-settings.json");

let data = { provider: "", keys: {}, voices: {} };
try {
  data = { ...data, ...JSON.parse(fs.readFileSync(FILE, "utf8")) };
} catch {}

const write = () => fs.writeFileSync(FILE, JSON.stringify(data, null, 2), { mode: 0o600 });

export const getProvider = () => data.provider || "";
export const getKey = (id) => data.keys?.[id] || "";
export const getVoice = (id) => data.voices?.[id] || "";

export function setProvider(id) { data.provider = id; write(); }
export function setKey(id, value) {
  data.keys = { ...data.keys };
  if (value) data.keys[id] = String(value).trim(); else delete data.keys[id];
  write();
}
export function setVoice(id, value) {
  data.voices = { ...data.voices };
  if (value) data.voices[id] = String(value).trim(); else delete data.voices[id];
  write();
}
