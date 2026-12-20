import { generateJson } from "../../services/gemini.js";
import { getThread } from "../../services/gmailThreads.js";
import { searchEmails } from "../voice-assistant/search.js";
import { draftReply } from "../reply/service.js";
import { addReminder, listReminders } from "../calendar/store.js";
import { zonedToDate } from "../calendar/parse.js";
import { isSensitive } from "../privacy/service.js";
import { senderEmail } from "../../shared/senders.js";

// Recruiter triage: ONE spoken request ("check my inbox, find urgent recruiter emails, understand the
// conversations, draft replies and remind me") runs a whole pipeline:
//   1. search the inbox for recruiter / job mail          (Gmail)
//   2. decide who is a real recruiter and how urgent      (1 Gemini call for the whole batch)
//   3. read each urgent conversation                      (1 Gemini call per thread)
//   4. draft a reply for each thread that waits on you    (1 Gemini call per thread)
//   5. set a reminder for each one, with the draft attached
// Nothing is ever sent from here. Drafts are shown on screen and the user taps Send.

const BASE_QUERY =
  'in:inbox newer_than:30d (recruiter OR recruiting OR recruitment OR "talent acquisition" OR "talent partner" OR hiring OR "job opportunity" OR "job opening" OR opportunity OR interview OR "your application" OR "open position" OR "open role" OR "your profile" OR "next steps" OR offer)';

const MAX_THREADS = 5; // keeps the number of Gemini calls (and the wait) small
const CONCURRENCY = 2;
const RANK = { urgent: 0, soon: 1, normal: 2, low: 3 };

const CLASSIFY_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      isRecruiter: { type: "boolean", description: "true only for a real person or team writing about a job, interview or application" },
      urgency: { type: "string", enum: ["urgent", "soon", "normal", "low"] },
      reason: { type: "string", description: "One short sentence: why this urgency" },
    },
    required: ["id", "isRecruiter", "urgency", "reason"],
  },
};

const THREAD_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "2-3 sentences: who is writing, which role/company, where the conversation stands" },
    keyPoints: { type: "array", items: { type: "string" } },
    needsResponse: { type: "boolean", description: "true if the recruiter is waiting for an answer from the user" },
    actionNeeded: { type: "string", description: "What the user must do, or empty" },
    deadline: { type: "string", description: "YYYY-MM-DDTHH:mm in the user's local time if the thread names a deadline or interview slot to answer by, else empty" },
    replyInstruction: { type: "string", description: "1-2 sentences telling a writer what the user's reply should say" },
    needsUserInput: { type: "string", description: "Facts only the user knows that the reply still needs (availability, salary expectation, notice period, links), or empty" },
  },
  required: ["summary", "keyPoints", "needsResponse", "actionNeeded", "deadline", "replyInstruction", "needsUserInput"],
};

const CLASSIFY_PROMPT = `You sort a job seeker's inbox. For every email decide:
- isRecruiter: true only when a real recruiter, hiring manager or company HR writes about a job, interview, assessment, offer or the user's application.
  False for job-board digests and alerts (LinkedIn/Indeed/Naukri alerts), newsletters, ads, course promotions and automated "application received" noise with nothing to do.
- urgency:
  urgent = a deadline or interview slot within about 2 days, an offer about to expire, a recruiter who is following up again, or words like urgent / ASAP / today / by tomorrow.
  soon = a real question or scheduling request that needs an answer within a few days.
  normal = a first cold outreach with no deadline.
  low = everything else.
- reason: one short plain sentence.`;

const THREAD_PROMPT = `You are helping a job seeker understand an email conversation with a recruiter.
Never invent facts. Never repeat codes, passwords or account numbers.
For replyInstruction: tell a writer what the user's reply should say. Confirm interest and answer what the recruiter asked ONLY where the thread already gives the facts.
If the recruiter needs something only the user knows (availability, salary expectation, notice period, links), do not make it up: have the reply acknowledge, show interest and say the details will follow shortly (or ask the recruiter to suggest slots), and put what is missing in needsUserInput.
needsResponse is false if the user already answered last or nothing is being asked.`;

