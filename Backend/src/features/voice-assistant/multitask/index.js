// Several requests in one sentence:
//   "Summarize my unread mails, remind me to call Rahul and find the invoice PDF"
// The planner (../intent.js) splits it into short tasks. Each task is planned and run like a normal command,
// one after another, and what an earlier task found ("the first one") is carried into the next one.
import { understandCommand } from "../intent.js";
import { runAction } from "../actions/index.js";
import { mergeResults } from "./merge.js";

const MAX_TASKS = 5;

// Never allowed inside a multi-task. A sub-task is text the AI wrote, not the user's own words,
// so it must not be able to confirm a send.
const BLOCKED = {
  send_draft: "I never send on my own. Check the draft, then tell me to send it.",
};

export async function runMultiTask(tasks, { ctx, gmail, user, lang }) {
  const steps = [];
  const results = [];
  const c = { ...ctx }; // working copy: the user's own context is never changed

  for (const task of tasks.slice(0, MAX_TASKS)) {
    const t = String(task || "").trim().slice(0, 300);
    if (!t) continue;
    try {
      const p = await understandCommand(t, { ...c, hasDraft: Boolean(c.draft) });
      if (p.action === "multi_task") continue; // no tasks inside tasks
      if (BLOCKED[p.action]) {
        steps.push({ task: t, action: p.action, skipped: true, reply: BLOCKED[p.action] });
        continue;
      }
      const r = await runAction(p, { text: t, ctx: c, gmail, user, lang });
      steps.push({ task: t, action: p.action, reply: r.reply || "" });
      results.push(r);

      // carry results forward so the next task can say "the first one"
      if (r.emails) c.lastEmails = r.emails.map((e) => ({ id: e.id, threadId: e.threadId, from: e.from, subject: e.subject }));
      if (r.lastSearch) c.lastSearch = r.lastSearch;
      if (r.openEmailId) c.openEmail = c.lastEmails?.find((e) => e.id === r.openEmailId) || { id: r.openEmailId };
      // a draft is not put back into `c`: the next "reply" is a new reply, not an edit of this one
    } catch (err) {
      const aiDown = err.code === "ai_busy" || err.code === "ai_quota";
      if (aiDown && !steps.length) throw err; // nothing done yet: report it normally
      steps.push({ task: t, action: "error", failed: true, reply: `I couldn't do “${t}”. ${err.message}` });
      if (aiDown) break; // Gemini is out: later tasks would fail too
    }
  }

  return mergeResults(steps, results);
}