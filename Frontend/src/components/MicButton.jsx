import { useEffect, useRef, useState } from "react";
import { startLiveTranscription } from "../liveTranscribe.js";

// Mic button that types what you say into a text field (Gemini live transcription)
export default function MicButton({ value, onChange, className = "" }) {
  const [on, setOn] = useState(false);
  const stopRef = useRef(null);
  useEffect(() => () => stopRef.current?.(), []);

  async function toggle() {
    if (on) { stopRef.current?.(); setOn(false); return; }
    let base = value ? value.trim() + " " : "";
    try {
      stopRef.current = await startLiveTranscription({
        onReady: () => setOn(true),
        onInterim: (t) => onChange(base + t),
        onFinal: (t) => { base += t.trim() + " "; onChange(base); },
        onError: () => { stopRef.current?.(); setOn(false); },
      });
    } catch {
      setOn(false);
    }
  }
  return (
    <button type="button" className={`mic-btn ${on ? "on" : ""} ${className}`} onClick={toggle} aria-label={on ? "Stop" : "Speak"}>
      {on ? "■" : "🎤"}
    </button>
  );
}