const clip = (s, n) => String(s || "").slice(0, n);
const recruiterName = (from = "") => from.replace(/<[^>]+>/, "").replace(/"/g, "").trim() || senderEmail(from) || "the recruiter";

// Run `fn` over `list` with at most `limit` running at once
async function pool(list, limit, fn) {
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, list.length) }, async () => {
      while (next < list.length) {
        const i = next++;
        out[i] = await fn(list[i], i);
      }
    })
  );
  return out;
}

// Local 09:00, `daysAhead` days from now, in the user's time zone
function localNine(timeZone, daysAhead) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  const p = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(d)
    .reduce((a, x) => ((a[x.type] = x.value), a), {});
  return zonedToDate(`${p.year}-${p.month}-${p.day}T09:00`, timeZone);
}

// When to nudge the user: soon for urgent mail, the next morning otherwise, and always before a stated deadline
export function reminderTime({ urgency, deadline, timeZone }) {
  const now = Date.now();
  const fallback = urgency === "urgent" ? new Date(now + 2 * 3600e3) : localNine(timeZone, 1);
  const dl = deadline ? zonedToDate(deadline, timeZone) : null;
  if (dl && !isNaN(dl) && dl.getTime() > now) {
    const before = new Date(Math.max(now + 30 * 60e3, dl.getTime() - 3 * 3600e3));
    return { due: before < fallback ? before : fallback, deadlineAt: dl.toISOString() };
  }
  return { due: fallback, deadlineAt: null };
}

async function classify(emails) {
  const result = await generateJson(
    `${CLASSIFY_PROMPT}
Emails: ${JSON.stringify(
      emails.map((m) => ({ id: m.id, fromName: recruiterName(m.from), fromAddress: senderEmail(m.from), subject: m.subject, snippet: clip(m.snippet, 220), unread: m.unread, date: m.date }))
    )}`,
    CLASSIFY_SCHEMA
  );
  return new Map((Array.isArray(result) ? result : []).map((r) => [r.id, r]));
}

async function handleThread(gmail, user, email, verdict, timeZone) {
  const item = {
    id: email.id, threadId: email.threadId, from: email.from, subject: email.subject, date: email.date, unread: Boolean(email.unread),
    urgency: verdict.urgency, reason: verdict.reason,
    summary: "", keyPoints: [], actionNeeded: "", needsUserInput: "", deadline: null,
    needsResponse: false, userReplied: false, messages: 0, sensitive: false, draft: null, reminder: null,
  };
  try {
    const msgs = await getThread(gmail, email.threadId);
    item.messages = msgs.length;
    item.sensitive = msgs.some(isSensitive);
    const last = msgs.at(-1);
    item.userReplied = Boolean(last?.labelIds.includes("SENT")); // decided in code, not by the AI
    const inbound = [...msgs].reverse().find((m) => !m.labelIds.includes("SENT")); // the message to reply to
    const now = new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "full", timeStyle: "short" }).format(new Date());
    const convo = msgs.map((m) => `--- ${m.from} (${m.date})${m.labelIds.includes("SENT") ? " [sent by the user]" : ""}:\n${clip(m.text, 1500)}`).join("\n").slice(0, 12000);

    const a = await generateJson(
      `${THREAD_PROMPT}
Now it is ${now} (time zone ${timeZone}). Write everything in English.
Subject: ${msgs[0]?.subject || email.subject}
${convo}`,
      THREAD_SCHEMA
    );
    Object.assign(item, { summary: a.summary, keyPoints: a.keyPoints || [], actionNeeded: a.actionNeeded, needsUserInput: a.needsUserInput });
    item.needsResponse = Boolean(a.needsResponse) && !item.userReplied;
    if (!item.needsResponse) return item;

    const { due, deadlineAt } = reminderTime({ urgency: item.urgency, deadline: a.deadline, timeZone });
    item.deadline = deadlineAt;

    if (inbound) {
      item.draft = await draftReply(gmail, { messageId: inbound.id, instruction: a.replyInstruction || "Thank them, confirm interest and ask for the next steps.", userName: user.name || "" });
    }

    // one reminder per conversation: running the triage again does not pile up duplicates
    const source = `triage:${email.threadId}`;
    const existing = listReminders(user.email).find((r) => r.source === source && !r.done);
    item.reminder =
      existing ||
      addReminder(user.email, {
        title: `Reply to ${recruiterName(email.from)}: ${clip(email.subject, 70)}`,
        dueAt: due,
        allDay: false,
        note: a.actionNeeded || a.summary,
        // the draft is attached, so when the reminder fires it is "ready to send" with one tap (the user still confirms)
        email: item.draft ? { to: item.draft.to, subject: item.draft.subject, body: item.draft.body, threadId: item.draft.threadId, inReplyTo: item.draft.inReplyTo, references: item.draft.references } : null,
        source,
      });
  } catch (err) {
    if (err.code === "ai_busy" || err.code === "ai_quota") throw err; // the user should hear this one
    item.error = `I couldn't finish this one: ${err.message}`;
  }
  return item;
}

