import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { scanInbox, checkEmail } from "./service.js";

const router = Router();
router.use(requireAuth);

router.get("/scan", async (req, res, next) => {
  try {
    res.json({ flagged: await scanInbox(gmailForSession(req)) });
  } catch (err) {
    next(err);
  }
});
router.get("/check/:id", async (req, res, next) => {
  try {
    res.json(await checkEmail(gmailForSession(req), req.params.id));
  } catch (err) {
    next(err);
  }
});

export default router;
