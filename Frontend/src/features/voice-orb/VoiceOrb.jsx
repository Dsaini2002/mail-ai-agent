import { forwardRef, useEffect, useRef } from "react";
import { startOrb } from "./orbScene.js";
import "./voiceOrb.css";

// Pip's new look: a living sphere of purple light.
// Drive it like the old robot: set --level (0–1) on the element and pass state
// (off | idle | voice | thinking).
const VoiceOrb = forwardRef(function VoiceOrb({ state = "idle", size }, ref) {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => startOrb(canvasRef.current, hostRef.current), []);

  const setRefs = (el) => {
    hostRef.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  return (
    <div ref={setRefs} className="vorb" data-state={state} style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <span className="vorb-glow" />
      <span className="vorb-ring" />
      <canvas ref={canvasRef} className="vorb-canvas" />
    </div>
  );
});

export default VoiceOrb;
