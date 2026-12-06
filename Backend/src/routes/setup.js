import { Router } from "express";
import { GoogleGenAI } from "@google/genai";
import { status, save } from "../config.js";
import { resetGemini } from "../services/gemini.js";

const router = Router();

const isLocal = (req) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);

router.get("/status", (req, res) => res.json(status()));

// Save keys. Allowed only until setup is finished, or from this computer (localhost).
router.post("/", async (req, res, next) => {
  try {
    if (status().done && !isLocal(req)) {
      return res.status(403).json({ error: "Setup is already complete" });
    }
    const { googleClientId, googleClientSecret, geminiApiKey } = req.body || {};

    if (googleClientId && !/\.apps\.googleusercontent\.com$/.test(googleClientId.trim())) {
      return res.status(400).json({ error: "Client ID should end with .apps.googleusercontent.com" });
    }

    if (geminiApiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey: geminiApiKey.trim() });
        await ai.models.list({ config: { pageSize: 1 } });
      } catch {
        return res.status(400).json({ error: "Gemini API key is not valid" });
      }
    }

    save({ googleClientId, googleClientSecret, geminiApiKey });
    resetGemini();
    res.json(status());
  } catch (err) {
    next(err);
  }
});

export default router;
