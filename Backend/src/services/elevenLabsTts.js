import { config } from "../config.js";

// Pip's voice option: ElevenLabs text-to-speech.
// Model "eleven_flash_v2_5" is the fast one made for conversations (about 75 ms of model time).
// One request speaks the whole reply, so no splitting is needed. Returns MP3 audio.
//
// Settings (all optional, in Backend/.env):
//   ELEVENLABS_API_KEY    your key (or save it as elevenlabsApiKey in Backend/config.json)
//   ELEVENLABS_VOICE_ID   which voice speaks (default: Rachel, a free "premade" voice)
//   ELEVENLABS_MODEL      default eleven_flash_v2_5
//   ELEVENLABS_BASE_URL   only for tests with a fake server
const MODEL = process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5";
const DEFAULT_VOICE = "21m00Tcm4TlvDq8ikWAM"; // Rachel
const MAX_CHARS = 2500; // Pip's replies are short; this just protects your credits

export const elevenLabsReady = () => Boolean(config.elevenlabsApiKey);

export async function elevenLabsTextToSpeech(text, voiceId) {
  const input = String(text || "").replace(/\s+/g, " ").trim().slice(0, MAX_CHARS);
  if (!input) throw new Error("Nothing to say");
  const voice = voiceId || process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE;
  const base = process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io";

  const res = await fetch(`${base}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": config.elevenlabsApiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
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
