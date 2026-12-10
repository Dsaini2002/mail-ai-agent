import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "./src/config.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const savedConfigPath = path.join(here, "config.json");
const wantsTtsProbe = process.argv.includes("--tts");
const key = config.groqApiKey;

function keySource() {
  try {
    const saved = JSON.parse(fs.readFileSync(savedConfigPath, "utf8"));
    if (saved.groqApiKey) return "Backend/config.json (takes priority over .env)";
  } catch {}
  if (process.env.GROQ_API_KEY) return "Backend/.env or environment";
  return "none";
}

function reportHttpFailure(label, status, body) {
  let message = "";
  let code = "";
  try {
    const parsed = JSON.parse(body);
    message = parsed.error?.message || parsed.message || "";
    code = parsed.error?.code || "";
  } catch {}
  console.error(`${label}: HTTP ${status}${code ? ` (${code})` : ""}${message ? ` — ${message}` : ""}`);
  if (status === 401) console.error("Check that the key is a current Groq API key and replace any old key saved in Settings/config.json.");
  if (status === 403 && /terms/i.test(message)) console.error("Accept the Orpheus model terms in Groq Playground, then run this again.");
  if (status === 429) console.error("Groq reports a rate limit or quota limit. Wait for reset or check your Groq account limits.");
}

console.log("Pip voice diagnostics");
console.log(`Groq key source: ${keySource()}`);
console.log(`Groq key loaded: ${Boolean(key)}`);
console.log(`Gemini fallback key loaded: ${Boolean(config.geminiApiKey)}`);

if (!key) {
  console.error("No Groq key is available to this backend. Add it in app Settings or Backend/.env, then restart the backend.");
  process.exitCode = 1;
} else if (/your_key_here|placeholder|example/i.test(key)) {
  console.error("The loaded Groq key looks like a placeholder. Replace it with the actual key from Groq Console.");
  process.exitCode = 1;
} else {
  try {
    const auth = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!auth.ok) {
      reportHttpFailure("Groq key check failed", auth.status, await auth.text().catch(() => ""));
      process.exitCode = 1;
    } else {
      console.log("Groq key check: passed (Groq accepted the key).");
      if (wantsTtsProbe) {
        const model = process.env.GROQ_TTS_MODEL || "canopylabs/orpheus-v1-english";
        const voice = process.env.GROQ_TTS_VOICE || "hannah";
        const response = await fetch(process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1/audio/speech", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model, voice, input: "Pip voice check.", response_format: "wav" }),
          signal: AbortSignal.timeout(25000),
        });
        if (!response.ok) {
          reportHttpFailure("Groq TTS check failed", response.status, await response.text().catch(() => ""));
          process.exitCode = 1;
        } else {
          const audio = await response.arrayBuffer();
          console.log(`Groq TTS check: passed (${audio.byteLength} audio bytes; ${response.headers.get("content-type") || "audio response"}).`);
        }
      } else {
        console.log("TTS endpoint not called. Run with --tts to make one short speech request and verify Orpheus access.");
      }
    }
  } catch (err) {
    console.error(`Groq check could not connect: ${err.message}`);
    process.exitCode = 1;
  }
}
