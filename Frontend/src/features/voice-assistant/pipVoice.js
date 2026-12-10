import { textToSpeech } from "../../api.js";

const MOUTH_BANDS = [[150, 300], [300, 600], [600, 1200], [1200, 2400], [2400, 4500]];

// One shared audio engine for Pip's voice. Browsers keep sound "locked" until the
// person clicks or presses a key on the page, so we unlock it on the first interaction.
let ctx = null;
const getCtx = () => (ctx ||= new AudioContext());
const unlock = () => {
  const c = getCtx();
  if (c.state !== "running") c.resume().catch(() => {});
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

// A short first piece (the first sound comes back fast), then everything else as one piece.
// Keep identical to Backend/src/services/speechText.js: the backend makes these exact pieces early.
const FIRST_MAX = 110;
export function speechPieces(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t) return [];
  if (t.length <= FIRST_MAX) return [t];
  const head = t.slice(0, FIRST_MAX + 1);
  let cut = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! "), head.lastIndexOf("। "));
  if (cut < 25) cut = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "), head.lastIndexOf(": "));
  if (cut < 25) cut = head.lastIndexOf(" ");
  if (cut < 25) cut = FIRST_MAX - 1;
  const first = t.slice(0, cut + 1).trim();
  const rest = t.slice(cut + 1).trim();
  return rest ? [first, rest] : [first];
}

// Pip speaks; its mouth (the orb) follows the audio.
// `input` is the text, or the ready-made pieces the backend sent. All pieces are requested at the same time and
// the first one plays the moment it arrives; the next one follows with no gap.
// Resolves as soon as the first sound STARTS, with { done, stop() } (so the page can show the text right then).
// Throws a readable error if it can't play.
export async function playWithMouth(input, robotEl) {
  const pieces = Array.isArray(input) ? input.filter(Boolean) : speechPieces(input);
  if (!pieces.length) return { done: Promise.resolve(), stop() {} };
  const t0 = performance.now();
  const c = getCtx();

  const jobs = pieces.map((p) => textToSpeech(p).then((b) => b.arrayBuffer()).then((ab) => c.decodeAudioData(ab)));
  jobs.forEach((j) => j.catch(() => {})); // errors are handled below

  let first;
  try {
    first = await jobs[0];
  } catch (err) {
    throw new Error(/^Pip|voice limit|credits|ElevenLabs/i.test(err.message) ? err.message : `Pip's voice failed: ${err.message}`);
  }
  if (!(await ensureRunning(c))) {
    const e = new Error("Your browser blocked Pip's voice. Click anywhere on the page once, then tap “Hear again”.");
    e.blocked = true;
    throw e;
  }
  console.info(`Pip voice: first sound after ${Math.round(performance.now() - t0)} ms (${pieces.length} piece${pieces.length > 1 ? "s" : ""})`);

  const analyser = c.createAnalyser();
  analyser.fftSize = 1024;
  analyser.connect(c.destination);
  const freq = new Uint8Array(analyser.frequencyBinCount);
  const hzPerBin = c.sampleRate / analyser.fftSize;

  let stopped = false;
  let stopResolve;
  const stopPromise = new Promise((r) => (stopResolve = r));
  let when = 0;
  const sources = [];
  const ends = [];
  const schedule = (buffer) => {
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.connect(analyser);
    const at = Math.max(when, c.currentTime + 0.02); // right after the previous piece, no gap
    src.start(at);
    when = at + buffer.duration;
    sources.push(src);
    ends.push(new Promise((res) => { src.onended = res; }));
  };
  schedule(first);

  // the other pieces play as soon as they arrive
  const rest = (async () => {
    for (let i = 1; i < jobs.length && !stopped; i++) {
      let buffer;
      try { buffer = await jobs[i]; } catch { return; } // play what we already have
      if (stopped) return;
      schedule(buffer);
    }
  })();

  let raf;
  const tick = () => {
    if (robotEl) {
      analyser.getByteFrequencyData(freq);
      let total = 0;
      MOUTH_BANDS.forEach(([f0, f1], i) => {
        const lo = Math.floor(f0 / hzPerBin), hi = Math.ceil(f1 / hzPerBin);
        let sum = 0;
        for (let k = lo; k < hi; k++) sum += freq[k];
        const v = sum / (hi - lo) / 255;
        total += v;
        robotEl.style.setProperty(`--b${i}`, v.toFixed(3));
      });
      robotEl.style.setProperty("--level", Math.min(1, total / 3).toFixed(3));
    }
    raf = requestAnimationFrame(tick);
  };
  tick();

  const done = (async () => {
    await rest;
    await Promise.race([Promise.all(ends), stopPromise]);
    cancelAnimationFrame(raf);
    robotEl?.style.setProperty("--level", 0);
    analyser.disconnect();
  })();

  return {
    done,
    stop() {
      stopped = true;
      sources.forEach((s) => { try { s.stop(); } catch {} });
      stopResolve();
    },
  };
}

// Speak without a robot on screen (alerts, reminders). Fails quietly if the browser blocks sound.
export async function pipSay(text) {
  try {
    const { done } = await playWithMouth(text, null);
    await done;
  } catch {}
}
