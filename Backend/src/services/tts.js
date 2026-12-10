import { elevenLabsReady, elevenLabsTextToSpeech } from "./elevenLabsTts.js";
import { textToSpeech as geminiTextToSpeech } from "./gemini.js";

// Pip's voice. ElevenLabs speaks every reply (English). If no ElevenLabs key is set, or it fails
// or runs out of credits, Gemini's voice is the backup so Pip doesn't go silent (turn off with TTS_FALLBACK=off).
let blockedUntil = 0; // after a limit or bad key, ElevenLabs rests until this time

export async function speak(text) {
  if (elevenLabsReady() && Date.now() > blockedUntil) {
    try {
      return await elevenLabsTextToSpeech(text);
    } catch (err) {
      console.warn("ElevenLabs voice failed:", err.message);
      if (err.status === 429 || err.quota) blockedUntil = Date.now() + (err.retryAfter || 120) * 1000;
      if (err.status === 401) blockedUntil = Date.now() + 10 * 60 * 1000;
      if (process.env.TTS_FALLBACK === "off") {
        const e = new Error(err.userMessage || "Pip's voice (ElevenLabs) isn't working right now.");
        e.status = err.status === 429 ? 429 : 502;
        throw e;
      }
    }
  }
  return geminiTextToSpeech(text); // backup voice
}

// Speak a piece of text, remembering it. If the same text is asked for again (even while it is still being made),
// the same audio is reused. The voice-assistant route starts speaking the reply right when Gemini's text is ready,
// so by the time the browser asks, the audio is already on its way.
const cache = new Map(); // text -> Promise<Buffer>
export function speakCached(text) {
  const key = String(text || "").trim();
  let p = cache.get(key);
  if (!p) {
    const t0 = Date.now();
    p = speak(key).then((buf) => {
      console.info(`[voice] ${key.length} chars spoken in ${Date.now() - t0} ms`);
      return buf;
    });
    cache.set(key, p);
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    p.catch(() => cache.get(key) === p && cache.delete(key)); // never remember a failure
  }
  return p;
}

// What kind of audio is this? (ElevenLabs gives MP3, Gemini gives WAV)
export function audioType(buf) {
  return buf.subarray(0, 4).toString("ascii") === "RIFF" ? "audio/wav" : "audio/mpeg";
}
