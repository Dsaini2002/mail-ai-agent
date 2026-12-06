import { useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { useRecentEmails, senderName, shortDate } from "../../components/useRecentEmails.js";
import ReplyComposer from "./ReplyComposer.jsx";
import "../../components/page.css";
import "../../components/ui.css";

export default function ReplyPage({ user }) {
  const { emails, error } = useRecentEmails(user);
  const [picked, setPicked] = useState(null);
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="reply by voice" />;

  return (
    <main className="page">
      <div className="page-head"><div><h1>🗣️ Reply by voice</h1><p>Pick an email, say what you want to reply, and Gemini writes it for you.</p></div></div>
      {picked ? (
        <div className="stack">
          <div className="card"><span className="muted">Replying to</span><div><b>{senderName(picked.from)}</b> — {picked.subject}</div></div>
          <ReplyComposer messageId={picked.id} onCancel={() => setPicked(null)} />
        </div>
      ) : (
        <div className="stack">
          {error && <p className="page-error">{error}</p>}
          {!emails && !error && [1, 2, 3].map((i) => <div key={i} className="skeleton" />)}
          {emails?.map((m) => (
            <button key={m.id} className="mail-row" onClick={() => setPicked(m)}>
              <span className="from">{senderName(m.from)}</span><span className="muted">{shortDate(m.date)}</span>
              <span className="subject">{m.subject || "(no subject)"}</span><span className="snippet">{m.snippet}</span>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
