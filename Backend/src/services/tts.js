import { speak } from "../voices/index.js";
import { resetRest } from "../voices/index.js";

// Pip's voice. The provider is chosen in Settings (see the voices folder: one file per provider).
// This file only adds a memory on top, so the same sentence is never spoken twice.
export { speak };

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

// A voice key or voice changed: forget old limits and old audio so the new setting is used right away
export function resetVoice() {
  resetRest();
  cache.clear();
}

// What kind of audio is this? (ElevenLabs gives MP3, Groq and Gemini give WAV)
export function audioType(buf) {
  return buf.subarray(0, 4).toString("ascii") === "RIFF" ? "audio/wav" : "audio/mpeg";
}
