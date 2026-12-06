import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { summarizeEmail, summarizeThread } from "./service.js";

const router = Router();
router.use(requireAuth);

router.post("/email/:id", async (req, res, next) => {
  try {
    res.json(await summarizeEmail(gmailForSession(req), req.params.id, req.body?.lang || "en"));
  } catch (err) {
    next(err);
  }
});
router.post("/thread/:threadId", async (req, res, next) => {
  try {
    res.json(await summarizeThread(gmailForSession(req), req.params.threadId, req.body?.lang || "en"));
  } catch (err) {
    next(err);
  }
});

export default router;
