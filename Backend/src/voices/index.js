import gemini from "./geminiVoice.js";
import groq from "./groqVoice.js";
import elevenlabs from "./elevenLabsVoice.js";
import { config } from "../config.js";
import * as store from "./voiceConfig.js";

// ===== Pip's voice providers =====
// Each provider is one file in this folder. To add a new one (for example OpenAI voices):
//   1. copy groqVoice.js to a new file and change the code inside
//   2. add it to the list below
// It then shows up in Settings by itself, with its own key, voice and Test button.
export const PROVIDERS = [elevenlabs, groq, gemini];
export const providerById = (id) => PROVIDERS.find((p) => p.id === id);

// The key a provider uses. Voice settings first, then the older places (config.json / .env)
export function keyOf(id) {
  const own = store.getKey(id);
  if (own) return own;
  if (id === "elevenlabs") return config.elevenlabsApiKey;
  if (id === "groq") return process.env.GROQ_API_KEY || "";
  return "";
}
export const voiceOf = (id) => {
  const own = store.getVoice(id);
  if (own) return own;
  if (id === "elevenlabs") return config.elevenlabsVoiceId || "";
  if (id === "groq") return process.env.GROQ_TTS_VOICE || "";
  return "";
};
export const isReady = (p) => p.ready({ key: keyOf(p.id) });

// Which provider speaks: the one chosen in Settings, or the first one that is ready
export function selectedProvider() {
  const chosen = providerById(store.getProvider());
  if (chosen && isReady(chosen)) return chosen;
  return PROVIDERS.find(isReady) || gemini;
}

// A provider that hit its limit or has a bad key rests for a while
const resting = new Map();
export const resetRest = () => resting.clear();

export function speakWith(p, text) {
  return p.speak(text, { key: keyOf(p.id), voice: voiceOf(p.id) });
}

// Say it with the chosen voice. If that fails (limit, bad key), Gemini's voice is the backup,
// so Pip doesn't go silent. Set TTS_FALLBACK=off in .env to turn the backup off.
export async function speak(text) {
  const p = selectedProvider();
  if (p.id !== "gemini" && Date.now() < (resting.get(p.id) || 0)) return speakWith(gemini, text);
  try {
    return await speakWith(p, text);
  } catch (err) {
    console.warn(`${p.name} voice failed:`, err.message);
    if (err.status === 429 || err.quota) resting.set(p.id, Date.now() + (err.retryAfter || 120) * 1000);
    if (err.status === 401) resting.set(p.id, Date.now() + 10 * 60 * 1000);
    if (p.id === "gemini" || process.env.TTS_FALLBACK === "off") {
      if (err.userMessage) { const e = new Error(err.userMessage); e.status = err.status === 429 ? 429 : 502; throw e; }
      throw err;
    }
    return speakWith(gemini, text);
  }
}

// What the Settings page shows for each provider (never the full key)
const hint = (v) => (v ? (v.length > 8 ? `••••${v.slice(-4)}` : "••••") : "");
export function describeProviders() {
  const chosen = selectedProvider().id;
  return PROVIDERS.map((p) => {
    const key = keyOf(p.id);
    return {
      id: p.id, name: p.name, description: p.description,
      needsKey: p.needsKey, keyPlaceholder: p.keyPlaceholder || "", keyLink: p.keyLink || null,
      keySet: Boolean(key), keyHint: hint(key), keySource: store.getKey(p.id) ? "saved" : key ? "other" : "none",
      ready: isReady(p), selected: p.id === chosen,
      voices: p.voices, voiceHint: p.voiceHint || "", voice: voiceOf(p.id) || p.defaultVoice,
    };
  });
}
