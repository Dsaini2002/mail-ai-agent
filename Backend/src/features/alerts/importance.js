import { generateJson } from "../../services/gemini.js";

const cache = new Map(); // messageId -> { important, short, reason }

const SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      important: { type: "boolean" },
      short: { type: "string", description: "5-10 word spoken description, e.g. 'an interview invite from Acme'" },
      reason: { type: "string" },
    },
    required: ["id", "important", "short", "reason"],
  },
};

// Gemini decides which emails really matter to this user
export async function scoreImportance(messages, preferences = []) {
  const todo = messages.filter((m) => !cache.has(m.id));
  if (todo.length) {
    try {
      const result = await generateJson(
        `Decide which emails are IMPORTANT for the user (needs attention soon).
Important: interviews, job offers, replies from real people, bills/payments due, bank or security alerts, deadlines, travel changes, anything from a boss or colleague.
Not important: newsletters, marketing, social notifications, routine receipts, automated updates.
User preferences: ${preferences.length ? preferences.join("; ") : "none"}
For every email return id, important, a short spoken description and a reason.

Emails:
${JSON.stringify(todo.map((m) => ({ id: m.id, from: m.from, subject: m.subject, snippet: (m.snippet || "").slice(0, 160) })))}`,
        SCHEMA
      );
      for (const r of result) cache.set(r.id, r);
    } catch (err) {
      console.error("Importance scoring failed:", err.message);
    }
  }
  return messages.map((m) => ({ ...m, importance: cache.get(m.id) || { important: false, short: m.subject, reason: "" } }));
}
