import { useEffect, useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import ReplyComposer from "../reply/ReplyComposer.jsx";
import { getFollowUps, draftFollowUp } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";

export default function FollowUpsPage({ user }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);
  useEffect(() => { if (user) getFollowUps().then((d) => setItems(d.followUps)).catch((e) => setError(e.message)); }, [user]);
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="see who hasn't replied" />;

  return (
    <main className="page">
      <div className="page-head"><div><h1>⏳ Follow-up reminders</h1><p>Emails you sent 3–14 days ago that nobody has answered yet.</p></div></div>
      {error && <p className="page-error">{error}</p>}
      {!items && !error && [1, 2].map((i) => <div key={i} className="skeleton" />)}
      {items?.length === 0 && <div className="empty">Everyone has replied to you. Nice! ✨</div>}
      <div className="stack">
        {items?.map((f) => (
          <div key={f.threadId} className="card stack">
            <div className="row">
              <div className="grow"><b className="ellipsis">{f.subject || "(no subject)"}</b><div className="muted ellipsis">To {f.to}</div></div>
              <span className={`badge ${f.daysAgo >= 7 ? "red" : "amber"}`}>{f.daysAgo} days, no reply</span>
              {open !== f.messageId && <button className="btn primary" onClick={() => setOpen(f.messageId)}>Draft follow-up</button>}
            </div>
            {open === f.messageId && (
              <ReplyComposer
                getDraft={(instruction) => draftFollowUp(f.messageId, instruction)}
                onCancel={() => setOpen(null)}
                onSent={() => setItems((l) => l.filter((x) => x.threadId !== f.threadId))}
              />
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
