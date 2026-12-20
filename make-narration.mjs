// Makes Pip's narration for the website with Groq, once, on your own computer.
// This is ONE file: it needs nothing else from the project.
//
// How to use (PowerShell):
//   1. Save this file as  D:\Mail AI Agent\make-narration.mjs
//   2. cd "D:\Mail AI Agent"
//   3. $env:GROQ_API_KEY="your real gsk_ key"
//   4. node make-narration.mjs hannah
//      (voices: hannah, autumn, diana, austin, daniel, troy)
//
// It writes docs/assets/narration-1.wav and narration-2.wav next to this file.
// Keep the lines below the same as SCRIPT in docs/index.html.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "docs", "assets");
const key = process.env.GROQ_API_KEY;
const voice = process.argv[2] || "hannah";

const LINES = [
  "Hi, I'm Pip. Welcome to AI Mail Agent, a voice-first Gmail assistant.",
  "You simply talk to your inbox. Ask what's new, and I find the emails that matter, summarize them, write replies, set reminders, and even check for scams, all hands-free.",
];

const MODEL = process.env.GROQ_TTS_MODEL || "canopylabs/orpheus-v1-english";
const MAX = 190;

function splitForGroq(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  const sentences = t.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [t];
  const out = [];
  let cur = "";
  const push = (s) => { if (s.trim()) out.push(s.trim()); };
  for (const s of sentences) {
    if ((cur + s).length > MAX) { push(cur); cur = ""; }
    if (s.length > MAX) {
      let part = "";
      for (const w of s.split(/\s+/)) {
        if ((part + " " + w).length > MAX) { push(part); part = w; } else part = part ? part + " " + w : w;
      }
      cur = part ? part + " " : "";
    } else cur += s;
  }
  push(cur);
  return out;
}

// Join several WAV files (same format) into one
function joinWavs(buffers) {
  if (buffers.length === 1) return buffers[0];
  const parts = buffers.map((b) => {
    let pos = 12, fmt = null;
    while (pos + 8 <= b.length) {
      const id = b.toString("ascii", pos, pos + 4);
      let size = b.readUInt32LE(pos + 4);
      if (id === "fmt ") fmt = b.subarray(pos + 8, pos + 8 + size);
      if (id === "data") {
        if (pos + 8 + size > b.length) size = b.length - pos - 8; // streamed files can claim a huge size
        return { fmt, data: b.subarray(pos + 8, pos + 8 + size) };
      }
      pos += 8 + size + (size % 2);
    }
    throw new Error("Groq returned audio Pip can't read");
  });
  const data = Buffer.concat(parts.map((p) => p.data));
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVE", 8);
  header.write("fmt ", 12); header.writeUInt32LE(16, 16); parts[0].fmt.copy(header, 20, 0, 16);
  header.write("data", 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

async function one(text, key, voice) {
  const base = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";
  const res = await fetch(`${base}/audio/speech`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, input: text, voice, response_format: "wav" }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const err = new Error(`Groq error ${res.status}: ${body.slice(0, 300)}`);
    err.status = res.status;
    err.retryAfter = Number(res.headers.get("retry-after")) || 0;
    if (res.status === 401) err.userMessage = "The Groq API key is not valid.";
    else if (/terms/i.test(body)) err.userMessage = "Groq needs you to accept the Orpheus terms once: open the Groq Playground, choose Orpheus English, and accept.";
    else if (res.status === 429) err.userMessage = "Groq's limit is used up for now.";
    err.quota = res.status === 429;
    throw err;
  }
  return Buffer.from(await res.arrayBuffer());
}


if (!key || key.includes("...")) { console.error('Set your real key first:  $env:GROQ_API_KEY="gsk_..."'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
for (let i = 0; i < LINES.length; i++) {
  process.stdout.write(`Line ${i + 1}/${LINES.length} (${voice})... `);
  try {
    const wavs = await Promise.all(splitForGroq(LINES[i]).map((p) => one(p, key, voice)));
    const wav = joinWavs(wavs);
    fs.writeFileSync(path.join(out, `narration-${i + 1}.wav`), wav);
    console.log(`saved ${(wav.length / 1024).toFixed(0)} KB`);
  } catch (e) {
    console.log("failed");
    console.error(e.userMessage || e.message);
    process.exit(1);
  }
}
console.log("Done. Files are in docs/assets. Now: git add docs ; git commit -m 'Add Groq narration' ; git push origin main");