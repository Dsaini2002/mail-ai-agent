import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { getSuggestions, acceptSuggestion, dismissSuggestion } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";

export default function SmartMemoryPage({ user }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { if (user) getSuggestions().then((d) => setList(d.suggestions)).catch((e) => setError(e.message)); }, [user]);
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="see Pip's suggestions" />;

  const done = (s) => setList((l) => l.filter((x) => x.email !== s.email));

  return (
    <main className="page">
      <div className="page-head"><div><h1>🧠 Pip learns by itself</h1><p>Pip notices senders you never open and offers to hide them. Accepted ones are saved in your <Link to="/memory">Memory</Link>.</p></div></div>
      {error && <p className="page-error">{error}</p>}
      {!list && !error && [1, 2].map((i) => <div key={i} className="skeleton" />)}
      {list?.length === 0 && <div className="empty">No suggestions right now. Pip keeps watching. 👀</div>}
      <div className="stack">
        {list?.map((s) => (
          <div key={s.email} className="card row">
            <span style={{ fontSize: 26 }}>🤖</span>
            <div className="grow"><div>{s.message}</div><div className="muted">{s.email}</div></div>
            <button className="btn primary" onClick={() => acceptSuggestion(s).then(() => done(s))}>Yes, hide</button>
            <button className="btn" onClick={() => dismissSuggestion(s).then(() => done(s))}>No, keep</button>
          </div>
        ))}
      </div>
    </main>
  );
}
