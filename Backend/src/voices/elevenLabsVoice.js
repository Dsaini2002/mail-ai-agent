// Voice provider: ElevenLabs. Very natural voices; model "eleven_flash_v2_5" is the fast one made for conversations.
// One request speaks the whole text. Returns MP3 audio.
// The free plan has a small monthly limit and only some voices work through the API.
//   ELEVENLABS_MODEL / ELEVENLABS_BASE_URL (tests) can be set in Backend/.env
import { checkElevenLabs } from "../services/keyCheck.js";

const MODEL = process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5";
const DEFAULT_VOICE = "21m00Tcm4TlvDq8ikWAM"; // Rachel
const MAX_CHARS = 2500; // Pip's replies are short; this just protects your credits

async function speakEleven(text, key, voiceId) {
  const input = String(text || "").replace(/\s+/g, " ").trim().slice(0, MAX_CHARS);
  if (!input) throw new Error("Nothing to say");
  const voice = voiceId || DEFAULT_VOICE;
  const base = process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io";

  const res = await fetch(`${base}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text: input,
      model_id: MODEL,
      language_code: "en", // English only
      voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: 1 },
    }),
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const err = new Error(`ElevenLabs error ${res.status}: ${body.slice(0, 300)}`);
    err.status = res.status;
    err.retryAfter = Number(res.headers.get("retry-after")) || 0;
    if (res.status === 401) err.userMessage = "The ElevenLabs API key is not valid. Check ELEVENLABS_API_KEY.";
    else if (/quota_exceeded|insufficient|credits/i.test(body)) err.userMessage = "Your ElevenLabs credits are used up for now.";
    else if (/voice.*(not found|library|paid)|paid_plan_required|voice_not_found/i.test(body))
      err.userMessage = "This ElevenLabs voice isn't available on your plan. Set ELEVENLABS_VOICE_ID to one of your own voices.";
    err.quota = res.status === 429 || /quota_exceeded|insufficient|credits/i.test(body);
    throw err;
  }
  return Buffer.from(await res.arrayBuffer());
}

export default {
  id: "elevenlabs",
  name: "ElevenLabs",
  description: "The most natural voices. Free plan has a small monthly limit.",
  needsKey: true,
  keyPlaceholder: "sk_...",
  keyLink: ["https://elevenlabs.io/app/settings/api-keys", "Get a key on elevenlabs.io"],
  voices: null, // any voice ID from your ElevenLabs account
  voiceHint: "Voice ID (leave empty for the default voice). Find IDs at elevenlabs.io/app/voices",
  defaultVoice: "",
  check: checkElevenLabs,
  ready: ({ key }) => Boolean(key),
  speak: (text, { key, voice }) => speakEleven(text, key, voice), // MP3
};
