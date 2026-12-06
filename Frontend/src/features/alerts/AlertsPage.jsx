import { useEffect, useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { senderName } from "../../components/useRecentEmails.js";
import { getJSON, putJSON } from "../../http.js";
import { alertHistory } from "./api.js";
import { notifyPermission, askNotifyPermission } from "./notify.js";
import "../../components/page.css";
import "../../components/ui.css";

export default function AlertsPage({ user }) {
  const [settings, setSettings] = useState(null);
  const [history, setHistory] = useState([]);
  const [perm, setPerm] = useState(notifyPermission());

  useEffect(() => {
    if (!user) return;
    getJSON("/api/features/privacy/settings").then(setSettings);
    alertHistory().then((d) => setHistory(d.history));
  }, [user]);

  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="get important email alerts" />;

  const toggle = async () => setSettings(await putJSON("/api/features/privacy/settings", { alerts: !settings.alerts }));

  return (
    <main className="page">
      <div className="page-head"><div><h1>📬 Important email alerts</h1><p>Gemini checks new mail every 2 minutes and Pip tells you only about what matters. Newsletters wait.</p></div></div>
      <div className="card row">
        <div className="grow"><b>Alerts</b><div className="muted">Interviews, real people, bills, bank and security, deadlines. Uses your Memory preferences too.</div></div>
        {settings && <button className={`toggle ${settings.alerts ? "on" : ""}`} onClick={toggle} aria-pressed={settings.alerts} />}
      </div>
      <div className="card row">
        <div className="grow"><b>Browser notifications</b><div className="muted">Get a pop-up even when this tab is in the background (while the website is open).</div></div>
        {perm === "granted" ? <span className="badge green">On</span>
          : perm === "denied" ? <span className="badge red">Blocked in browser settings</span>
          : perm === "unsupported" ? <span className="badge">Not supported</span>
          : <button className="btn primary" onClick={async () => setPerm(await askNotifyPermission())}>Turn on</button>}
      </div>
      <h2 style={{ fontSize: 16, margin: "24px 0 10px" }}>Recent alerts</h2>
      {history.length === 0 ? <div className="empty">No alerts yet. Pip will let you know when something important arrives.</div> : (
        <div className="stack">
          {history.map((a) => (
            <div key={a.id + a.at} className="card">
              <div className="row"><b className="grow ellipsis">{senderName(a.from)}</b><span className="muted">{new Date(a.at).toLocaleString()}</span></div>
              <div>{a.subject}</div>
              <div className="muted">{a.reason}</div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
