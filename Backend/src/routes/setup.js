import { Router } from "express";
import { checkGemini, checkElevenLabs, checkGoogleId } from "../services/keyCheck.js";
import { status, save } from "../config.js";
import { resetGemini } from "../services/gemini.js";
import * as voiceStore from "../voices/voiceConfig.js";

// The voice question counts as answered if any voice key was saved in Settings too
const fullStatus = () => { const s = status(); return { ...s, voiceAsked: s.voiceAsked || Boolean(voiceStore.getKey("groq") || voiceStore.getKey("elevenlabs") || voiceStore.getProvider()) }; };

const router = Router();

const isLocal = (req) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);

router.get("/status", (req, res) => res.json(fullStatus()));

// Save keys. Allowed only until setup is finished, or from this computer (localhost).
router.post("/", async (req, res, next) => {
  try {
    if (status().done && !isLocal(req)) {
      return res.status(403).json({ error: "Setup is already complete" });
    }
    const { googleClientId, googleClientSecret, geminiApiKey, elevenlabsApiKey, voiceSkipped } = req.body || {};

    const bad = (googleClientId && checkGoogleId(googleClientId)) || (geminiApiKey && (await checkGemini(geminiApiKey))) || (elevenlabsApiKey && (await checkElevenLabs(elevenlabsApiKey)));
    if (bad) return res.status(400).json({ error: bad });


    save({ googleClientId, googleClientSecret, geminiApiKey, elevenlabsApiKey, voiceSkipped: voiceSkipped === true });
    resetGemini();
    res.json(fullStatus());
  } catch (err) {
    next(err);
  }
});

export default router;
