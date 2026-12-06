import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { checkAlerts, alertHistory } from "./service.js";

const router = Router();
router.use(requireAuth);

router.get("/check", async (req, res, next) => {
  try {
    res.json({ alerts: await checkAlerts(gmailForSession(req), req.session.user.email) });
  } catch (err) {
    next(err);
  }
});
router.get("/history", (req, res) => res.json({ history: alertHistory(req.session.user.email) }));

export default router;