export async function runRecruiterTriage(gmail, user, { gmailQuery = "", timeZone = "UTC", max = 30 } = {}) {
  const emails = await searchEmails(gmail, user.email, { gmailQuery: [BASE_QUERY, gmailQuery].filter(Boolean).join(" "), max });
  const stats = { checked: emails.length, recruiters: 0, urgent: 0, soon: 0, drafts: 0, reminders: 0 };
  if (!emails.length) return { items: [], emails: [], stats, reply: "I checked your inbox but found no recruiter or job emails from the last 30 days." };

  const verdicts = await classify(emails);

  // one conversation = one entry (the most urgent email in it)
  const byThread = new Map();
  for (const m of emails) {
    const v = verdicts.get(m.id);
    if (!v?.isRecruiter) continue;
    const cur = byThread.get(m.threadId);
    if (!cur || RANK[v.urgency] < RANK[cur.v.urgency]) byThread.set(m.threadId, { m, v });
  }
  const recruiters = [...byThread.values()];
  stats.recruiters = recruiters.length;
  const wanted = recruiters
    .filter(({ v }) => v.urgency === "urgent" || v.urgency === "soon")
    .sort((a, b) => RANK[a.v.urgency] - RANK[b.v.urgency] || Number(b.m.unread) - Number(a.m.unread) || new Date(b.m.date) - new Date(a.m.date))
    .slice(0, MAX_THREADS);

  const handled = await pool(wanted, CONCURRENCY, ({ m, v }) => handleThread(gmail, user, m, v, timeZone));
  // threads that need no answer (already replied, nothing asked) are listed last
  const items = handled.sort((a, b) => Number(b.needsResponse) - Number(a.needsResponse) || RANK[a.urgency] - RANK[b.urgency]);

  stats.urgent = items.filter((i) => i.urgency === "urgent").length;
  stats.soon = items.filter((i) => i.urgency === "soon").length;
  stats.drafts = items.filter((i) => i.draft).length;
  stats.reminders = items.filter((i) => i.reminder).length;
  const waiting = items.filter((i) => i.needsResponse);

  let reply;
  if (!recruiters.length) reply = `I checked ${emails.length} emails, but none look like real recruiter messages.`;
  else if (!items.length) reply = `I found ${recruiters.length} recruiter email${recruiters.length > 1 ? "s" : ""}, but none are urgent.`;
  else if (!waiting.length) reply = `I found ${items.length} urgent recruiter thread${items.length > 1 ? "s" : ""}, and you have already answered them. Nothing needs a reply.`;
  else {
    const top = waiting[0];
    reply =
      `${waiting.length} recruiter email${waiting.length > 1 ? "s need" : " needs"} you${stats.urgent ? `, ${stats.urgent} urgent` : ""}. ` +
      `I read each conversation, drafted replies and set reminders. First is ${recruiterName(top.from)}. Nothing is sent until you confirm.`;
  }

  return { items, emails: items.map((i) => emails.find((m) => m.id === i.id)).filter(Boolean), stats, reply };
}