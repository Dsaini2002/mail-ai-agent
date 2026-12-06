import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { findFollowUps } from "./service.js";
import { draftReply } from "../reply/service.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    res.json({ followUps: await findFollowUps(gmailForSession(req), req.session.user.email) });
  } catch (err) {
    next(err);
  }
});

// POST /api/features/follow-ups/draft/:messageId  -> a polite follow-up in the same thread
router.post("/draft/:messageId", async (req, res, next) => {
  try {
    res.json(await draftReply(gmailForSession(req), {
      messageId: req.params.messageId,
      instruction: req.body?.instruction || "A short, polite follow-up asking if they had a chance to look at my previous email.",
      userName: req.session.user.name || "",
    }));
  } catch (err) {
    next(err);
  }
});

export default router;
