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

// Ask Gemini for JSON that matches a JSON schema
export async function generateJson(prompt, schema) {
  const response = await ai().models.generateContent({
    model: TEXT_MODEL,
    contents: prompt,
    config: { responseMimeType: "application/json", responseJsonSchema: schema },
  });
  return JSON.parse(response.text);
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

// Text -> Speech (returns a WAV buffer: 24 kHz, mono, 16-bit)
export async function textToSpeech(text, voice = TTS_VOICE) {
  const response = await ai().models.generateContent({
    model: TTS_MODEL,
    contents: [{ role: "user", parts: [{ text }] }],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { voice } },
    },
  });
  const data = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!data) throw new Error("Gemini returned no audio");
  return Buffer.from(data, "base64");
}
