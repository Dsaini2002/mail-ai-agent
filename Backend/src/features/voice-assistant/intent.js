import { generateJson } from "../../services/gemini.js";
import { CATEGORIES } from "../../shared/categories.js";

export const ACTIONS = [
  "search_emails",   // find / filter / refine emails
  "open_email",      // open one of the listed emails
  "summarize",       // summarize an email or its whole thread
  "reply",           // draft a reply to an email
  "compose_email",   // write a brand-new email
  "send_draft",      // user confirms sending the current draft
  "edit_draft",      // change the current draft
  "cancel_draft",    // don't send
  "briefing",        // daily briefing
  "add_reminder",    // calendar: remember something for a date
  "list_reminders",  // calendar: what's coming up
  "find_attachments",
  "clean_inbox",     // unsubscribe helper
  "follow_ups",      // sent emails with no reply
  "safety_scan",     // scam / phishing check
  "remember",        // save a rule to memory ("don't show me promotion mails")
  "forget_memory",   // remove a saved rule ("show promotions again")
  "recruiter_triage", // one pass over recruiter mail: find urgent, read, draft replies, set reminders
  "multi_task",      // several different requests in one sentence: run them one after another
  "other",
];

const SCHEMA = {
  type: "object",
  properties: {
    action: { type: "string", enum: ACTIONS },
    lang: { type: "string", description: "Always \"en\"" },
    gmailQuery: { type: "string" },
    category: { type: "string", enum: [...CATEGORIES, ""] },
    max: { type: "integer", minimum: 1, maximum: 50 },
    emailNumber: { type: "integer", description: "1-based number of the email in the current list, or 0 for the open email" },
    wholeThread: { type: "boolean" },
    emailTo: { type: "string", description: "An email address the user spoke for compose/send, else empty" },
    instruction: { type: "string", description: "For reply/edit_draft/compose_email: what to say. For add_reminder: the full reminder request. For find_attachments: what file to find." },
    replyFound: { type: "string", description: "Short spoken reply with {count}" },
    replyNone: { type: "string" },
    say: { type: "string", description: "Short spoken reply for other/cancel actions" },
    tasks: { type: "array", items: { type: "string" }, description: "For multi_task only: each request as its own short standalone English command, in order (max 5). Otherwise []." },
  },
  required: ["action", "lang", "gmailQuery", "category", "max", "emailNumber", "wholeThread", "emailTo", "instruction", "replyFound", "replyNone", "say", "tasks"],
};

// Understand a spoken command using the conversation so far
export async function understandCommand(text, ctx = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const list = (ctx.lastEmails || []).slice(0, 20).map((e, i) => `${i + 1}. ${e.from} — ${e.subject}`).join("\n") || "(none)";
  const history = (ctx.history || []).slice(-8).map((h) => `${h.role === "user" ? "User" : "Pip"}: ${h.text}`).join("\n") || "(start)";

  return generateJson(
    `You are Pip, a friendly voice assistant inside a Gmail app. Today is ${today}.
Understand the user's latest command using the conversation context. ALWAYS reply in English only, whatever language the user speaks.

Conversation so far:
${history}

Emails currently shown (numbered):
${list}
Open email: ${ctx.openEmail ? `${ctx.openEmail.from} — ${ctx.openEmail.subject}` : "(none)"}
Last search: ${ctx.lastSearch ? JSON.stringify(ctx.lastSearch) : "(none)"}
A reply draft is waiting for confirmation: ${ctx.hasDraft ? "yes" : "no"}

Actions:
- search_emails: find emails. If the user narrows the last search ("only from this week", "sirf unread"), COMBINE it with the last search into one full gmailQuery + category.
  gmailQuery uses Gmail syntax (from:, is:unread, newer_than:7d, has:attachment, subject:, keywords). category: one of ${CATEGORIES.join(", ")} or "".
  replyFound (with {count}) and replyNone in English.
- open_email: "open the second one" -> emailNumber 2. "open it" -> the only/first one.
- summarize: emailNumber (0 = open email), wholeThread true for "summarize the conversation/thread".
- reply: emailNumber (0 = open email) + instruction = what the user wants to say.
- compose_email: write a NEW email (not a reply): "write a mail to my manager about 3 days vacation", "email Rahul that I'll be late", "ek mail likho...". instruction = the whole request; emailTo = an address if spoken.
- send_draft: user confirms ("send", "yes send it", "bhej do") ONLY if a draft is waiting. If they also give an address ("send it to rahul@gmail.com"), put it in emailTo.
- edit_draft: change the waiting draft; instruction = the change. If they give a new recipient address ("change the address to dinesh at gmail dot com"), put it in emailTo written normally (dinesh@gmail.com).
- cancel_draft: "don't send", "cancel".
- briefing: "what's new", "brief me", "aaj kya aaya".
- add_reminder: "remind me...", "remember to send ... on <date>", "yaad dilana"; instruction = the whole request.
- list_reminders: "what are my reminders".
- find_attachments: instruction = the file description.
- clean_inbox: newsletters / unsubscribe / clean my inbox.
- follow_ups: emails nobody replied to.
- safety_scan: scam / phishing / suspicious emails.
- remember: the user wants Pip to REMEMBER a lasting preference or rule, not a dated reminder: "don't show me promotional mails", "hide emails from swiggy", "never show newsletters", "remember I prefer short replies". instruction = the whole rule in clear English (fix misheard words, e.g. "proportional" -> "promotional").
- forget_memory: undo a saved rule: "show promotion mails again", "forget the swiggy rule". instruction = what to forget.
- recruiter_triage: the user wants ONE end-to-end pass over recruiter / job emails: find the urgent ones, understand the conversations, draft replies and/or remind them.
  Use it whenever recruiters, job offers, interviews or applications are mentioned together with urgent / understand / draft / reply / remind
  ("check my inbox, find urgent recruiter emails, draft replies and remind me"). gmailQuery: ONLY extra Gmail filters if the user narrowed it ("is:unread", "newer_than:7d"), else "".
  instruction: any preference for the replies ("say I'm interested"), else "".
- multi_task: the user asks for 2 or more DIFFERENT things in one sentence that no single action above covers
  ("summarize my unread mails, remind me to call Rahul tomorrow and find the invoice PDF").
  tasks = each request as its own short standalone English command, in order, at most 5. Use "the first one" / "it" only when it means a result of the task before it.
  Never put sending an email in tasks. Do NOT use multi_task for a recruiter request that recruiter_triage already covers.
- other: anything else; put a short friendly answer in "say" and mention what you can do.
Keep every spoken reply (replyFound, replyNone, say) short: one sentence, under 20 words.
Fill unused fields with "" / 0 / false / 20, and tasks with [] unless the action is multi_task.

User: """${text}"""`,
    SCHEMA
  );
}