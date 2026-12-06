import { useEffect, useRef, useState } from "react";
import { createVoiceDetector } from "./voiceDetector.js";
import { createOrbRenderer } from "./orbRenderer.js";
import Robot from "./Robot.jsx";
import "./soundAnalyzer.css";

// Feed voice level + 5 frequency bands into the robot's CSS variables
const MOUTH_BANDS = [[150, 300], [300, 600], [600, 1200], [1200, 2400], [2400, 4500]];
function driveRobot(el, audio) {
  if (!audio) return;
  el.style.setProperty("--level", audio.speaking ? audio.level.toFixed(3) : 0);
  if (!audio.speaking) return;
  MOUTH_BANDS.forEach(([f0, f1], i) => {
    const a = Math.floor(f0 / audio.hzPerBin), b = Math.ceil(f1 / audio.hzPerBin);
    let s = 0;
    for (let k = a; k < b; k++) s += audio.freq[k];
    el.style.setProperty(`--b${i}`, (s / (b - a) / 255).toFixed(3));
  });
}

export default function SoundAnalyzerPage() {
  const canvasRef = useRef(null);
  const detectorRef = useRef(null);
  const robotRef = useRef(null);
  const [on, setOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [noise, setNoise] = useState(0);
  const [sensitivity, setSensitivity] = useState("medium");
  const [error, setError] = useState("");

  // Render loop runs always (idle orb breathes even when the mic is off)
  useEffect(() => {
    const renderer = createOrbRenderer(canvasRef.current, { core: false });
    const onResize = () => renderer.resize();
    window.addEventListener("resize", onResize);
    let raf, frame = 0, lastSpeaking = false;
    const loop = () => {
      const audio = detectorRef.current?.read() || null;
      renderer.draw(audio);
      if (robotRef.current) driveRobot(robotRef.current, audio);
      if (audio && audio.speaking !== lastSpeaking) setSpeaking((lastSpeaking = audio.speaking));
      if (audio && ++frame % 15 === 0) setNoise(audio.noise);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      detectorRef.current?.stop();
      detectorRef.current = null;
    };
  }, []);

  async function toggle() {
    setError("");
    if (on) {
      detectorRef.current?.stop();
      detectorRef.current = null;
      setOn(false);
      setSpeaking(false);
      return;
    }
    try {
      detectorRef.current = await createVoiceDetector({ sensitivity });
      setOn(true);
    } catch (err) {
      setError(err.name === "NotAllowedError" ? "Microphone permission was blocked. Allow it in the address bar." : err.message);
    }
  }

  function changeSensitivity(s) {
    setSensitivity(s);
    detectorRef.current?.setSensitivity(s);
  }

  const status = !on ? "Tap start and speak" : speaking ? "Voice detected" : "Listening… background noise is ignored";
  const noiseLabel = noise < 0.25 ? "Quiet room" : noise < 0.5 ? "Some background noise" : "Noisy room";

  return (
    <main className="sa">
      <canvas ref={canvasRef} className="sa-canvas" />
      <Robot ref={robotRef} state={!on ? "off" : speaking ? "voice" : "idle"} />

      <div className={`sa-status ${speaking ? "is-voice" : ""} ${on ? "is-on" : ""}`}>
        <span className="sa-dot" />
        {status}
      </div>

      <div className="sa-controls">
        {error && <p className="sa-error">{error}</p>}
        <button className={`sa-start ${on ? "is-on" : ""}`} onClick={toggle}>
          <span>{on ? "Stop" : "Start listening"}</span>
        </button>
        <div className="sa-row">
          <div className="sa-seg" role="radiogroup" aria-label="Sensitivity">
            {["low", "medium", "high"].map((s) => (
              <button key={s} className={sensitivity === s ? "on" : ""} onClick={() => changeSensitivity(s)} role="radio" aria-checked={sensitivity === s}>
                {s[0].toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
          {on && <span className="sa-noise">{noiseLabel}</span>}
        </div>
      </div>
    </main>
  );
}
