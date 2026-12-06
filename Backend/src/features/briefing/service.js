import { generateJson } from "../../services/gemini.js";
import { listMessages } from "../../services/gmailMessages.js";
import { getRules } from "../../memory/memoryStore.js";
import { categorize } from "../mail-lists/categorize.js";
import { isSensitive } from "../privacy/service.js";

const SCHEMA = {
  type: "object",
  properties: {
    important: {
      type: "array",
      items: {
        type: "object",
        properties: { id: { type: "string" }, short: { type: "string" } },
        required: ["id", "short"],
      },
    },
    speech: { type: "string" },
  },
  required: ["important", "speech"],
};

// Daily briefing: what arrived in the last 24 hours, what matters, in a few spoken sentences
export async function buildBriefing(gmail, userEmail, { hour = 9, lang = "en" } = {}) {
  const rules = getRules(userEmail);
  const exclude = rules.hiddenSenders.map((s) => `-from:${s}`).join(" ");
  const { messages } = await listMessages(gmail, { q: `in:inbox newer_than:1d ${exclude}`, max: 60 });

  const sorted = (await categorize(messages)).filter((m) => !rules.hiddenCategories.includes(m.category));
  const counts = {};
  for (const m of sorted) counts[m.category] = (counts[m.category] || 0) + 1;
  const unread = sorted.filter((m) => m.unread).length;

  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const forAi = sorted.map((m) => ({
    id: m.id,
    from: m.from,
    category: m.category,
    unread: m.unread,
    subject: isSensitive(m) ? "[security/account message – do not read details]" : m.subject,
    snippet: isSensitive(m) ? "" : (m.snippet || "").slice(0, 140),
  }));

  let result = { important: [], speech: `${greeting}! You have ${sorted.length} new emails today.` };
  if (sorted.length) {
    try {
      result = await generateJson(
        `You are Pip, a friendly email assistant. Write today's spoken inbox briefing in language "${lang}".
Start with "${greeting}" (translated if needed). Say how many new emails (${sorted.length}, ${unread} unread).
Pick the important ones (max 4: interviews, real people, bills, bank/security, deadlines) and describe each in a few words with the sender.
Then sum up the rest by category in one sentence. Keep it under 70 words, warm and natural, no lists or emojis.
Never read out codes, passwords or account numbers. User preferences: ${rules.preferences.join("; ") || "none"}.
Category counts: ${JSON.stringify(counts)}
Emails: ${JSON.stringify(forAi)}`,
        SCHEMA
      );
    } catch (err) {
      console.error("Briefing failed:", err.message);
      result.speech += " " + Object.entries(counts).map(([c, n]) => `${n} ${c}`).join(", ") + ".";
    }
  } else {
    result.speech = `${greeting}! No new emails in the last 24 hours. Enjoy your day.`;
  }

  const importantIds = new Map(result.important.map((i) => [i.id, i.short]));
  return {
    speech: result.speech,
    total: sorted.length,
    unread,
    counts,
    important: sorted.filter((m) => importantIds.has(m.id)).map(({ labelIds, ...m }) => ({ ...m, short: importantIds.get(m.id) })),
  };
}
