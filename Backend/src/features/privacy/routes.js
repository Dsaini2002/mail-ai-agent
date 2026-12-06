import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { getMessageForReply } from "../../services/gmailThreads.js";
import { getSettings, updateSettings, isSensitive } from "./service.js";

const router = Router();
router.use(requireAuth);

router.get("/settings", (req, res) => res.json(getSettings(req.session.user.email)));
router.put("/settings", (req, res) => res.json(updateSettings(req.session.user.email, req.body || {})));

// GET /api/features/privacy/check/:id  -> may Pip read this email aloud?
router.get("/check/:id", async (req, res, next) => {
  try {
    const email = await getMessageForReply(gmailForSession(req), req.params.id);
    const { privacyMode } = getSettings(req.session.user.email);
    const sensitive = isSensitive(email);
    res.json({ sensitive, privacyMode, allowed: !privacyMode || !sensitive });
  } catch (err) {
    next(err);
  }
});

export default router;
