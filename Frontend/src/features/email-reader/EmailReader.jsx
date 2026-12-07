import { useEffect, useRef, useState } from "react";
import { speak } from "../../api.js";
import SafetyBanner from "../safety/SafetyBanner.jsx";
import SummaryCard from "../summaries/SummaryCard.jsx";
import ReplyComposer from "../reply/ReplyComposer.jsx";
import { summarizeEmail } from "../summaries/api.js";
import { canReadAloud } from "../privacy/api.js";
import { getEmail } from "./api.js";
import { emailDocument } from "./emailFrame.js";
import "./emailReader.css";

const nameOf = (from = "") => from.replace(/<[^>]+>/, "").replace(/"/g, "").trim() || from;
const addressOf = (from = "") => from.match(/<([^>]+)>/)?.[1] || (from.includes("@") ? from : "");
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "✉";
const longDate = (d) => {
  const date = new Date(d);
  return isNaN(date) ? "" : date.toLocaleString([], { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
};
const fileSize = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

// Opened email: slides in from the right over the current page
export default function EmailReader({ id, onClose }) {
  const [email, setEmail] = useState(null);
  const [error, setError] = useState("");
  const [frameHeight, setFrameHeight] = useState(480);
  const [dark, setDark] = useState(false);
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(""); // summarize | read
  const [replying, setReplying] = useState(false);
  const [notice, setNotice] = useState("");
  const [closing, setClosing] = useState(false);
  const audioRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    setEmail(null); setError(""); setSummary(null); setReplying(false); setNotice("");
    getEmail(id).then(setEmail).catch((e) => setError(e.message));
    panelRef.current?.scrollTo({ top: 0 });
  }, [id]);

  // Esc closes; the page behind doesn't scroll while the reader is open
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; audioRef.current?.pause(); };
  }, []);

  function close() {
    setClosing(true);
    setTimeout(onClose, 220);
  }

  async function summarize() {
    setBusy("summarize"); setNotice("");
    try { setSummary(await summarizeEmail(id)); } catch (e) { setNotice(e.message); }
    setBusy("");
  }

  async function readAloud() {
    if (busy === "read") { audioRef.current?.pause(); setBusy(""); return; }
    setBusy("read"); setNotice("");
    try {
      const check = await canReadAloud(id).catch(() => ({ allowed: true }));
      if (!check.allowed) {
        setNotice("🔒 Privacy mode: this email looks sensitive (codes, passwords or bank details), so Pip won't read it aloud.");
        setBusy("");
        return;
      }
      const text = `Email from ${nameOf(email.from)}. Subject: ${email.subject}. ${email.text || ""}`.replace(/\s+/g, " ").slice(0, 600);
      audioRef.current = await speak(text);
      audioRef.current.onended = () => setBusy("");
      audioRef.current.onpause = () => setBusy("");
    } catch (e) {
      setNotice(`🔇 ${e.message}`);
      setBusy("");
    }
  }

  const sender = email ? nameOf(email.from) : "";

  return (
    <div className={`er-overlay ${closing ? "closing" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <aside className="er-panel" ref={panelRef} role="dialog" aria-label="Email">
        <header className="er-bar">
          <button className="er-back" onClick={close}>← Back</button>
          {email && (
            <div className="er-actions">
              <button className={busy === "summarize" ? "busy" : ""} onClick={summarize} disabled={!!busy && busy !== "read"}>✨ {busy === "summarize" ? "Summarizing…" : "Summarize"}</button>
              <button className={replying ? "on" : ""} onClick={() => setReplying((r) => !r)}>↩ Reply</button>
              <button className={busy === "read" ? "on" : ""} onClick={readAloud}>{busy === "read" ? "■ Stop" : "🔊 Read aloud"}</button>
              <button className={dark ? "on" : ""} onClick={() => setDark((d) => !d)} title="Show the email in dark colours">{dark ? "☀️ Light email" : "🌙 Dark email"}</button>
              <a href={`https://mail.google.com/mail/u/0/#all/${email.threadId}`} target="_blank" rel="noreferrer">Gmail ↗</a>
            </div>
          )}
        </header>

        {error && <p className="er-error">{error}</p>}

        {!email && !error && (
          <div className="er-loading">
            <div className="er-sk er-sk-title" /><div className="er-sk er-sk-line" /><div className="er-sk er-sk-paper" />
          </div>
        )}

        {email && (
          <div className="er-content">
            <section className="er-hero">
              <span className="er-label">Email · {longDate(email.date)}</span>
              <h1 className="er-subject">{email.subject || "(no subject)"}</h1>
              <div className="er-sender">
                <span className="er-avatar" aria-hidden="true">{initials(sender)}</span>
                <div className="er-who">
                  <b>{sender}</b>
                  <span>{addressOf(email.from)}</span>
                </div>
                <span className="er-to">to {nameOf(email.to)}{email.cc ? `, cc ${nameOf(email.cc)}` : ""}</span>
              </div>
            </section>

            {email.attachments?.length > 0 && (
              <div className="er-files">
                {email.attachments.map((a, i) => <span key={i}>📎 {a.name} <em>{fileSize(a.size)}</em></span>)}
              </div>
            )}

            <SafetyBanner id={id} />
            {notice && <p className="er-notice">{notice}</p>}
            {summary && <div className="er-block"><SummaryCard summary={summary} /></div>}
            {replying && (
              <div className="er-block">
                <ReplyComposer messageId={id} onCancel={() => setReplying(false)} onSent={() => setTimeout(() => setReplying(false), 2500)} />
              </div>
            )}

            <div className={`er-paper ${dark ? "dark" : ""}`}>
              <iframe
                title="Email content"
                sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
                srcDoc={emailDocument(email, { dark })}
                style={{ height: frameHeight }}
                onLoad={(e) => { try { setFrameHeight(e.target.contentDocument.documentElement.scrollHeight + 8); } catch {} }}
              />
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
