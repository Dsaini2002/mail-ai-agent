import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";

let client = null;
const ai = () =>
  (client ||= new GoogleGenAI({
    apiKey: config.geminiApiKey,
    ...(process.env.GEMINI_BASE_URL && { httpOptions: { baseUrl: process.env.GEMINI_BASE_URL } }), // optional, for testing
  }));
export const resetGemini = () => (client = null);

const STT_MODEL = process.env.GEMINI_STT_MODEL || "gemini-3.5-transcribe";
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts";
const TTS_VOICE = process.env.GEMINI_TTS_VOICE || "Kore";
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite";

// Ask Gemini for JSON that matches a JSON schema.
// Gemini is sometimes busy ("503 high demand"): retry quickly, then try backup models,
// and if all are busy give a friendly message instead of the raw error.
const TEXT_MODELS = (process.env.GEMINI_TEXT_MODELS || `${TEXT_MODEL},gemini-2.5-flash-lite,gemini-2.5-flash`)
  .split(",").map((m) => m.trim()).filter((m, i, a) => m && a.indexOf(m) === i);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isBusy = (err) => /\b(503|500|502|504|UNAVAILABLE|overloaded|high demand|INTERNAL|DEADLINE|ECONNRESET|ETIMEDOUT|fetch failed)\b/i.test(`${err?.status} ${err?.message}`);
const isMissingModel = (err) => /\b(404|NOT_FOUND)\b|not found for API version|is not supported/i.test(`${err?.status} ${err?.message}`);
const isRateLimit = (err) => /\b(429|RESOURCE_EXHAUSTED)\b/i.test(`${err?.status} ${err?.message}`);

export async function generateJson(prompt, schema) {
  let lastErr;
  for (const model of TEXT_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai().models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: "application/json", responseJsonSchema: schema },
        });
        return JSON.parse(response.text);
      } catch (err) {
        lastErr = err;
        if (isBusy(err) && attempt === 0) { await sleep(700 + Math.random() * 500); continue; } // one quick retry
        if (isBusy(err) || isMissingModel(err) || isRateLimit(err)) break; // try the next model
        throw err; // a real problem (bad key, bad request): show it
      }
    }
  }
  if (isRateLimit(lastErr)) {
    throw Object.assign(new Error("Gemini's free limit is used up for now. Please try again in a minute."), { status: 429, code: "ai_quota" });
  }
  throw Object.assign(new Error("Gemini is very busy right now. Please say that again in a few seconds."), { status: 503, code: "ai_busy" });
}

// Speech -> Text
export async function speechToText(audioBuffer, mimeType) {
  const response = await ai().models.generateContent({
    model: STT_MODEL,
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { data: audioBuffer.toString("base64"), mimeType } }],
      },
    ],
  });
  return (response.text || "").trim();
}

// ---------- Text -> Speech ----------
// Each Gemini voice model has its own daily limit, so when one runs out we use the next one.
const TTS_MODELS = (process.env.GEMINI_TTS_MODELS || `${TTS_MODEL},gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts`)
  .split(",").map((m) => m.trim()).filter((m, i, a) => m && a.indexOf(m) === i);
// model -> time it can be used again (saved, so a restart doesn't waste time retrying a used-up model)
const QUOTA_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "voice-quota.json");
const blockedUntil = new Map(Object.entries((() => { try { return JSON.parse(fs.readFileSync(QUOTA_FILE, "utf8")); } catch { return {}; } })()));
function saveBlocked() {
  try {
    fs.mkdirSync(path.dirname(QUOTA_FILE), { recursive: true });
    fs.writeFileSync(QUOTA_FILE, JSON.stringify(Object.fromEntries([...blockedUntil].filter(([, t]) => t > Date.now()))));
  } catch {}
}

// Daily limits reset at midnight Pacific time
function nextPacificMidnight() {
  const now = new Date();
  const la = new Date(now.toLocaleString("en-US", { timeZone: "America/Los_Angeles" }));
  const next = new Date(la);
  next.setHours(24, 0, 30, 0);
  return now.getTime() + (next - la);
}

function retryDelayMs(err) {
  const m = String(err.message || "").match(/"retryDelay":"(\d+)s"/) || String(err.message || "").match(/retry in ([\d.]+)s/);
  return m ? Number(m[1]) * 1000 : null;
}

// Old TTS models return raw PCM; give the browser a proper WAV file
function toWav(buf, mimeType = "") {
  if (buf.subarray(0, 4).toString() === "RIFF") return buf;
  const rate = Number(mimeType.match(/rate=(\d+)/)?.[1]) || 24000;
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + buf.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(buf.length, 40);
  return Buffer.concat([h, buf]);
}

async function ttsWithModel(model, text, voice) {
  const newStyle = /^gemini-3\.[5-9]/.test(model); // newest models take { voice }, older ones a prebuilt voice name
  const response = await ai().models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text }] }],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: newStyle ? { voice } : { prebuiltVoiceConfig: { voiceName: voice } } },
    },
  });
  const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) throw new Error("Gemini returned no audio");
  return toWav(Buffer.from(part.inlineData.data, "base64"), part.inlineData.mimeType);
}

// Returns a WAV buffer. Throws { status: 429, code: "voice_quota" } when every voice model is used up.
export async function textToSpeech(text, voice = TTS_VOICE) {
  let lastErr;
  for (const model of TTS_MODELS) {
    if ((blockedUntil.get(model) || 0) > Date.now()) continue;
    try {
      return await ttsWithModel(model, text, voice);
    } catch (err) {
      lastErr = err;
      const msg = String(err.message || "");
      const status = err.status || Number(msg.match(/"code":(\d{3})/)?.[1]) || 0;
      if (status === 429 || /RESOURCE_EXHAUSTED/.test(msg)) {
        const perDay = /PerDay|per day/i.test(msg);
        blockedUntil.set(model, perDay ? nextPacificMidnight() : Date.now() + (retryDelayMs(err) || 60000));
        saveBlocked();
        console.warn(`Voice model ${model} hit its limit, trying the next one`);
        continue;
      }
      if (status === 404 || status === 400 || /not found|not supported/i.test(msg)) {
        blockedUntil.set(model, Date.now() + 60 * 60 * 1000); // model not available for this key
        console.warn(`Voice model ${model} isn't available: ${msg.slice(0, 120)}`);
        continue;
      }
      throw err;
    }
  }
  const resetAt = Math.min(...TTS_MODELS.map((m) => blockedUntil.get(m) || Infinity));
  const e = new Error(
    `Pip's free daily voice limit is used up${isFinite(resetAt) ? ` (it resets around ${new Date(resetAt).toLocaleTimeString("en-US", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })} IST)` : ""}. Replies still show as text. To remove the limit, turn on billing for your Gemini API key in Google AI Studio.`
  );
  e.status = 429;
  e.code = "voice_quota";
  e.resetAt = isFinite(resetAt) ? new Date(resetAt).toISOString() : null;
  e.cause = lastErr;
  throw e;
}

export const voiceStatus = () =>
  TTS_MODELS.map((m) => ({ model: m, available: (blockedUntil.get(m) || 0) <= Date.now(), until: blockedUntil.get(m) ? new Date(blockedUntil.get(m)).toISOString() : null }));
