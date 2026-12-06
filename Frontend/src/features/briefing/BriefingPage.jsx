import { useEffect, useRef, useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import Robot from "../sound-analyzer/Robot.jsx";
import EmailView from "../inbox/EmailView.jsx";
import { senderName, shortDate } from "../../components/useRecentEmails.js";
import { playWithMouth } from "../voice-assistant/pipVoice.js";
import { getBriefing } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";
import "./briefing.css";

export const AUTO_KEY = "pip-briefing-auto";

export default function BriefingPage({ user }) {
  const [data, setData] = useState(null);
  const [state, setState] = useState("idle"); // idle | loading | speaking
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [auto, setAuto] = useState(() => { try { return localStorage.getItem(AUTO_KEY) !== "off"; } catch { return true; } });
  const robotRef = useRef(null);
  const stopRef = useRef(null);
  useEffect(() => () => stopRef.current?.(), []);

  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="hear your daily briefing" />;

  async function play() {
    setError("");
    setState("loading");
    try {
      const b = data || (await getBriefing());
      setData(b);
      setState("speaking");
      const { done, stop } = await playWithMouth(b.speech, robotRef.current);
      stopRef.current = stop;
      await done;
    } catch (e) {
      setError(e.message);
    }
    setState("idle");
  }

  function toggleAuto() {
    const v = !auto;
    setAuto(v);
    try { localStorage.setItem(AUTO_KEY, v ? "on" : "off"); } catch {}
  }

  return (
    <main className="brief">
      <section className="brief-hero">
        <div className="brief-pip"><Robot ref={robotRef} state={state === "speaking" ? "voice" : state === "loading" ? "thinking" : "idle"} /></div>
        <div className="brief-copy">
          <h1>Your daily briefing</h1>
          <p>One tap and Pip tells you what arrived in the last 24 hours and what really matters.</p>
          <div className="row">
            <button className="brief-play" onClick={play} disabled={state !== "idle"}>
              {state === "loading" ? "Reading your inbox…" : state === "speaking" ? "Pip is speaking…" : "▶ Play my briefing"}
            </button>
            {state === "speaking" && <button className="btn" onClick={() => stopRef.current?.()}>Stop</button>}
          </div>
          <label className="row brief-auto"><button className={`toggle ${auto ? "on" : ""}`} onClick={toggleAuto} aria-pressed={auto} /> Remind me every morning</label>
        </div>
      </section>

      <section className="page">
        {error && <p className="page-error">{error}</p>}
        {data && (
          <div className="stack">
            <div className="card"><p className="brief-speech">“{data.speech}”</p></div>
            <div className="row">
              <span className="badge blue">{data.total} new</span>
              <span className="badge">{data.unread} unread</span>
              {Object.entries(data.counts).map(([c, n]) => <span key={c} className="badge">{c}: {n}</span>)}
            </div>
            {openId ? (
              <div className="card" style={{ padding: 0 }}><EmailView id={openId} onClose={() => setOpenId(null)} /></div>
            ) : (
              <>
                {data.important.length > 0 && <h2 className="brief-h2">⭐ Important</h2>}
                {data.important.map((m) => (
                  <button key={m.id} className="mail-row" onClick={() => setOpenId(m.id)}>
                    <span className="from">{senderName(m.from)}</span><span className="muted">{shortDate(m.date)}</span>
                    <span className="subject">{m.subject}</span><span className="snippet">{m.short}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
