import { config } from "../config.js";
import { textToSpeech } from "../services/gemini.js";

// Voice provider: Gemini. Uses the same Gemini key as Pip's brain, so there is no separate key.
// Free keys have a small daily voice limit; Gemini tries a few voice models before giving up.
export default {
  id: "gemini",
  name: "Gemini",
  description: "Uses your Gemini key, nothing extra to add. Small free daily limit.",
  needsKey: false,
  voices: ["Kore", "Puck", "Zephyr", "Charon", "Fenrir", "Aoede", "Leda", "Orus"].map((v) => ({ id: v, name: v })),
  defaultVoice: "Kore",
  ready: () => Boolean(config.geminiApiKey),
  speak: (text, { voice }) => textToSpeech(text, voice || undefined), // WAV
};
