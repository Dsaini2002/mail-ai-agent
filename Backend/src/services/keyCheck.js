import { GoogleGenAI } from "@google/genai";

// Checks a key before it is saved. Each returns "" when fine, or a message to show the user.
export async function checkGemini(key) {
  try {
    await new GoogleGenAI({ apiKey: String(key).trim() }).models.list({ config: { pageSize: 1 } });
    return "";
  } catch {
    return "Gemini API key is not valid";
  }
}

export async function checkElevenLabs(key) {
  // a key limited to text-to-speech can't list models, so only a plain "invalid key" answer rejects it
  const r = await fetch(`${process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io"}/v1/models`, { headers: { "xi-api-key": String(key).trim() } }).catch(() => null);
  const body = r && !r.ok ? await r.text().catch(() => "") : "";
  return r && r.status === 401 && !/missing_permissions/i.test(body) ? "ElevenLabs API key is not valid" : "";
}

export const checkGoogleId = (id) =>
  /\.apps\.googleusercontent\.com$/.test(String(id).trim()) ? "" : "Client ID should end with .apps.googleusercontent.com";
