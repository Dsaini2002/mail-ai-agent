import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { findCandidates, archiveSender, unsubscribe } from "./service.js";

const router = Router();
router.use(requireAuth);

router.get("/candidates", async (req, res, next) => {
  try {
    res.json({ senders: await findCandidates(gmailForSession(req)) });
  } catch (err) {
    next(err);
  }
});
router.post("/archive", async (req, res, next) => {
  try {
    if (!req.body?.email) return res.status(400).json({ error: "'email' is required" });
    res.json(await archiveSender(gmailForSession(req), req.body.email));
  } catch (err) {
    next(err);
  }
});
router.post("/unsubscribe", async (req, res, next) => {
  try {
    if (!req.body?.email) return res.status(400).json({ error: "'email' is required" });
    res.json(await unsubscribe(gmailForSession(req), req.body.email));
  } catch (err) {
    next(err);
  }
});

export default router;
