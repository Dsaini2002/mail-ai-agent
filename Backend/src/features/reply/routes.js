import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { draftReply, draftNew, sendDraft } from "./service.js";

const router = Router();
router.use(requireAuth);

// POST /api/features/reply/draft  { messageId, instruction }  or  { to, instruction }
router.post("/draft", async (req, res, next) => {
  try {
    const { messageId, to, instruction } = req.body || {};
    if (!instruction) return res.status(400).json({ error: "'instruction' is required" });
    const userName = req.session.user.name || "";
    res.json(messageId
      ? await draftReply(gmailForSession(req), { messageId, instruction, userName })
      : await draftNew({ to, instruction, userName }));
  } catch (err) {
    next(err);
  }
});

// POST /api/features/reply/send  { draft }   (only after the user confirms)
router.post("/send", async (req, res, next) => {
  try {
    res.json(await sendDraft(gmailForSession(req), req.body?.draft));
  } catch (err) {
    next(err);
  }
});

export default router;
