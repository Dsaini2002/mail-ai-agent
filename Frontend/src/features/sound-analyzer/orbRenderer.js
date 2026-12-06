// Canvas renderer for the AI voice scene (core can be turned off when the robot is shown).
// Layers: aura glow → particles → waveform beam → spectrum ring → morphing liquid core.

const BARS = 96;

export function createOrbRenderer(canvas, { core = true } = {}) {
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, dpr = 1;
  let energy = 0; // smoothed 0..1 (only rises for real voice)
  let t = 0;
  const bars = new Float32Array(BARS);
  const particles = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();

  // log-spaced frequency bands 80 Hz – 8 kHz, mirrored left/right for symmetry
  function bandValues(freq, hzPerBin) {
    const half = BARS / 2;
    const out = new Float32Array(half);
    for (let i = 0; i < half; i++) {
      const f0 = 80 * Math.pow(100, i / half);
      const f1 = 80 * Math.pow(100, (i + 1) / half);
      let a = Math.floor(f0 / hzPerBin), b = Math.max(a + 1, Math.ceil(f1 / hzPerBin));
      let s = 0;
      for (let k = a; k < b; k++) s += freq[k] || 0;
      out[i] = s / (b - a) / 255;
    }
    return out;
  }

  function draw(audio) {
    t += 1 / 60;
    const speaking = audio?.speaking;
    const target = speaking ? 0.35 + audio.level * 0.65 : 0;
    energy += (target - energy) * (target > energy ? 0.25 : 0.05); // fast attack, slow release

    const cx = w / 2, cy = h * 0.46;
    const R = Math.min(w, h) * 0.17;
    const hueShift = t * 12;

    ctx.clearRect(0, 0, w, h);

    // 1. aura
    const aura = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * (3 + energy * 2));
    aura.addColorStop(0, `hsla(${200 + hueShift % 60}, 100%, 60%, ${0.12 + energy * 0.35})`);
    aura.addColorStop(0.5, `hsla(${265 + hueShift % 40}, 90%, 55%, ${0.05 + energy * 0.15})`);
    aura.addColorStop(1, "hsla(260, 90%, 50%, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // 2. particles: drift slowly when idle, burst outward with your voice
    if (speaking && Math.random() < 0.3 + audio.level) {
      for (let i = 0; i < 1 + audio.level * 4; i++) {
        const a = Math.random() * Math.PI * 2;
        particles.push({ a, r: R * 1.1, v: 0.6 + Math.random() * 2.5 * (0.3 + audio.level), life: 1, size: 0.6 + Math.random() * 1.8, hue: 190 + Math.random() * 100 });
      }
    }
    if (particles.length < 40 && Math.random() < 0.05) {
      particles.push({ a: Math.random() * Math.PI * 2, r: R * (1.3 + Math.random()), v: 0.15, life: 1, size: 0.8, hue: 210 });
    }
    ctx.globalCompositeOperation = "lighter";
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.r += p.v;
      p.a += 0.002;
      p.life -= 0.008 + p.v * 0.002;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.fillStyle = `hsla(${p.hue}, 100%, 70%, ${p.life * 0.8})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(p.a) * p.r, cy + Math.sin(p.a) * p.r, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // waveform: a light beam through the middle of the orb
    const wy = cy, ww = Math.min(w * 0.92, 1100), wx = cx - ww / 2;
    const lg = ctx.createLinearGradient(wx, 0, wx + ww, 0);
    lg.addColorStop(0, "rgba(34,211,238,0)");
    lg.addColorStop(0.5, `rgba(167,139,250,${0.4 + energy * 0.6})`);
    lg.addColorStop(1, "rgba(232,121,249,0)");
    ctx.strokeStyle = lg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const pts = 128;
    for (let i = 0; i <= pts; i++) {
      const x = wx + (i / pts) * ww;
      const s = audio ? (audio.wave[Math.floor((i / pts) * (audio.wave.length - 1))] - 128) / 128 : 0;
      const env = Math.sin((i / pts) * Math.PI); // taper ends
      const y = wy + s * env * 90 * energy + Math.sin(i * 0.15 + t * 3) * 1.5 * env;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();

    // 3. spectrum ring
    const vals = audio ? bandValues(audio.freq, audio.hzPerBin) : null;
    const ring = ctx.createConicGradient(t * 0.4, cx, cy);
    ring.addColorStop(0, "#22d3ee");
    ring.addColorStop(0.33, "#818cf8");
    ring.addColorStop(0.66, "#e879f9");
    ring.addColorStop(1, "#22d3ee");
    ctx.strokeStyle = ring;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2, (Math.PI * 2 * R) / BARS * 0.45);
    for (let i = 0; i < BARS; i++) {
      const half = BARS / 2;
      const idx = i < half ? i : BARS - 1 - i;
      const v = vals ? vals[idx] * energy * 1.6 : 0;
      bars[i] += (v - bars[i]) * 0.35;
      const len = 2 + bars[i] * R * 1.1 + Math.sin(t * 2 + i * 0.3) * 1.5;
      const a = (i / BARS) * Math.PI * 2 - Math.PI / 2;
      const r0 = R * 1.18;
      ctx.globalAlpha = 0.35 + Math.min(0.65, bars[i] * 2 + energy * 0.3);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (core) {
      // 4. liquid core: blob made of layered sine waves, wobbles with voice
      for (let layer = 0; layer < 3; layer++) {
        const pts = 72;
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const wob =
            Math.sin(a * 3 + t * (1.2 + layer * 0.4)) * 0.5 +
            Math.sin(a * 5 - t * (1.7 + layer * 0.3)) * 0.3 +
            Math.sin(a * 2 + t * 0.6 + layer) * 0.2;
          const breathe = 1 + Math.sin(t * 1.4) * 0.025;
          const r = R * (0.9 - layer * 0.12) * breathe * (1 + wob * (0.03 + energy * 0.16));
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.05, cx, cy, R);
        const hues = [[190, 255], [250, 300], [170, 210]][layer];
        g.addColorStop(0, `hsla(${hues[0]}, 100%, ${68 + energy * 8}%, ${0.5 + energy * 0.25})`);
        g.addColorStop(1, `hsla(${hues[1]}, 90%, 50%, ${0.15 + energy * 0.25})`);
        ctx.fillStyle = g;
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      // inner highlight
      const hl = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, 0, cx - R * 0.25, cy - R * 0.3, R * 0.5);
      hl.addColorStop(0, "rgba(255,255,255,0.35)");
      hl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = hl;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalCompositeOperation = "source-over";
    }
  }

  return { draw, resize };
}
