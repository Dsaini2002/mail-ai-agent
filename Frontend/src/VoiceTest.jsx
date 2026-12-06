import { useEffect, useRef, useState } from "react";
import { startLiveTranscription } from "./liveTranscribe.js";
import { speak } from "./api.js";
import "./voiceTest.css";

export default function VoiceTest() {
  const [status, setStatus] = useState("idle"); // idle | connecting | listening | error
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const stopRef = useRef(null);
  const micRef = useRef(null);

  useEffect(() => () => stopRef.current?.(), []);

  async function start() {
    setError("");
    setStatus("connecting");
    try {
      stopRef.current = await startLiveTranscription({
        onReady: () => setStatus("listening"),
        onInterim: setInterim,
        onFinal: (t) => {
          setFinalText((prev) => (prev ? prev + " " : "") + t.trim());
          setInterim("");
        },
        onLevel: (v) => micRef.current?.style.setProperty("--level", Math.min(1, v * 3).toFixed(3)),
        onError: (msg) => {
          setError(msg);
          stop();
          setStatus("error");
        },
      });
    } catch (err) {
      setError(err.name === "NotAllowedError" ? "Microphone permission was blocked. Allow it in the address bar and try again." : err.message);
      setStatus("error");
    }
  }

  function stop() {
    stopRef.current?.();
    stopRef.current = null;
    micRef.current?.style.setProperty("--level", 0);
    setStatus((s) => (s === "error" ? s : "idle"));
  }

  async function readBack() {
    setSpeaking(true);
    try {
      const audio = await speak(finalText);
      audio.onended = () => setSpeaking(false);
    } catch (err) {
      setError(err.message);
      setSpeaking(false);
    }
  }

  const listening = status === "listening";
  const label = { idle: "Tap the mic and start speaking", connecting: "Connecting to Gemini…", listening: "Listening…", error: "Tap the mic to try again" }[status];

  return (
    <section className="voice-test">
      <button
        ref={micRef}
        className={`mic ${listening ? "is-on" : ""} ${status === "connecting" ? "is-busy" : ""}`}
        onClick={listening || status === "connecting" ? stop : start}
        aria-label={listening ? "Stop" : "Start speaking"}
      >
        {listening ? (
          <svg viewBox="0 0 24 24" width="26" height="26"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        )}
      </button>
      <p className="mic-label">{label}</p>

      <div className={`transcript ${finalText || interim ? "has-text" : ""}`} aria-live="polite">
        {finalText || interim ? (
          <>
            <span>{finalText}</span>
            {interim && <span className="interim"> {interim}</span>}
          </>
        ) : (
          <span className="placeholder">Your words will appear here as you speak.</span>
        )}
      </div>

      {error && <p className="vt-error">{error}</p>}

      {finalText && !listening && (
        <div className="vt-actions">
          <button onClick={readBack} disabled={speaking}>{speaking ? "Speaking…" : "🔊 Read it back"}</button>
          <button onClick={() => setFinalText("")}>Clear</button>
        </div>
      )}
    </section>
  );
}
