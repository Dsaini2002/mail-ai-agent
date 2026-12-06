import { generateJson } from "../../services/gemini.js";
import { listMessages } from "../../services/gmailMessages.js";
import { getMessageForReply } from "../../services/gmailThreads.js";
import { senderEmail } from "../../shared/senders.js";

const cache = new Map(); // messageId -> verdict

const SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      risk: { type: "string", enum: ["safe", "suspicious", "dangerous"] },
      reason: { type: "string", description: "One short sentence a non-technical person understands" },
    },
    required: ["id", "risk", "reason"],
  },
};

const PROMPT = `You are an email security checker. For each email decide: safe, suspicious or dangerous.
Signs of scams/phishing: urgent threats (account blocked, legal action), prizes/lottery, requests for passwords/OTP/card/bank details,
sender name pretending to be a bank or company but the address domain doesn't match, payment or gift-card requests,
strange links, too-good-to-be-true offers, "verify your account" from unknown domains.
Normal newsletters and real company emails from their real domains are safe. Be careful not to over-flag.`;

export async function scanInbox(gmail) {
  const { messages } = await listMessages(gmail, { q: "in:inbox newer_than:14d", max: 40 });
  const todo = messages.filter((m) => !cache.has(m.id));
  if (todo.length) {
    const result = await generateJson(
      `${PROMPT}
Emails: ${JSON.stringify(todo.map((m) => ({ id: m.id, fromName: m.from.replace(/<[^>]+>/, "").trim(), fromAddress: senderEmail(m.from), subject: m.subject, snippet: (m.snippet || "").slice(0, 200) })))}`,
      SCHEMA
    );
    for (const r of result) cache.set(r.id, r);
  }
  return messages
    .map(({ labelIds, ...m }) => ({ ...m, verdict: cache.get(m.id) || { risk: "safe", reason: "" } }))
    .filter((m) => m.verdict.risk !== "safe");
}

export async function checkEmail(gmail, id) {
  if (cache.has(id)) return cache.get(id);
  const m = await getMessageForReply(gmail, id);
  const [r] = await generateJson(
    `${PROMPT}
Emails: ${JSON.stringify([{ id, fromName: m.from.replace(/<[^>]+>/, "").trim(), fromAddress: senderEmail(m.from), subject: m.subject, body: m.text.slice(0, 3000) }])}`,
    SCHEMA
  );
  const verdict = r || { id, risk: "safe", reason: "" };
  cache.set(id, verdict);
  return verdict;
}
