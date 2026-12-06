import { useEffect, useState } from "react";
import { getInboxEmail, speak } from "../../api.js";
import SafetyBanner from "../safety/SafetyBanner.jsx";
import SummaryCard from "../summaries/SummaryCard.jsx";
import ReplyComposer from "../reply/ReplyComposer.jsx";
import { summarizeEmail } from "../summaries/api.js";
import { canReadAloud } from "../privacy/api.js";
import "./inbox.css";

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Email HTML is shown inside a sandboxed iframe: no scripts can run, links open in a new tab
function frameDoc(email) {
  const body = email.html || `<pre>${escapeHtml(email.text || "(empty email)")}</pre>`;
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank">
<style>body{margin:0;padding:4px 2px;font:15px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1a1a1f;word-wrap:break-word}
img{max-width:100%;height:auto}pre{white-space:pre-wrap;font:inherit}table{max-width:100%}</style></head><body>${body}</body></html>`;
}

export default function EmailView({ id, onClose, onLoaded }) {
  const [email, setEmail] = useState(null);
  const [error, setError] = useState("");
  const [height, setHeight] = useState(400);
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState("");
  const [summary, setSummary] = useState(null);
  const [summarizing, setSummarizing] = useState(false);
  const [replying, setReplying] = useState(false);

  useEffect(() => {
    setEmail(null);
    setError("");
    setSummary(null);
    setReplying(false);
    setNotice("");
    getInboxEmail(id)
      .then((e) => {
        setEmail(e);
        onLoaded?.(id);
      })
      .catch((err) => setError(err.message));
  }, [id]);

  async function readAloud() {
    setReading(true);
    setNotice("");
    try {
      const check = await canReadAloud(id).catch(() => ({ allowed: true }));
      if (!check.allowed) {
        setNotice("🔒 Privacy mode: this email looks sensitive (codes, passwords or bank details), so Pip won't read it aloud.");
        setReading(false);
        return;
      }
      const text = `Email from ${email.from.replace(/<[^>]+>/, "")}. Subject: ${email.subject}. ${email.text || ""}`.slice(0, 1500);
      const audio = await speak(text);
      audio.onended = () => setReading(false);
    } catch {
      setReading(false);
    }
  }

  return (
    <section className="email-view">
      <div className="ev-bar">
        <button className="btn" onClick={onClose}>← Back</button>
        {email && (
          <div className="ev-actions">
            <button className="btn" onClick={async () => { setSummarizing(true); try { setSummary(await summarizeEmail(id)); } catch (e) { setNotice(e.message); } setSummarizing(false); }} disabled={summarizing}>{summarizing ? "Summarizing…" : "✨ Summarize"}</button>
            <button className="btn" onClick={() => setReplying((r) => !r)}>↩ Reply</button>
            <button className="btn" onClick={readAloud} disabled={reading}>{reading ? "Reading…" : "🔊 Read aloud"}</button>
            <a className="btn" href={`https://mail.google.com/mail/u/0/#all/${email.threadId}`} target="_blank" rel="noreferrer">Open in Gmail ↗</a>
          </div>
        )}
      </div>

      {error && <p className="page-error">{error}</p>}
      {!email && !error && <><div className="skeleton" /><div className="skeleton" style={{ height: 240 }} /></>}

      {email && (
        <article>
          <SafetyBanner id={id} />
          {notice && <p className="ev-notice">{notice}</p>}
          {summary && <div style={{ marginBottom: 14 }}><SummaryCard summary={summary} /></div>}
          {replying && <div style={{ marginBottom: 14 }}><ReplyComposer messageId={id} onCancel={() => setReplying(false)} onSent={() => setTimeout(() => setReplying(false), 2500)} /></div>}
          <h2 className="ev-subject">{email.subject || "(no subject)"}</h2>
          <div className="ev-meta">
            <div><b>{email.from}</b></div>
            <div className="ev-to">to {email.to}{email.cc && `, cc ${email.cc}`}</div>
            <div className="ev-date">{new Date(email.date).toLocaleString()}</div>
          </div>
          {email.attachments.length > 0 && (
            <div className="ev-files">
              {email.attachments.map((a, i) => <span key={i}>📎 {a.name}</span>)}
            </div>
          )}
          <iframe
            className="ev-body"
            title="Email content"
            sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
            srcDoc={frameDoc(email)}
            style={{ height }}
            onLoad={(e) => {
              try { setHeight(e.target.contentDocument.documentElement.scrollHeight + 20); } catch {}
            }}
          />
        </article>
      )}
    </section>
  );
}
