import { Router } from "express";
import multer from "multer";
import { speechToText, voiceStatus } from "../services/gemini.js";
import { speak } from "../services/tts.js";

const router = Router();
const ttsCache = new Map(); // text -> wav (keeps repeated phrases like the greeting fast and free)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// POST /api/voice/stt  (multipart form, field "audio")  ->  { text }
router.post("/stt", upload.single("audio"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No audio file" });
    const mimeType = (req.file.mimetype || "audio/webm").split(";")[0];
    const text = await speechToText(req.file.buffer, mimeType);
    res.json({ text });
  } catch (err) {
    next(err);
  }
});

// POST /api/voice/tts  { text, voice? }  ->  audio/wav
router.post("/tts", async (req, res, next) => {
  try {
    const { text, voice } = req.body || {};
    if (!text?.trim()) return res.status(400).json({ error: "'text' is required" });
    const key = `${voice || ""}|${text}`;
    let wav = ttsCache.get(key);
    if (!wav) {
      wav = await speak(text.slice(0, 5000));
      if (text.length <= 300) {
        if (ttsCache.size >= 100) ttsCache.delete(ttsCache.keys().next().value);
        ttsCache.set(key, wav);
      }
    }
    res.set("Content-Type", "audio/wav").send(wav);
  } catch (err) {
    next(err);
  }
});

// GET /api/voice/status  -> which voice models still have quota today
router.get("/status", (req, res) => res.json({ models: voiceStatus() }));

export default router;
