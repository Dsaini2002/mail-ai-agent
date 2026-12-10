// Voice provider: Groq (Orpheus). Fast and has a free tier.
// Groq accepts at most 200 characters per request, so longer text is cut at sentence ends
// and the audio pieces are joined into one WAV.
// Before the first use, open the Groq Playground, choose "Orpheus English" and accept its terms once.
const MODEL = process.env.GROQ_TTS_MODEL || "canopylabs/orpheus-v1-english";
const MAX = 190;

export function splitForGroq(text) {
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
export function joinWavs(buffers) {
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

export default {
  id: "groq",
  name: "Groq (Orpheus)",
  description: "Fast, natural English voice with a free tier.",
  needsKey: true,
  keyPlaceholder: "gsk_...",
  keyLink: ["https://console.groq.com/keys", "Get a key on groq.com"],
  voices: ["hannah", "autumn", "diana", "austin", "daniel", "troy"].map((v) => ({ id: v, name: v[0].toUpperCase() + v.slice(1) })),
  defaultVoice: "hannah",
  async check(key) {
    const base = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";
    const ok = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${String(key).trim()}` } }).then((r) => r.ok).catch(() => false);
    return ok ? "" : "Groq API key is not valid (it should start with gsk_)";
  },
  ready: ({ key }) => Boolean(key),
  async speak(text, { key, voice }) {
    const pieces = splitForGroq(text);
    const wavs = await Promise.all(pieces.map((p) => one(p, key, voice || this.defaultVoice)));
    return joinWavs(wavs);
  },
};
