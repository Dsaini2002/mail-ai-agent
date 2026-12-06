import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

// Each user's memory is one JSON file: Backend/data/memory/<email>.json
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.join(__dirname, "..", "..", "data", "memory");
fs.mkdirSync(DIR, { recursive: true });

const fileFor = (email) => path.join(DIR, `${email.toLowerCase().replace(/[^a-z0-9@._-]/g, "_")}.json`);

export function loadMemory(email) {
  try {
    return JSON.parse(fs.readFileSync(fileFor(email), "utf8"));
  } catch {
    return { user: email, memories: [] };
  }
}

function saveMemory(email, data) {
  const file = fileFor(email);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file); // write-then-rename so the file is never half-written
}

export function addMemory(email, { text, type, value, summary }) {
  const data = loadMemory(email);
  const memory = {
    id: `mem_${crypto.randomBytes(6).toString("hex")}`,
    text,
    type,
    value,
    summary,
    createdAt: new Date().toISOString(),
  };
  data.memories.push(memory);
  saveMemory(email, data);
  return memory;
}

export function deleteMemory(email, id) {
  const data = loadMemory(email);
  const before = data.memories.length;
  data.memories = data.memories.filter((m) => m.id !== id);
  saveMemory(email, data);
  return data.memories.length < before;
}

// Rules every feature should follow
export function getRules(email) {
  const { memories } = loadMemory(email);
  return {
    hiddenCategories: [...new Set(memories.filter((m) => m.type === "hide_category").map((m) => m.value))],
    hiddenSenders: [...new Set(memories.filter((m) => m.type === "hide_sender").map((m) => m.value.toLowerCase()))],
    preferences: memories.filter((m) => m.type === "preference").map((m) => m.summary),
  };
}
