import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { understandCommand } from "./intent.js";
import { searchEmails } from "./search.js";
import { buildBriefing } from "../briefing/service.js";
import { summarizeEmail, summarizeThread } from "../summaries/service.js";
import { draftReply } from "../reply/service.js"; // note: no sending from voice; only the Send button / a spoken "yes" confirmation in the browser sends
import { parseReminder } from "../calendar/parse.js";
import { addReminder, listReminders } from "../calendar/store.js";
import { draftNew } from "../reply/service.js";
import { findAttachments } from "../attachments/service.js";
import { findCandidates } from "../unsubscribe/service.js";
import { findFollowUps } from "../follow-ups/service.js";
import { scanInbox } from "../safety/service.js";
import { getSettings } from "../privacy/service.js";
import { draftEmail } from "../compose/service.js";
import { findAddress } from "../compose/address.js";
import { speakCached } from "../../services/tts.js";
import { forSpeech, speechPieces } from "../../services/speechText.js";
import { addMemory, loadMemory, deleteMemory } from "../../memory/memoryStore.js";
import { parseMemory } from "../../memory/memoryParser.js";

const router = Router();
router.use(requireAuth);

// The user's own words must contain "send" (in any of these forms) and no "don't / not / mat / nahi".
// This is checked in code, not by the AI, so a misheard or vague sentence can't trigger sending.
const SEND_WORDS = /\b(send|sent)\b|bhej|bhejo|भेज|भेजो|envía|enviar|envoie|envoyer|senden|schick/i;
const NEGATION = /\b(don'?t|do not|not|never|no|wait|stop|cancel|mat|nahi|nahin|na)\b|मत|नहीं|ना\b/i;
export const clearlySaidSend = (text) => SEND_WORDS.test(text) && !NEGATION.test(text);

const pick = (ctx, n) => (n > 0 ? ctx.lastEmails?.[n - 1] : ctx.openEmail || ctx.lastEmails?.[0]);

// POST /api/features/voice-assistant/command
// { text, context: { history, lastEmails, openEmail, lastSearch, draft, timeZone, hour } }
router.post("/command", async (req, res, next) => {
  try {
    const text = String(req.body?.text || "").trim().slice(0, 500);
    if (!text) return res.status(400).json({ error: "'text' is required" });
    const ctx = req.body?.context || {};
    const gmail = gmailForSession(req);
    const user = req.session.user;

    const plan = await understandCommand(text, { ...ctx, hasDraft: Boolean(ctx.draft) });
    const lang = "en"; // Pip speaks and replies in English only
    const out = { heard: text, action: plan.action, lang };

    switch (plan.action) {
      case "search_emails": {
        const search = { gmailQuery: plan.gmailQuery, category: plan.category, max: plan.max };
        const emails = await searchEmails(gmail, user.email, search);
        Object.assign(out, {
          emails,
          lastSearch: search,
          reply: emails.length ? (plan.replyFound || "I found {count} emails.").replace("{count}", emails.length) : plan.replyNone || "I couldn't find any matching emails.",
        });
        break;
      }
      case "open_email": {
        const e = pick(ctx, plan.emailNumber);
        Object.assign(out, e ? { openEmailId: e.id, reply: plan.say || "Here it is." } : { reply: plan.say || "Which email should I open? Search for some emails first." });
        break;
      }
      case "summarize": {
        const e = pick(ctx, plan.emailNumber);
        if (!e) { out.reply = "Which email should I summarize? Open or search for one first."; break; }
        const s = plan.wholeThread ? await summarizeThread(gmail, e.threadId, lang) : await summarizeEmail(gmail, e.id, lang);
        const privacy = getSettings(user.email).privacyMode && s.sensitive;
        Object.assign(out, {
          summary: s,
          reply: privacy ? "This looks like a sensitive email, so I'll show the summary on screen instead of reading it aloud." : `${s.summary}${s.actionNeeded ? " " + s.actionNeeded : ""}`,
          speak: !privacy,
        });
        break;
      }
      case "reply":
      case "edit_draft": {
        if (plan.action === "edit_draft" && ctx.draft?.compose) {
          // a new address said or typed ("change it to dinesh at gmail dot com") replaces the old one
          const newTo = findAddress(plan.emailTo) || findAddress(text);
          const onlyAddress = newTo && /\b(address|email id|mail id|send (it )?to|change (it |the )?(to|recipient)|recipient)\b/i.test(text) && !/\b(body|subject|tone|shorter|longer|formal|add|remove|rewrite)\b/i.test(text);
          const d = onlyAddress
            ? { ...ctx.draft, to: newTo }
            : await draftEmail({ instruction: plan.instruction || text, previous: ctx.draft, to: newTo || ctx.draft.to, userName: user.name || "", timeZone: ctx.timeZone || "UTC" });
          Object.assign(out, {
            draft: { ...d, compose: true },
            reply: newTo ? `Done, it will go to ${newTo}. Should I send it?` : /@/.test(d.to || "") ? "Done, I've updated it. Should I send it?" : "Done, I've updated it. Who should I send it to? Say or type the email address.",
          });
          break;
        }
        const e = plan.action === "edit_draft" && ctx.draft ? { id: ctx.draft.replyingTo?.id } : pick(ctx, plan.emailNumber);
        if (!e?.id) { out.reply = "Which email should I reply to? Open one first."; break; }
        const instruction = plan.action === "edit_draft" && ctx.draft
          ? `Rewrite this draft: """${ctx.draft.body}""". Change: ${plan.instruction}`
          : plan.instruction || text;
        const draft = await draftReply(gmail, { messageId: e.id, instruction, userName: user.name || "" });
        // the full draft is shown on screen; Pip only says a short line (long speech = long wait)
        Object.assign(out, { draft, reply: `I've written your reply to ${draft.to.replace(/<[^>]+>/, "").replace(/"/g, "").trim()}. It's on the screen. Should I send it?` });
        break;
      }
      case "compose_email": {
        const d = await draftEmail({ instruction: plan.instruction || text, to: findAddress(plan.emailTo) || findAddress(text), userName: user.name || "", timeZone: ctx.timeZone || "UTC" });
        const draft = { ...d, compose: true };
        Object.assign(out, {
          draft,
          reply: draft.to
            ? `I've written your email: “${draft.subject}”. It's on the screen. Should I send it?`
            : `I've written your email: “${draft.subject}”. Who should I send it to? You can type the address or say it.`,
        });
        break;
      }
      case "send_draft": {
        // SAFETY: never send from here. Only ask for a clear confirmation.
        if (!ctx.draft) { out.reply = "There's no email waiting to be sent."; break; }
        if (!clearlySaidSend(text)) { out.reply = "I haven't sent anything. If you want me to send it, say “send it”."; break; }
        const newTo = findAddress(plan.emailTo) || findAddress(text);
        const draft = newTo ? { ...ctx.draft, to: newTo } : ctx.draft;
        if (!/@/.test(draft.to || "")) { Object.assign(out, { draft, reply: "Who should I send it to? Type or say the email address." }); break; }
        Object.assign(out, { draft, confirmSend: true, reply: `Ready to send to ${draft.to.replace(/<[^>]+>/, "").trim() || draft.to}. Say “yes, send” or tap Send to confirm.` });
        break;
      }
      case "cancel_draft":
        Object.assign(out, { clearDraft: true, reply: plan.say || "Okay, I won't send it." });
        break;
      case "briefing": {
        const b = await buildBriefing(gmail, user.email, { hour: Number(ctx.hour ?? 9), lang });
        Object.assign(out, { briefing: b, emails: b.important, reply: b.speech });
        break;
      }
      case "add_reminder": {
        const r = await parseReminder(plan.instruction || text, ctx.timeZone || "UTC");
        const email = r.hasEmail && r.emailInstruction ? await draftNew({ to: r.emailTo, instruction: r.emailInstruction, userName: user.name || "" }) : null;
        const reminder = addReminder(user.email, { title: r.title, dueAt: r.dueAt, allDay: r.allDay, note: r.note, email, source: text });
        Object.assign(out, { reminder, reply: r.confirmation });
        break;
      }
      case "list_reminders": {
        const upcoming = listReminders(user.email).filter((r) => !r.done && new Date(r.dueAt) > Date.now()).slice(0, 5);
        const fmt = (d) => new Date(d).toLocaleString(lang, { timeZone: ctx.timeZone || "UTC", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
        Object.assign(out, {
          reminders: upcoming,
          reply: upcoming.length ? `You have ${upcoming.length} upcoming reminders. ${upcoming.map((r) => `${r.title}, ${fmt(r.dueAt)}`).join(". ")}.` : "You have no upcoming reminders.",
          navigate: "/features/calendar",
        });
        break;
      }
      case "find_attachments": {
        const { files } = await findAttachments(gmail, plan.instruction || text);
        Object.assign(out, { files, reply: files.length ? `I found ${files.length} file${files.length > 1 ? "s" : ""}. The latest is ${files[0].filename}.` : "I couldn't find that file." });
        break;
      }
      case "clean_inbox": {
        const senders = await findCandidates(gmail);
        Object.assign(out, { reply: senders.length ? `I found ${senders.length} newsletters and mailing lists you rarely open. Let's review them.` : "Your inbox looks clean already!", navigate: senders.length ? "/features/clean-inbox" : undefined });
        break;
      }
      case "follow_ups": {
        const f = await findFollowUps(gmail, user.email);
        Object.assign(out, {
          followUps: f,
          emails: f.map((x) => ({ id: x.messageId, threadId: x.threadId, from: `To: ${x.to}`, subject: x.subject, snippet: `Sent ${x.daysAgo} days ago, no reply yet`, date: x.date })),
          reply: f.length ? `${f.length} of your emails haven't been answered. The oldest is "${f[0].subject}", sent ${f[0].daysAgo} days ago. Want me to draft a follow-up?` : "Everyone has replied to you. Nice!",
        });
        break;
      }
      case "safety_scan": {
        const flagged = await scanInbox(gmail);
        Object.assign(out, {
          emails: flagged,
          reply: flagged.length ? `Careful: ${flagged.length} email${flagged.length > 1 ? "s look" : " looks"} suspicious. ${flagged[0].verdict.reason}` : "I checked your recent emails. Nothing suspicious found.",
        });
        break;
      }
      case "remember": {
        // Save a lasting rule in the user's memory (Backend/data/memory/<email>.json)
        const said = plan.instruction || text;
        const rule = await parseMemory(said);
        addMemory(user.email, { text: said, ...rule });
        out.memorySaved = rule.summary;
        if (rule.type === "hide_category") out.hideCategory = rule.value; // the page removes those cards right away
        out.reply = rule.type === "hide_category"
          ? `Got it. I'll hide ${rule.value} emails from now on. You can change this on the Memory page.`
          : rule.type === "hide_sender"
            ? `Got it. I won't show emails from ${rule.value} anymore.`
            : `Got it, I'll remember that: ${rule.summary}`;
        break;
      }
      case "forget_memory": {
        const { memories } = loadMemory(user.email);
        const words = (plan.instruction || text).toLowerCase().split(/\W+/).filter((w) => w.length > 3);
        const match = memories.find((m) => words.some((w) => `${m.value} ${m.summary} ${m.text}`.toLowerCase().includes(w.replace(/s$/, ""))));
        if (!match) { out.reply = "I couldn't find that in my memory. You can see everything I remember on the Memory page."; break; }
        deleteMemory(user.email, match.id);
        out.reply = `Okay, I forgot: ${match.summary}`;
        break;
      }
      default:
        out.reply = plan.say || "I can find emails, summarize them, write replies, brief you on your inbox, set reminders, find attachments and check for scams.";
    }

    if (out.speak === undefined) out.speak = true;
    if (out.speak && out.reply) {
      // The reply text is ready: start making Pip's voice right now (pieces in parallel), before the browser even asks.
      out.pieces = speechPieces(forSpeech(out.reply));
      for (const piece of out.pieces) speakCached(piece).catch(() => {}); // a failure is reported when the browser asks
    }
    res.json(out);
  } catch (err) {
    next(err);
  }
});

export default router;
