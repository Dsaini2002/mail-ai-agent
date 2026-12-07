import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { draftEmail, sendComposed, findContacts } from "./service.js";

const router = Router();
router.use(requireAuth);

// POST /api/features/compose/draft  { instruction, to?, tone?, previous?, timeZone? }
router.post("/draft", async (req, res, next) => {
  try {
    const { instruction, to, tone, previous, timeZone } = req.body || {};
    if (!instruction?.trim()) return res.status(400).json({ error: "Say or type what the email should be about." });
    res.json(await draftEmail({ instruction: instruction.slice(0, 1000), to, tone, previous, timeZone, userName: req.session.user.name || "" }));
  } catch (err) {
    next(err);
  }
});

// POST /api/features/compose/send  { to, subject, body }   (only after the user presses Send)
router.post("/send", async (req, res, next) => {
  try {
    res.json(await sendComposed(gmailForSession(req), req.body || {}));
  } catch (err) {
    next(err);
  }
});

// GET /api/features/compose/contacts?q=rahul
router.get("/contacts", async (req, res, next) => {
  try {
    res.json({ contacts: await findContacts(gmailForSession(req), String(req.query.q || "").slice(0, 60)) });
  } catch (err) {
    next(err);
  }
});

export default router;
