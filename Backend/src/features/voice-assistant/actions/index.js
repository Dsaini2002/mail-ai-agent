// The registry: every action Pip can run, in one place.
//
// TO ADD A NEW ACTION:
//   1. write a handler:  async (plan, { text, ctx, gmail, user, lang }) => ({ reply, ...whatToShow })
//   2. put it in a file in this folder (or a new one) and spread it into HANDLERS below
//   3. add its name to ACTIONS in ../intent.js and a line about it in the planner prompt there
//   4. (optional) add a label to DID in ../multitask/index.js so it shows in "What I did"
import { emailActions } from "./emails.js";
import { draftActions } from "./drafts.js";
import { reminderActions } from "./reminders.js";
import { inboxActions } from "./inbox.js";
import { memoryActions } from "./memory.js";
import { recruiterActions } from "./recruiter.js";

const HANDLERS = {
  ...emailActions,
  ...draftActions,
  ...reminderActions,
  ...inboxActions,
  ...memoryActions,
  ...recruiterActions,
};

const FALLBACK = "I can find emails, summarize them, write replies, brief you on your inbox, set reminders, find attachments and check for scams.";

// Runs ONE planned action and returns what to show and say.
// Used for a normal command and for every step of a multi-task command.
export async function runAction(plan, env) {
  const handler = HANDLERS[plan.action];
  if (!handler) return { reply: plan.say || FALLBACK };
  return handler(plan, env);
}

export const knownActions = Object.keys(HANDLERS);