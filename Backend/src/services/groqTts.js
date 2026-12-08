import { config } from "../config.js";

// Pip's voice: Groq text-to-speech (Orpheus, English only).
// Groq accepts at most 200 characters per request, so longer text is split into pieces,
// spoken in parallel, and joined back into one WAV.
const MODEL = process.env.GROQ_TTS_MODEL || "canopylabs/orpheus-v1-english";
export const GROQ_VOICES = ["hannah", "autumn", "diana", "austin", "daniel", "troy"];
const VOICE = GROQ_VOICES.includes(process.env.GROQ_TTS_VOICE) ? process.env.GROQ_TTS_VOICE : "hannah";
const MAX_CHARS = 200;

// Split at sentence ends, then commas, then spaces, so each piece is <= 200 characters
export function splitForTts(text, max = MAX_CHARS) {
  const words = String(text).replace(/\s+/g, " ").trim();
  const sentences = words.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [words];
  const pieces = [];
  let cur = "";
  const push = (s) => { if (s.trim()) pieces.push(s.trim()); };
  for (const sentence of sentences) {
    if ((cur + sentence).length <= max) { cur += sentence; continue; }
    push(cur); cur = "";
    if (sentence.length <= max) { cur = sentence; continue; }
    // very long sentence: break on commas / spaces
    let part = "";
    for (const w of sentence.split(/(?<=,)\s+|\s+/)) {
      if ((part + " " + w).trim().length > max) { push(part); part = w; }
      else part = (part + " " + w).trim();
    }
    cur = part + " ";
  }
  push(cur);
  return pieces;
}

// Join WAV files that share the same format into one WAV
export function joinWavs(buffers) {
  if (buffers.length === 1) return buffers[0];
  let fmt = null;
  const datas = [];
  for (const buf of buffers) {
    let off = 12;
    while (off + 8 <= buf.length) {
      const id = buf.toString("ascii", off, off + 4);
      let size = buf.readUInt32LE(off + 4);
      if (off + 8 + size > buf.length) size = buf.length - off - 8; // some streams write 0xFFFFFFFF
      if (id === "fmt " && !fmt) fmt = buf.subarray(off + 8, off + 8 + size);
      if (id === "data") datas.push(buf.subarray(off + 8, off + 8 + size));
      off += 8 + size + (size % 2);
    }
  }
  if (!fmt) throw new Error("Unexpected audio format from Groq");
  const data = Buffer.concat(datas);
  const head = Buffer.alloc(12 + 8 + fmt.length + 8);
  head.write("RIFF", 0);
  head.writeUInt32LE(head.length - 8 + data.length, 4);
  head.write("WAVE", 8);
  head.write("fmt ", 12);
  head.writeUInt32LE(fmt.length, 16);
  fmt.copy(head, 20);
  head.write("data", 20 + fmt.length);
  head.writeUInt32LE(data.length, 24 + fmt.length);
  return Buffer.concat([head, data]);
}

async function speakPiece(input, voice) {
  const res = await fetch(process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.groqApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, voice, input, response_format: "wav" }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const err = new Error(`Groq voice error ${res.status}: ${body.slice(0, 300)}`);
    err.status = res.status;
    err.retryAfter = Number(res.headers.get("retry-after")) || 0;
    if (/terms/i.test(body)) err.userMessage = "Open the Groq Playground once, pick the Orpheus English model and accept its terms.";
    throw err;
  }
  return Buffer.from(await res.arrayBuffer());
}

export const groqReady = () => Boolean(config.groqApiKey);

export async function groqTextToSpeech(text, voice = VOICE) {
  const pieces = splitForTts(text);
  if (!pieces.length) throw new Error("Nothing to say");
  const wavs = await Promise.all(pieces.map((p) => speakPiece(p, GROQ_VOICES.includes(voice) ? voice : VOICE)));
  return joinWavs(wavs);
}
