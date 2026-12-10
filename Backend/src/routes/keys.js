import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { keyInfo, setKey, settingNames } from "../config.js";
import { resetGemini } from "../services/gemini.js";
import { resetVoice } from "../services/tts.js";
import { checkGemini, checkElevenLabs, checkGoogleId } from "../services/keyCheck.js";

// Settings page: see which keys are set (never the full key) and change or remove them.
// Keys belong to the whole server, so only a signed-in person on the server's own computer can change them.
const router = Router();
router.use(requireAuth);

const isLocal = (req) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
const REQUIRED = ["gemini", "googleId", "googleSecret"]; // can be replaced, not removed
const CHECKS = { gemini: checkGemini, elevenlabs: checkElevenLabs, googleId: checkGoogleId };

const view = (req) => ({ canEdit: isLocal(req), keys: keyInfo() });

router.get("/", (req, res) => res.json(view(req)));

// PUT /api/keys/:name  { value }  -> check the key, then save it
router.put("/:name", async (req, res, next) => {
  try {
    const { name } = req.params;
    if (!settingNames.includes(name)) return res.status(404).json({ error: "Unknown setting" });
    if (!isLocal(req)) return res.status(403).json({ error: "Keys can only be changed on the computer that runs the server." });
    const value = String(req.body?.value || "").trim();
    if (!value) return res.status(400).json({ error: "Paste the new key first" });
    const problem = await CHECKS[name]?.(value);
    if (problem) return res.status(400).json({ error: problem });
    setKey(name, value);
    if (name === "gemini") resetGemini();
    if (name.startsWith("elevenlabs")) resetVoice();
    res.json(view(req));
  } catch (err) { next(err); }
});

// DELETE /api/keys/:name  -> remove an optional key
router.delete("/:name", (req, res) => {
  const { name } = req.params;
  if (!settingNames.includes(name)) return res.status(404).json({ error: "Unknown setting" });
  if (!isLocal(req)) return res.status(403).json({ error: "Keys can only be changed on the computer that runs the server." });
  if (REQUIRED.includes(name)) return res.status(400).json({ error: "This key is required. Replace it instead of removing it." });
  setKey(name, "");
  if (name.startsWith("elevenlabs")) resetVoice();
  res.json(view(req));
});

export default router;
