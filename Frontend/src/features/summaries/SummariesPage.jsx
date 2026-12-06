import { useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { useRecentEmails, senderName, shortDate } from "../../components/useRecentEmails.js";
import { summarizeEmail, summarizeThread } from "./api.js";
import SummaryCard from "./SummaryCard.jsx";
import "../../components/page.css";
import "../../components/ui.css";

export default function SummariesPage({ user }) {
  const { emails, error } = useRecentEmails(user);
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState("");
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="summarize your emails" />;

  async function run(m, thread) {
    const key = thread ? `t:${m.threadId}` : `e:${m.id}`;
    setBusy(key);
    try {
      const s = thread ? await summarizeThread(m.threadId) : await summarizeEmail(m.id);
      setResults((r) => ({ ...r, [m.id]: s }));
    } catch (e) {
      setResults((r) => ({ ...r, [m.id]: { error: e.message } }));
    }
    setBusy("");
  }

  return (
    <main className="page">
      <div className="page-head"><div><h1>✨ Smart summaries</h1><p>Long email or a 20-message thread? Get the point in a few seconds.</p></div></div>
      {error && <p className="page-error">{error}</p>}
      {!emails && !error && [1, 2, 3].map((i) => <div key={i} className="skeleton" />)}
      <div className="stack">
        {emails?.map((m) => (
          <div key={m.id} className="card stack">
            <div className="row">
              <div className="grow">
                <div className="row"><b className="ellipsis">{senderName(m.from)}</b><span className="muted">{shortDate(m.date)}</span></div>
                <div className="ellipsis">{m.subject || "(no subject)"}</div>
              </div>
              <button className="btn" onClick={() => run(m, false)} disabled={!!busy}>{busy === `e:${m.id}` ? "…" : "Summarize"}</button>
              <button className="btn" onClick={() => run(m, true)} disabled={!!busy}>{busy === `t:${m.threadId}` ? "…" : "Whole thread"}</button>
            </div>
            {results[m.id]?.error && <p className="page-error">{results[m.id].error}</p>}
            {results[m.id] && !results[m.id].error && <SummaryCard summary={results[m.id]} />}
          </div>
        ))}
      </div>
    </main>
  );
}
