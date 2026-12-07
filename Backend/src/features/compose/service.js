import { generateJson } from "../../services/gemini.js";
import { sendEmail } from "../../services/gmailThreads.js";
import { header } from "../../services/gmailMessages.js";

const SCHEMA = {
  type: "object",
  properties: {
    to: { type: "string", description: "Recipient email address ONLY if one was clearly given, else empty" },
    toName: { type: "string", description: "Who it's for in words (e.g. 'my manager', 'Rahul'), else empty" },
    subject: { type: "string" },
    body: { type: "string" },
  },
  required: ["to", "toName", "subject", "body"],
};

const TONES = {
  professional: "professional and polite",
  friendly: "warm and friendly",
  short: "very short and to the point (3-4 sentences)",
};

// "Write a mail about 3 days vacation from next Monday" -> { to, toName, subject, body }
export async function draftEmail({ instruction, to = "", tone = "professional", previous = null, userName = "", timeZone = "UTC" }) {
  const today = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const out = await generateJson(
    `You write emails for ${userName || "the user"}. Today is ${today}.
${previous ? `Rewrite this draft. Change requested: """${instruction}"""
Current subject: ${previous.subject}
Current body:
"""${previous.body}"""` : `What the email should be about (the user may speak English, Hindi or Hinglish): """${instruction}"""`}

Rules:
- Write a complete email: a clear, specific subject line, a greeting, the message, and a sign-off with the sender's first name${userName ? ` (${userName.split(" ")[0]})` : ""}.
- Tone: ${TONES[tone] || TONES.professional}.
- Turn relative dates into real ones (e.g. "3 days from next Monday" -> the actual dates, with weekday). 
- Language: use the language the user asks for. If they don't say, write in English (also for Hindi/Hinglish requests).
- If the recipient is described (manager, HR, teacher, Rahul) greet them suitably (e.g. "Dear Sir/Madam" if no name is known).
- Never invent facts beyond what the user said, and no placeholders in square brackets.
${to ? `The recipient is ${to}.` : ""}`,
    SCHEMA
  );
  return { to: to || out.to || "", toName: out.toName || "", subject: out.subject, body: out.body };
}

export async function sendComposed(gmail, { to, subject, body }) {
  if (!to || !/@/.test(to)) throw Object.assign(new Error("Add who the email is to (an email address)."), { status: 400 });
  if (!body?.trim()) throw Object.assign(new Error("The email is empty."), { status: 400 });
  return sendEmail(gmail, { to, subject, body });
}

// People you've emailed with, for the "To" suggestions
export async function findContacts(gmail, q = "") {
  const query = q.trim() ? `(from:${q} OR to:${q})` : "in:sent";
  const { data } = await gmail.users.messages.list({ userId: "me", q: query, maxResults: 30 });
  const metas = await Promise.all(
    (data.messages || []).map((m) =>
      gmail.users.messages.get({ userId: "me", id: m.id, format: "metadata", metadataHeaders: ["From", "To"] }).then((r) => r.data).catch(() => null)
    )
  );
  const seen = new Map();
  for (const m of metas.filter(Boolean)) {
    for (const field of ["From", "To"]) {
      for (const part of header(m.payload.headers, field).split(",")) {
        const email = (part.match(/<([^>]+)>/)?.[1] || part).trim().toLowerCase();
        if (!/@/.test(email) || /no-?reply|noreply|notification|mailer-daemon/.test(email)) continue;
        const name = part.replace(/<[^>]+>/, "").replace(/"/g, "").trim();
        if (q && !`${name} ${email}`.toLowerCase().includes(q.toLowerCase())) continue;
        const c = seen.get(email) || { email, name: name && name !== email ? name : "", count: 0 };
        c.count++;
        seen.set(email, c);
      }
    }
  }
  return [...seen.values()].sort((a, b) => b.count - a.count).slice(0, 8);
}
