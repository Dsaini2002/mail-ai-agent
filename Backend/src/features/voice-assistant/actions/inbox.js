// Actions that look over the whole inbox: briefing, find_attachments, clean_inbox, follow_ups, safety_scan
import { buildBriefing } from "../../briefing/service.js";
import { findAttachments } from "../../attachments/service.js";
import { findCandidates } from "../../unsubscribe/service.js";
import { findFollowUps } from "../../follow-ups/service.js";
import { scanInbox } from "../../safety/service.js";

export const inboxActions = {
  async briefing(plan, { ctx, gmail, user, lang }) {
    const b = await buildBriefing(gmail, user.email, { hour: Number(ctx.hour ?? 9), lang });
    return { briefing: b, emails: b.important, reply: b.speech };
  },

  async find_attachments(plan, { text, gmail }) {
    const { files } = await findAttachments(gmail, plan.instruction || text);
    return { files, reply: files.length ? `I found ${files.length} file${files.length > 1 ? "s" : ""}. The latest is ${files[0].filename}.` : "I couldn't find that file." };
  },

  async clean_inbox(plan, { gmail }) {
    const senders = await findCandidates(gmail);
    return { reply: senders.length ? `I found ${senders.length} newsletters and mailing lists you rarely open. Let's review them.` : "Your inbox looks clean already!", navigate: senders.length ? "/features/clean-inbox" : undefined };
  },

  async follow_ups(plan, { gmail, user }) {
    const f = await findFollowUps(gmail, user.email);
    return {
      followUps: f,
      emails: f.map((x) => ({ id: x.messageId, threadId: x.threadId, from: `To: ${x.to}`, subject: x.subject, snippet: `Sent ${x.daysAgo} days ago, no reply yet`, date: x.date })),
      reply: f.length ? `${f.length} of your emails haven't been answered. The oldest is "${f[0].subject}", sent ${f[0].daysAgo} days ago. Want me to draft a follow-up?` : "Everyone has replied to you. Nice!",
    };
  },

  async safety_scan(plan, { gmail }) {
    const flagged = await scanInbox(gmail);
    return {
      emails: flagged,
      reply: flagged.length ? `Careful: ${flagged.length} email${flagged.length > 1 ? "s look" : " looks"} suspicious. ${flagged[0].verdict.reason}` : "I checked your recent emails. Nothing suspicious found.",
    };
  },
};