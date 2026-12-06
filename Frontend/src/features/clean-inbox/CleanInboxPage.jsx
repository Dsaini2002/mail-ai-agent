import { useEffect, useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { getCandidates, unsubscribe, archiveSender, hideSender } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";

export default function CleanInboxPage({ user }) {
  const [senders, setSenders] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState({}); // email -> message
  const [confirm, setConfirm] = useState(null); // email awaiting archive confirmation
  const [busy, setBusy] = useState("");

  useEffect(() => { if (user) getCandidates().then((d) => setSenders(d.senders)).catch((e) => setError(e.message)); }, [user]);
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="clean your inbox" />;

  const act = async (s, kind) => {
    setBusy(s.email + kind);
    try {
      if (kind === "unsub") {
        const r = await unsubscribe(s.email);
        setStatus((x) => ({ ...x, [s.email]: r.url ? { text: r.message, url: r.url } : { text: r.message, ok: r.ok } }));
      } else if (kind === "archive") {
        const r = await archiveSender(s.email);
        setStatus((x) => ({ ...x, [s.email]: { text: `Archived ${r.archived} emails`, ok: true } }));
        setConfirm(null);
      } else {
        await hideSender(s.email, s.name);
        setStatus((x) => ({ ...x, [s.email]: { text: "Hidden. Saved to your Memory.", ok: true } }));
      }
    } catch (e) {
      setStatus((x) => ({ ...x, [s.email]: { text: e.message } }));
    }
    setBusy("");
  };

  return (
    <main className="page">
      <div className="page-head"><div><h1>🧹 Clean my inbox</h1><p>Newsletters and mailing lists from the last 2 months, least opened first.</p></div></div>
      {error && <p className="page-error">{error}</p>}
      {!senders && !error && <><p className="muted">Pip is looking through your inbox… this can take a few seconds.</p>{[1, 2, 3].map((i) => <div key={i} className="skeleton" />)}</>}
      {senders?.length === 0 && <div className="empty">Your inbox is already clean! 🎉</div>}
      <div className="stack">
        {senders?.map((s) => (
          <div key={s.email} className="card stack">
            <div className="row">
              <div className="grow">
                <b>{s.name}</b> <span className="muted">{s.email}</span>
                <div className="muted ellipsis">Latest: {s.lastSubject}</div>
              </div>
              <span className={`badge ${s.openRate < 20 ? "red" : s.openRate < 50 ? "amber" : "green"}`}>Opened {s.openRate}%</span>
              <span className="badge">{s.total} emails</span>
            </div>
            {status[s.email] ? (
              <div className="row">
                <span className={`badge ${status[s.email].ok ? "green" : "amber"}`}>{status[s.email].text}</span>
                {status[s.email].url && <a className="btn" href={status[s.email].url} target="_blank" rel="noreferrer noopener">Open unsubscribe page ↗</a>}
              </div>
            ) : confirm === s.email ? (
              <div className="row">
                <span>Archive all {s.total}+ emails from {s.name}? They stay searchable in "All Mail".</span>
                <button className="btn danger solid" onClick={() => act(s, "archive")} disabled={!!busy}>{busy ? "Archiving…" : "Yes, archive"}</button>
                <button className="btn" onClick={() => setConfirm(null)}>No</button>
              </div>
            ) : (
              <div className="row">
                {s.canUnsubscribe && <button className="btn primary" onClick={() => act(s, "unsub")} disabled={!!busy}>{busy === s.email + "unsub" ? "…" : "Unsubscribe"}</button>}
                <button className="btn" onClick={() => setConfirm(s.email)} disabled={!!busy}>Archive all</button>
                <button className="btn" onClick={() => act(s, "hide")} disabled={!!busy}>Hide in this app</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
