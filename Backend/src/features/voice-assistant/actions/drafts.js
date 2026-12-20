// Actions that WRITE mail: reply, edit_draft, compose_email, send_draft, cancel_draft
// Nothing is sent from here. send_draft only asks for a clear confirmation; the Send button in the browser sends.
import { draftReply } from "../../reply/service.js";
import { draftEmail } from "../../compose/service.js";
import { findAddress } from "../../compose/address.js";
import { pick, clearlySaidSend, niceName } from "./helpers.js";

async function replyOrEdit(plan, { text, ctx, gmail, user }) {
  if (plan.action === "edit_draft" && ctx.draft?.compose) {
    // a new address said or typed ("change it to dinesh at gmail dot com") replaces the old one
    const newTo = findAddress(plan.emailTo) || findAddress(text);
    const onlyAddress = newTo && /\b(address|email id|mail id|send (it )?to|change (it |the )?(to|recipient)|recipient)\b/i.test(text) && !/\b(body|subject|tone|shorter|longer|formal|add|remove|rewrite)\b/i.test(text);
    const d = onlyAddress
      ? { ...ctx.draft, to: newTo }
      : await draftEmail({ instruction: plan.instruction || text, previous: ctx.draft, to: newTo || ctx.draft.to, userName: user.name || "", timeZone: ctx.timeZone || "UTC" });
    return {
      draft: { ...d, compose: true },
      reply: newTo ? `Done, it will go to ${newTo}. Should I send it?` : /@/.test(d.to || "") ? "Done, I've updated it. Should I send it?" : "Done, I've updated it. Who should I send it to? Say or type the email address.",
    };
  }
  const e = plan.action === "edit_draft" && ctx.draft ? { id: ctx.draft.replyingTo?.id } : pick(ctx, plan.emailNumber);
  if (!e?.id) return { reply: "Which email should I reply to? Open one first." };
  const instruction = plan.action === "edit_draft" && ctx.draft ? `Rewrite this draft: """${ctx.draft.body}""". Change: ${plan.instruction}` : plan.instruction || text;
  const draft = await draftReply(gmail, { messageId: e.id, instruction, userName: user.name || "" });
  // the full draft is shown on screen; Pip only says a short line (long speech = long wait)
  return { draft, reply: `I've written your reply to ${niceName(draft.to)}. It's on the screen. Should I send it?` };
}

export const draftActions = {
  reply: replyOrEdit,
  edit_draft: replyOrEdit,

  async compose_email(plan, { text, ctx, user }) {
    const d = await draftEmail({ instruction: plan.instruction || text, to: findAddress(plan.emailTo) || findAddress(text), userName: user.name || "", timeZone: ctx.timeZone || "UTC" });
    const draft = { ...d, compose: true };
    return {
      draft,
      reply: draft.to
        ? `I've written your email: “${draft.subject}”. It's on the screen. Should I send it?`
        : `I've written your email: “${draft.subject}”. Who should I send it to? You can type the address or say it.`,
    };
  },

  async send_draft(plan, { text, ctx }) {
    // SAFETY: never send from here. Only ask for a clear confirmation.
    if (!ctx.draft) return { reply: "There's no email waiting to be sent." };
    if (!clearlySaidSend(text)) return { reply: "I haven't sent anything. If you want me to send it, say “send it”." };
    const newTo = findAddress(plan.emailTo) || findAddress(text);
    const draft = newTo ? { ...ctx.draft, to: newTo } : ctx.draft;
    if (!/@/.test(draft.to || "")) return { draft, reply: "Who should I send it to? Type or say the email address." };
    return { draft, confirmSend: true, reply: `Ready to send to ${niceName(draft.to) || draft.to}. Say “yes, send” or tap Send to confirm.` };
  },

  async cancel_draft(plan) {
    return { clearDraft: true, reply: plan.say || "Okay, I won't send it." };
  },
};