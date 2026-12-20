// Actions that FIND and READ mail: search_emails, open_email, summarize
import { searchEmails } from "../search.js";
import { summarizeEmail, summarizeThread } from "../../summaries/service.js";
import { getSettings } from "../../privacy/service.js";
import { pick } from "./helpers.js";

export const emailActions = {
  async search_emails(plan, { gmail, user }) {
    const search = { gmailQuery: plan.gmailQuery, category: plan.category, max: plan.max };
    const emails = await searchEmails(gmail, user.email, search);
    return {
      emails,
      lastSearch: search,
      reply: emails.length ? (plan.replyFound || "I found {count} emails.").replace("{count}", emails.length) : plan.replyNone || "I couldn't find any matching emails.",
    };
  },

  async open_email(plan, { ctx }) {
    const e = pick(ctx, plan.emailNumber);
    return e ? { openEmailId: e.id, reply: plan.say || "Here it is." } : { reply: plan.say || "Which email should I open? Search for some emails first." };
  },

  async summarize(plan, { ctx, gmail, user, lang }) {
    const e = pick(ctx, plan.emailNumber);
    if (!e) return { reply: "Which email should I summarize? Open or search for one first." };
    const s = plan.wholeThread ? await summarizeThread(gmail, e.threadId, lang) : await summarizeEmail(gmail, e.id, lang);
    const privacy = getSettings(user.email).privacyMode && s.sensitive;
    return {
      summary: s,
      reply: privacy ? "This looks like a sensitive email, so I'll show the summary on screen instead of reading it aloud." : `${s.summary}${s.actionNeeded ? " " + s.actionNeeded : ""}`,
      speak: !privacy,
    };
  },
};