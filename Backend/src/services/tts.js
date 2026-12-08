import { groqReady, groqTextToSpeech } from "./groqTts.js";
import { textToSpeech as geminiTextToSpeech } from "./gemini.js";

// Pip's voice. Groq speaks every reply (English). If Groq isn't set up or fails,
// Gemini's voice is used as a backup so Pip doesn't go silent (turn off with TTS_FALLBACK=off).
let groqBlockedUntil = 0;

export async function speak(text) {
  if (groqReady() && Date.now() > groqBlockedUntil) {
    try {
      return await groqTextToSpeech(text);
    } catch (err) {
      console.warn("Groq voice failed:", err.message);
      if (err.status === 429) groqBlockedUntil = Date.now() + (err.retryAfter || 60) * 1000;
      if (process.env.TTS_FALLBACK === "off") {
        const e = new Error(err.userMessage || (err.status === 429 ? "Pip's voice limit (Groq) is reached for now. Replies still show as text." : "Pip's voice (Groq) isn't working right now."));
        e.status = err.status === 429 ? 429 : 502;
        throw e;
      }
    }
  }
  return geminiTextToSpeech(text); // backup voice
}
