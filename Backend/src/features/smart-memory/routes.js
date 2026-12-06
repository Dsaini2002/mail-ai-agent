import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { getSuggestions, acceptSuggestion, dismissSuggestion } from "./service.js";

const router = Router();
router.use(requireAuth);

router.get("/suggestions", async (req, res, next) => {
  try {
    res.json({ suggestions: await getSuggestions(gmailForSession(req), req.session.user.email) });
  } catch (err) {
    next(err);
  }
});
router.post("/accept", (req, res) => {
  if (!req.body?.email) return res.status(400).json({ error: "'email' is required" });
  res.json(acceptSuggestion(req.session.user.email, req.body));
});
router.post("/dismiss", (req, res) => {
  if (!req.body?.email) return res.status(400).json({ error: "'email' is required" });
  res.json(dismissSuggestion(req.session.user.email, req.body.email));
});

export default router;
