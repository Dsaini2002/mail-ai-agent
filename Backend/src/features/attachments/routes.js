import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { findAttachments, downloadAttachment } from "./service.js";

const router = Router();
router.use(requireAuth);

// GET /api/features/attachments/search?q=the pdf my landlord sent last month
router.get("/search", async (req, res, next) => {
  try {
    res.json(await findAttachments(gmailForSession(req), String(req.query.q || "").slice(0, 300)));
  } catch (err) {
    next(err);
  }
});

// GET /api/features/attachments/download/:messageId/:attachmentId?name=file.pdf
router.get("/download/:messageId/:attachmentId", async (req, res, next) => {
  try {
    const file = await downloadAttachment(gmailForSession(req), req.params.messageId, req.params.attachmentId);
    const name = String(req.query.name || "attachment").replace(/[^\w.\- ()]/g, "_");
    res.set("Content-Type", "application/octet-stream");
    res.set("Content-Disposition", `attachment; filename="${name}"`);
    res.set("X-Content-Type-Options", "nosniff");
    res.send(file);
  } catch (err) {
    next(err);
  }
});

export default router;
