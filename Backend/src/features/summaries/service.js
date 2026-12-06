import { generateJson } from "../../services/gemini.js";
import { getMessageForReply, getThread } from "../../services/gmailThreads.js";
import { isSensitive } from "../privacy/service.js";

const SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "2-3 sentences" },
    keyPoints: { type: "array", items: { type: "string" } },
    actionNeeded: { type: "string", description: "What the user should do, or empty" },
  },
  required: ["summary", "keyPoints", "actionNeeded"],
};

const cache = new Map();

export async function summarizeEmail(gmail, id, lang = "en") {
  const key = `e:${id}:${lang}`;
  if (cache.has(key)) return cache.get(key);
  const m = await getMessageForReply(gmail, id);
  const out = await generateJson(
    `Summarize this email in language "${lang}" in 2-3 short sentences a person can hear in 10 seconds.
Then list up to 4 key points and say what action the user needs to take (or "").
Never repeat codes, passwords or account numbers.
From: ${m.from}
Subject: ${m.subject}
"""${m.text.slice(0, 6000)}"""`,
    SCHEMA
  );
  const result = { ...out, id, subject: m.subject, from: m.from, sensitive: isSensitive(m) };
  cache.set(key, result);
  return result;
}

export async function summarizeThread(gmail, threadId, lang = "en") {
  const msgs = await getThread(gmail, threadId);
  const convo = msgs.map((m) => `--- ${m.from} (${m.date}):\n${m.text.slice(0, 1500)}`).join("\n").slice(0, 14000);
  const out = await generateJson(
    `This is an email conversation with ${msgs.length} messages. In language "${lang}", explain in 2-4 sentences
what it is about, what was decided and where it stands now. Then list key points and the action the user needs to take (or "").
Never repeat codes, passwords or account numbers.
Subject: ${msgs[0]?.subject || ""}
${convo}`,
    SCHEMA
  );
  return { ...out, threadId, subject: msgs[0]?.subject || "", messages: msgs.length, sensitive: msgs.some(isSensitive) };
}
