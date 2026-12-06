import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { buildBriefing } from "./service.js";

const router = Router();
router.use(requireAuth);

// GET /api/features/briefing?hour=9&lang=en
router.get("/", async (req, res, next) => {
  try {
    res.json(await buildBriefing(gmailForSession(req), req.session.user.email, {
      hour: Number(req.query.hour ?? 9),
      lang: String(req.query.lang || "en").slice(0, 10),
    }));
  } catch (err) {
    next(err);
  }
});

export default router;
