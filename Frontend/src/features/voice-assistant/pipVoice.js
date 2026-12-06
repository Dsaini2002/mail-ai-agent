import { textToSpeech } from "../../api.js";

const MOUTH_BANDS = [[150, 300], [300, 600], [600, 1200], [1200, 2400], [2400, 4500]];

// Pip speaks text with Gemini TTS; its mouth follows the audio.
// Returns { done: Promise, stop() }.
export async function playWithMouth(text, robotEl) {
  const blob = await textToSpeech(text);
  const audio = new Audio(URL.createObjectURL(blob));
  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaElementSource(audio).connect(analyser);
  analyser.connect(ctx.destination);
  const freq = new Uint8Array(analyser.frequencyBinCount);
  const hzPerBin = ctx.sampleRate / analyser.fftSize;

  let raf;
  const tick = () => {
    analyser.getByteFrequencyData(freq);
    if (robotEl) {
      let total = 0;
      MOUTH_BANDS.forEach(([f0, f1], i) => {
        const a = Math.floor(f0 / hzPerBin), b = Math.ceil(f1 / hzPerBin);
        let s = 0;
        for (let k = a; k < b; k++) s += freq[k];
        const v = s / (b - a) / 255;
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
    ctx.close().catch(() => {});
  };
  const done = new Promise((resolve) => {
    audio.onended = () => { cleanup(); resolve(); };
    audio.onpause = () => { cleanup(); resolve(); };
  });
  await audio.play();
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
