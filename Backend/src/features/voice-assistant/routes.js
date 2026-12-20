// HTTP only: read the request, plan it, run it, add the voice, answer.
// What each action DOES lives in ./actions/, and several-tasks-in-one-sentence lives in ./multitask/.
import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { understandCommand } from "./intent.js";
import { runAction } from "./actions/index.js";
import { runMultiTask } from "./multitask/index.js";
import { speakCached } from "../../services/tts.js";
import { forSpeech, speechPieces } from "../../services/speechText.js";

export { clearlySaidSend } from "./actions/helpers.js"; // kept here so older imports still work

const router = Router();
router.use(requireAuth);

// POST /api/features/voice-assistant/command
// { text, context: { history, lastEmails, openEmail, lastSearch, draft, timeZone, hour } }
router.post("/command", async (req, res, next) => {
  try {
    const text = String(req.body?.text || "").trim().slice(0, 500);
    if (!text) return res.status(400).json({ error: "'text' is required" });
    const ctx = req.body?.context || {};
    const gmail = gmailForSession(req);
    const user = req.session.user;
    const lang = "en"; // Pip speaks and replies in English only

    const plan = await understandCommand(text, { ...ctx, hasDraft: Boolean(ctx.draft) });
    const env = { ctx, gmail, user, lang };
    const multi = plan.action === "multi_task" && Array.isArray(plan.tasks) && plan.tasks.some((t) => String(t).trim());
    const result = multi ? await runMultiTask(plan.tasks, env) : await runAction(plan, { ...env, text });
    const out = { heard: text, action: plan.action, lang, ...result };

    if (out.speak === undefined) out.speak = true;
    if (out.speak && out.reply) {
      // The reply text is ready: start making Pip's voice right now (pieces in parallel), before the browser even asks.
      out.pieces = speechPieces(forSpeech(out.speech || out.reply));
      for (const piece of out.pieces) speakCached(piece).catch(() => {}); // a failure is reported when the browser asks
    }
    res.json(out);
  } catch (err) {
    next(err);
  }
});

export default router;