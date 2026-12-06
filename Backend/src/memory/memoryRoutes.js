import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { loadMemory, addMemory, deleteMemory } from "./memoryStore.js";
import { parseMemory } from "./memoryParser.js";

const router = Router();
router.use(requireAuth);

// GET /api/memory  ->  { user, memories: [...] }
router.get("/", (req, res) => {
  res.json(loadMemory(req.session.user.email));
});

// POST /api/memory  { text: "Remember, don't show me promotion mails" }
router.post("/", async (req, res, next) => {
  try {
    const text = (req.body?.text || "").trim().slice(0, 500);
    if (!text) return res.status(400).json({ error: "'text' is required" });
    const rule = await parseMemory(text);
    res.json(addMemory(req.session.user.email, { text, ...rule }));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/memory/:id
router.delete("/:id", (req, res) => {
  const ok = deleteMemory(req.session.user.email, req.params.id);
  res.status(ok ? 200 : 404).json({ ok });
});

export default router;
