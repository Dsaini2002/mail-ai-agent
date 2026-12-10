import { Router } from "express";
import multer from "multer";
import { speechToText, voiceStatus } from "../services/gemini.js";
import { speakCached, audioType } from "../services/tts.js";

const router = Router();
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

// POST /api/voice/tts  { text, voice? }  ->  audio (MP3 from ElevenLabs, WAV from Gemini)
router.post("/tts", async (req, res, next) => {
  try {
    const { text, voice } = req.body || {};
    if (!text?.trim()) return res.status(400).json({ error: "'text' is required" });
    const audio = await speakCached(text.slice(0, 5000)); // repeated phrases and pre-made replies come back instantly
    res.set("Content-Type", audioType(audio)).send(audio);
  } catch (err) {
    next(err);
  }
});

// GET /api/voice/status  -> which voice models still have quota today
router.get("/status", (req, res) => res.json({ models: voiceStatus() }));

export default router;
