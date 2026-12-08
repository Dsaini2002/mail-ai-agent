// A 3D sphere made of glowing dots (magenta → violet → blue).
// It reads two things from its host element every frame:
//   --level      (0–1)  how loud the voice is right now
//   data-state   off | idle | voice | thinking
// so any page can drive it just by setting those, like the old robot.

const COLORS = [
  [255, 79, 216], // pink / magenta (top)
  [176, 92, 255], // violet (middle)
  [79, 107, 255], // blue (bottom)
];

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function colorFor(y) {
  // y: -1 (top) .. 1 (bottom)
  const t = (y + 1) / 2;
  return t < 0.5 ? mix(COLORS[0], COLORS[1], t * 2) : mix(COLORS[1], COLORS[2], (t - 0.5) * 2);
}

// Evenly spread points on a sphere (Fibonacci lattice)
function makePoints(n) {
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = golden * i;
    pts.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, seed: Math.random() * Math.PI * 2, c: colorFor(y) });
  }
  return pts;
}

const MODES = {
  off: { speed: 0.05, wave: 0.01, glow: 0.35, swirl: 0 },
  idle: { speed: 0.12, wave: 0.03, glow: 0.75, swirl: 0 },
  voice: { speed: 0.22, wave: 0.05, glow: 1, swirl: 0 },
  thinking: { speed: 0.55, wave: 0.06, glow: 1, swirl: 1 },
};

export function startOrb(canvas, host) {
  const ctx = canvas.getContext("2d");
  const small = Math.min(window.innerWidth, window.innerHeight) < 500;
  const pts = makePoints(small ? 2600 : 4600);
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  let w = 0, h = 0, dpr = 1;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  // values ease toward their targets so state changes feel smooth
  const cur = { speed: 0.12, wave: 0.03, glow: 0.75, swirl: 0, level: 0 };
  let rotY = 0, rotX = -0.35, t = 0, last = performance.now(), raf;

  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const state = host.dataset.state || "idle";
    const target = MODES[state] || MODES.idle;
    const level = Math.max(0, Math.min(1, parseFloat(host.style.getPropertyValue("--level")) || 0));
    const k = 1 - Math.exp(-dt * 6);
    cur.speed += (target.speed - cur.speed) * k;
    cur.wave += (target.wave - cur.wave) * k;
    cur.glow += (target.glow - cur.glow) * k;
    cur.swirl += (target.swirl - cur.swirl) * k;
    cur.level += (level - cur.level) * (1 - Math.exp(-dt * (level > cur.level ? 18 : 5)));

    const motion = reduce ? 0.25 : 1;
    t += dt * motion;
    rotY += dt * (cur.speed + cur.level * 0.5) * motion;
    rotX = -0.35 + Math.sin(t * 0.3) * 0.08;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) * 0.36 * (1 + cur.level * 0.08);
    const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
    const amp = cur.wave + cur.level * 0.16;
    const dotBase = Math.max(0.6, R / 150);

    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      // ripples travel over the surface; louder voice = bigger waves
      const wave =
        Math.sin(p.y * 6 + t * 2.4 + p.seed * 0.3) * 0.5 +
        Math.sin((p.x + p.z) * 5 - t * 3.1) * 0.35 +
        Math.sin(p.seed + t * 4) * 0.15 * cur.level;
      let s = 1 + amp * wave;
      let x = p.x, y = p.y, z = p.z;
      // thinking: bands of the sphere twist in opposite directions
      if (cur.swirl > 0.01) {
        const tw = Math.sin(y * 3 + t * 2) * 0.9 * cur.swirl;
        const c = Math.cos(tw), sn = Math.sin(tw);
        const nx = x * c - z * sn;
        z = x * sn + z * c;
        x = nx;
      }
      x *= s; y *= s; z *= s;
      // rotate
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      const y1 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const persp = 2.6 / (2.6 + z2);
      const sx = cx + x1 * R * persp;
      const sy = cy + y1 * R * persp;
      const depth = (1 - z2) / 2; // 1 = front, 0 = back
      const a = Math.min(1, (0.18 + depth * 0.9) * cur.glow);
      const size = dotBase * (0.55 + depth * 0.9) * (1 + cur.level * 0.4);
      const [r, g, b] = p.c;
      ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(3)})`;
      ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
    }
    ctx.globalCompositeOperation = "source-over";
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
  };
}
