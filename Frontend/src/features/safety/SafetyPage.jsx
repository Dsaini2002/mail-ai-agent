import { useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import EmailReader from "../email-reader/EmailReader.jsx";
import { senderName, shortDate } from "../../components/useRecentEmails.js";
import { scanInbox } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";

export default function SafetyPage({ user }) {
  const [flagged, setFlagged] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="check your inbox for scams" />;

  async function scan() {
    setBusy(true);
    setError("");
    try { setFlagged((await scanInbox()).flagged); } catch (e) { setError(e.message); }
    setBusy(false);
  }

  return (
    <main className="page">
      <div className="page-head">
        <div><h1>🛡️ Scam & phishing check</h1><p>Gemini looks at your last 2 weeks of email for fake bank alerts, prize scams and other tricks.</p></div>
        <button className="btn primary" onClick={scan} disabled={busy}>{busy ? "Checking…" : flagged ? "Check again" : "Check my inbox"}</button>
      </div>
      {error && <p className="page-error">{error}</p>}
      {flagged?.length === 0 && <div className="empty">✅ Nothing suspicious found in your recent emails.</div>}
      {openId && <EmailReader id={openId} onClose={() => setOpenId(null)} />}
      {(
        <div className="stack">
          {flagged?.map((m) => (
            <button key={m.id} className="mail-row" onClick={() => setOpenId(m.id)} style={{ borderColor: m.verdict.risk === "dangerous" ? "rgba(248,113,113,0.5)" : "rgba(251,191,36,0.4)" }}>
              <span className="from">{senderName(m.from)}</span><span className="muted">{shortDate(m.date)}</span>
              <span className="subject">{m.subject}</span>
              <span className="snippet" style={{ whiteSpace: "normal" }}>
                <span className={`badge ${m.verdict.risk === "dangerous" ? "red" : "amber"}`}>{m.verdict.risk === "dangerous" ? "⛔ Dangerous" : "⚠️ Suspicious"}</span> {m.verdict.reason}
              </span>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
