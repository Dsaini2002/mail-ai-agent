import { useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import MicButton from "../../components/MicButton.jsx";
import { senderName, shortDate } from "../../components/useRecentEmails.js";
import { findFiles, downloadUrl } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";
import "./attachments.css";

const icon = (f) =>
  /pdf/.test(f.mimeType) ? "📕" : /image/.test(f.mimeType) ? "🖼️" : /sheet|excel|csv/.test(f.mimeType) ? "📊" :
  /word|document/.test(f.mimeType) ? "📄" : /presentation|powerpoint/.test(f.mimeType) ? "📽️" : /zip|compressed/.test(f.mimeType) ? "🗜️" : "📎";
const size = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

export default function AttachmentsPage({ user }) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="find attachments" />;

  async function search(e) {
    e?.preventDefault();
    setBusy(true);
    setError("");
    try { setResult(await findFiles(q)); } catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <main className="page">
      <div className="page-head"><div><h1>📎 Attachment finder</h1><p>Describe the file in your own words. No need to remember the subject.</p></div></div>
      <form className="row" onSubmit={search}>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder='e.g. "the PDF my landlord sent last month" or "offer letter"' />
        <MicButton value={q} onChange={setQ} />
        <button className="btn primary" disabled={busy}>{busy ? "Searching…" : "Find"}</button>
      </form>
      {error && <p className="page-error">{error}</p>}
      {result && (
        <>
          <p className="muted">Gmail search used: <code>{result.query}</code></p>
          {result.files.length === 0 ? <div className="empty">No files found. Try different words.</div> : (
            <div className="att-grid">
              {result.files.map((f) => (
                <a key={f.messageId + f.attachmentId} className="att" href={downloadUrl(f)} download={f.filename}>
                  <span className="att-icon">{icon(f)}</span>
                  <b className="ellipsis">{f.filename}</b>
                  <span className="muted ellipsis">{senderName(f.from)} · {shortDate(f.date)}</span>
                  <span className="muted">{size(f.size)} · Download</span>
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
