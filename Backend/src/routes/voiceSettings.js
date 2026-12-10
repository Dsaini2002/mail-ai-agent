import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { PROVIDERS, providerById, describeProviders, isReady, speakWith, keyOf } from "../voices/index.js";
import * as store from "../voices/voiceConfig.js";
import { setKey as setConfigKey } from "../config.js";
import { resetVoice, audioType } from "../services/tts.js";

// Settings -> Pip's voice: choose which voice provider speaks, and give each one its own key and voice.
// Keys belong to the whole server, so only a signed-in person on the server's own computer can change them.
const router = Router();
router.use(requireAuth);

const isLocal = (req) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
const view = (req) => ({ canEdit: isLocal(req), providers: describeProviders() });
const local = (req, res, next) => (isLocal(req) ? next() : res.status(403).json({ error: "Voice settings can only be changed on the computer that runs the server." }));
const find = (req, res, next) => {
  req.provider = providerById(req.params.id);
  req.provider ? next() : res.status(404).json({ error: "Unknown voice" });
};

router.get("/", (req, res) => res.json(view(req)));

// Choose which voice speaks
router.put("/select", local, (req, res) => {
  const p = providerById(req.body?.provider);
  if (!p) return res.status(404).json({ error: "Unknown voice" });
  if (!isReady(p)) return res.status(400).json({ error: `Add the ${p.name} key first` });
  store.setProvider(p.id);
  resetVoice();
  res.json(view(req));
});

// Save a provider's own key (checked first)
router.put("/:id/key", local, find, async (req, res, next) => {
  try {
    const p = req.provider;
    if (!p.needsKey) return res.status(400).json({ error: `${p.name} doesn't need its own key` });
    const value = String(req.body?.value || "").trim();
    if (!value) return res.status(400).json({ error: "Paste the key first" });
    const problem = await p.check?.(value);
    if (problem) return res.status(400).json({ error: problem });
    store.setKey(p.id, value);
    resetVoice();
    res.json(view(req));
  } catch (err) { next(err); }
});

router.delete("/:id/key", local, find, (req, res) => {
  const p = req.provider;
  store.setKey(p.id, "");
  if (p.id === "elevenlabs") setConfigKey("elevenlabs", ""); // an older copy saved by the setup page
  if (store.getProvider() === p.id) store.setProvider("");
  resetVoice();
  res.json(view(req));
});

// Pick a voice for a provider
router.put("/:id/voice", local, find, (req, res) => {
  const p = req.provider;
  const voice = String(req.body?.voice || "").trim();
  if (voice && p.voices && !p.voices.some((v) => v.id === voice)) return res.status(400).json({ error: "Unknown voice" });
  store.setVoice(p.id, voice);
  resetVoice();
  res.json(view(req));
});

// Test one provider (even if it isn't the selected one). Errors are shown as they are, with no backup voice.
router.post("/:id/test", find, async (req, res) => {
  const p = req.provider;
  if (!isReady(p)) return res.status(400).json({ error: `Add the ${p.name} key first` });
  try {
    const buf = await speakWith(p, "Hi, I'm Pip. This is how I sound.");
    res.type(audioType(buf)).send(buf);
  } catch (err) {
    res.status(err.status === 429 ? 429 : 502).json({ error: err.userMessage || `${p.name} didn't answer: ${err.message}` });
  }
});

export default router;
