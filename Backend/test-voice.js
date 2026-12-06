// Test Gemini Text-to-Speech and Speech-to-Text
// Run from the backend folder:   node test-voice.js
// Custom text:                   node test-voice.js "Read my latest email"

import "dotenv/config";
import fs from "fs";
import { config } from "./src/config.js";
import { textToSpeech, speechToText } from "./src/services/gemini.js";

const text = process.argv[2] || "Hello! I am your Gmail AI assistant.";
const outFile = "test-output.wav";

if (!config.geminiApiKey) {
  console.log("❌ No Gemini API key found.");
  console.log("   Open http://localhost:5173 and finish the setup page first (or set GEMINI_API_KEY in .env).");
  process.exit(1);
}

console.log("\n1) TEXT TO SPEECH");
console.log(`   Text: "${text}"`);
try {
  const start = Date.now();
  const wav = await textToSpeech(text);
  fs.writeFileSync(outFile, wav);
  console.log(`   ✅ Working — saved ${outFile} (${(wav.length / 1024).toFixed(0)} KB, ${Date.now() - start} ms)`);
  console.log(`   ▶ Open ${outFile} to hear it.`);
} catch (err) {
  console.log(`   ❌ Failed: ${err.message}`);
  process.exit(1);
}

console.log("\n2) SPEECH TO TEXT (using the audio from step 1)");
try {
  const start = Date.now();
  const result = await speechToText(fs.readFileSync(outFile), "audio/wav");
  console.log(`   ✅ Working — heard: "${result}" (${Date.now() - start} ms)`);
} catch (err) {
  console.log(`   ❌ Failed: ${err.message}`);
  process.exit(1);
}

console.log("\n🎉 Gemini voice is working.\n");
