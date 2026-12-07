import { textToSpeech } from "../../api.js";

const MOUTH_BANDS = [[150, 300], [300, 600], [600, 1200], [1200, 2400], [2400, 4500]];

// One shared audio engine for Pip's voice. Browsers keep sound "locked" until the
// person clicks or presses a key on the page, so we unlock it on the first interaction.
let ctx = null;
const getCtx = () => (ctx ||= new AudioContext());
const unlock = () => {
  const c = getCtx();
  if (c.state !== "running") c.resume().catch(() => {});
  // a silent sound also unlocks <audio> playback on strict browsers (Safari)
  const a = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=");
  a.play().catch(() => {});
};
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlock, { capture: true });
  window.addEventListener("keydown", unlock, { capture: true });
}
export const soundUnlocked = () => ctx?.state === "running";

async function ensureRunning(c) {
  if (c.state === "running") return true;
  await Promise.race([c.resume().catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
  return c.state === "running";
}

// Pip speaks text with Gemini TTS; its mouth follows the audio.
// Returns { done: Promise, stop() }. Throws a readable error if it can't play.
export async function playWithMouth(text, robotEl) {
  let blob;
  try {
    blob = await textToSpeech(text);
  } catch (err) {
    throw new Error(/voice limit/i.test(err.message) ? err.message : `Gemini voice failed: ${err.message}`);
  }
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  const c = getCtx();
  const graph = await ensureRunning(c);

  let raf, analyser, source, freq, hzPerBin;
  if (graph) {
    analyser = c.createAnalyser();
    analyser.fftSize = 1024;
    source = c.createMediaElementSource(audio);
    source.connect(analyser);
    analyser.connect(c.destination);
    freq = new Uint8Array(analyser.frequencyBinCount);
    hzPerBin = c.sampleRate / analyser.fftSize;
  }

  const tick = () => {
    if (robotEl) {
      let total = 0;
      MOUTH_BANDS.forEach(([f0, f1], i) => {
        let v;
        if (graph) {
          if (i === 0) analyser.getByteFrequencyData(freq);
          const a = Math.floor(f0 / hzPerBin), b = Math.ceil(f1 / hzPerBin);
          let s = 0;
          for (let k = a; k < b; k++) s += freq[k];
          v = s / (b - a) / 255;
        } else {
          v = 0.25 + Math.abs(Math.sin(performance.now() / (90 + i * 23))) * 0.5; // simple talking motion
        }
        total += v;
        robotEl.style.setProperty(`--b${i}`, v.toFixed(3));
      });
      robotEl.style.setProperty("--level", Math.min(1, total / 3).toFixed(3));
    }
    raf = requestAnimationFrame(tick);
  };

  const cleanup = () => {
    cancelAnimationFrame(raf);
    robotEl?.style.setProperty("--level", 0);
    source?.disconnect();
    analyser?.disconnect();
    URL.revokeObjectURL(url);
  };
  const done = new Promise((resolve) => {
    audio.onended = () => { cleanup(); resolve(); };
    audio.onpause = () => { cleanup(); resolve(); };
    audio.onerror = () => { cleanup(); resolve(); };
  });

  try {
    await audio.play();
  } catch (err) {
    cleanup();
    if (err.name === "NotAllowedError") {
      const e = new Error("Your browser blocked Pip's voice. Click anywhere on the page once, then tap “Hear again”.");
      e.blocked = true;
      throw e;
    }
    throw new Error(`Couldn't play Pip's voice: ${err.message}`);
  }
  tick();
  return { done, stop: () => audio.pause() };
}

// Speak without a robot on screen (alerts, reminders). Fails quietly if the browser blocks sound.
export async function pipSay(text) {
  try {
    const { done } = await playWithMouth(text, null);
    await done;
  } catch {}
}
