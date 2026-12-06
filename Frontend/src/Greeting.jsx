import { useEffect, useRef, useState } from "react";
import { textToSpeech } from "./api.js";
import VoiceTest from "./VoiceTest.jsx";
import "./greeting.css";

const GREETING = "Hello! How are you doing?";
const SUBTEXT = "I'm your AI mail agent.";

export default function Greeting() {
  const [state, setState] = useState("loading"); // loading | speaking | needs-tap | done | error
  const audioRef = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // avoid double run in React StrictMode
    started.current = true;

    textToSpeech(`${GREETING} ${SUBTEXT}`)
      .then((blob) => {
        const audio = new Audio(URL.createObjectURL(blob));
        audio.onplay = () => setState("speaking");
        audio.onended = () => setState("done");
        audioRef.current = audio;
        return audio.play().catch(() => setState("needs-tap")); // browser blocked autoplay
      })
      .catch(() => setState("error")); // greeting still shows as text
  }, []);

  // If autoplay was blocked, play on the first click/tap anywhere
  useEffect(() => {
    if (state !== "needs-tap") return;
    const play = () => audioRef.current?.play();
    window.addEventListener("pointerdown", play, { once: true });
    return () => window.removeEventListener("pointerdown", play);
  }, [state]);

  return (
    <main className="greeting">
      <div className={`voice-dot ${state === "speaking" ? "is-speaking" : ""}`} aria-hidden="true" />
      <h1>{GREETING}</h1>
      <p>{SUBTEXT}</p>
      {state === "needs-tap" && (
        <button className="tap" onClick={() => audioRef.current?.play()}>🔊 Tap to hear</button>
      )}
      <VoiceTest />
    </main>
  );
}
