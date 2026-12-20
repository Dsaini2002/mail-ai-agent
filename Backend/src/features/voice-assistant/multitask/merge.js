// Turns the results of every step into ONE response for the browser.

// What Pip says it did, per action. An action missing here is just left out of the sentence.
const DID = {
  search_emails: "searched your mail", open_email: "opened an email", summarize: "summarized it", reply: "drafted a reply",
  compose_email: "wrote an email", edit_draft: "updated the draft", briefing: "gave you a briefing", add_reminder: "set a reminder",
  list_reminders: "checked your reminders", find_attachments: "looked for files", clean_inbox: "checked newsletters",
  follow_ups: "checked follow-ups", safety_scan: "scanned for scams", remember: "saved that to memory", forget_memory: "forgot that rule",
  recruiter_triage: "went through your recruiter mail",
};

// Fields where the last step that set it wins
const KEEP_LAST = ["files", "followUps", "briefing", "memorySaved", "hideCategory", "cards", "triageStats", "emails"];

export function mergeResults(steps, results) {
  const out = { steps };
  for (const r of results) for (const k of KEEP_LAST) if (r[k] !== undefined) out[k] = r[k];

  const summaries = results.map((r) => r.summary).filter(Boolean);
  if (summaries.length) out.summary = summaries.at(-1);

  const reminders = results.map((r) => r.reminder).filter(Boolean);
  if (reminders.length) out.newReminders = reminders;

  const drafts = results.map((r) => r.draft).filter(Boolean);
  if (drafts.length === 1) out.draft = drafts[0]; // one draft: the normal draft card and "send it" flow
  if (drafts.length > 1) {
    out.cards = [
      ...(out.cards || []),
      ...drafts.map((d, i) => ({ id: d.replyingTo?.id || `draft_${i}`, from: d.replyingTo?.from || "", subject: d.replyingTo?.subject || d.subject, draft: d })),
    ];
  }

  const ok = steps.filter((s) => !s.failed && !s.skipped);
  const did = [...new Set(ok.map((s) => DID[s.action]).filter(Boolean))];
  out.reply = ok.length
    ? `Done. I ${did.length > 1 ? `${did.slice(0, -1).join(", ")} and ${did.at(-1)}` : did[0] || "finished your tasks"}.${steps.length > ok.length ? " A few steps need your attention." : ""} Details are on screen.`
    : "I couldn't finish those tasks. Details are on screen.";
  out.speech = out.reply;
  return out;
}