// Mic + voice activity detection.
// Uses the browser's built-in (Google/WebRTC in Chrome) noise suppression, then only
// reacts to human speech: energy in the voice band (300–3400 Hz) must rise clearly above
// the room's own background noise, which is measured continuously.

const SENSITIVITY = { low: 14, medium: 9, high: 6 }; // dB above the room's noise floor that counts as voice

export async function createVoiceDetector({ sensitivity = "medium" } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      noiseSuppression: true,
      echoCancellation: true,
      autoGainControl: true,
      voiceIsolation: true, // newer Chrome: extra voice isolation (ignored where not supported)
    },
  });

  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const detector = attachVoiceDetector(ctx, source, { sensitivity });
  return {
    ...detector,
    stop() {
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
    },
  };
}

// Same detector on a mic source you already have (used by Pip's hands-free listening)
export function attachVoiceDetector(ctx, source, { sensitivity = "medium" } = {}) {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.6;
  source.connect(analyser);

  const freq = new Uint8Array(analyser.frequencyBinCount); // for drawing
  const fdb = new Float32Array(analyser.frequencyBinCount); // for detection (dB)
  const wave = new Uint8Array(analyser.fftSize);
  const hzPerBin = ctx.sampleRate / analyser.fftSize;
  const lo = Math.floor(300 / hzPerBin);
  const hi = Math.ceil(3400 / hzPerBin);

  let margin = SENSITIVITY[sensitivity] || 9;
  let noiseFloor = null; // learned background level, in dB
  let above = 0; // frames above threshold
  let lastVoice = 0;
  let speaking = false;

  function read() {
    analyser.getByteFrequencyData(freq);
    analyser.getByteTimeDomainData(wave);
    analyser.getFloatFrequencyData(fdb);

    // voice-band power (dB) and spectral flatness:
    // flatness near 1 = hiss / fan / rain; low = voice (harmonics stand out)
    let sum = 0, logSum = 0;
    for (let i = lo; i <= hi; i++) {
      const p = Math.pow(10, fdb[i] / 10) + 1e-12;
      sum += p;
      logSum += Math.log(p);
    }
    const n = hi - lo + 1;
    const mean = sum / n;
    const flatness = Math.exp(logSum / n) / mean;
    const db = 10 * Math.log10(mean);
    if (!isFinite(db)) return { speaking: false, level: 0, noise: 0, freq, wave, hzPerBin };

    if (noiseFloor === null) noiseFloor = db;

    const now = performance.now();
    const isVoiceFrame = db > noiseFloor + margin && db > -85 && flatness < 0.3;

    above = isVoiceFrame ? above + 1 : 0;
    if (above >= 3) { speaking = true; lastVoice = now; }      // ~50 ms of voice to start
    if (speaking && isVoiceFrame) lastVoice = now;
    if (speaking && now - lastVoice > 350) speaking = false;  // short pauses don't stop it

    // learn the background noise only while nobody is speaking
    if (!speaking) noiseFloor += (db - noiseFloor) * (db < noiseFloor ? 0.2 : 0.02);

    const level = Math.min(1, Math.max(0, (db - noiseFloor - margin) / 25));
    const noise = Math.min(1, Math.max(0, (noiseFloor + 90) / 50));
    return { speaking, level, noise, freq, wave, hzPerBin };
  }

  return {
    read,
    setSensitivity: (s) => (margin = SENSITIVITY[s] || 9),
  };
}
