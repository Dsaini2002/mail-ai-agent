import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMailLists } from "../../api.js";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import "../../components/page.css";
import "./mailLists.css";

const ICONS = {
  Interview: "🎤", Job: "💼", Personal: "💬", Work: "🏢", Finance: "💰", Travel: "✈️",
  Shopping: "🛍️", Social: "👥", Promotions: "🏷️", Updates: "🔔", Other: "📁",
};

const senderName = (from) => from.replace(/<[^>]+>/, "").replace(/"/g, "").trim() || from;
const shortDate = (d) => {
  const date = new Date(d);
  if (isNaN(date)) return "";
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString([], { day: "numeric", month: "short" });
};

export default function MailListsPage({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState("All");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setData(await getMailLists(40));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) load();
  }, [user]);

  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="sort your emails into lists" />;

  const lists = data?.lists || [];
  const shown = active === "All" ? lists : lists.filter((l) => l.name === active);
  const hidden = [...(data?.hidden.hiddenCategories || []), ...(data?.hidden.hiddenSenders || [])];

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Mail Lists</h1>
          <p>Your latest emails, sorted by Gemini.</p>
        </div>
        <button className="btn" onClick={load} disabled={loading}>{loading ? "Sorting…" : "↻ Refresh"}</button>
      </div>

      {hidden.length > 0 && (
        <p className="ml-hidden">
          🧠 Hidden by memory: <b>{hidden.join(", ")}</b> · <Link to="/memory">Manage</Link>
        </p>
      )}

      {error && <p className="page-error">{error}</p>}

      {!data && loading && [1, 2, 3, 4].map((i) => <div key={i} className="skeleton" />)}

      {data && (
        <>
          <div className="ml-chips">
            <button className={active === "All" ? "on" : ""} onClick={() => setActive("All")}>All <span>{data.total}</span></button>
            {lists.map((l) => (
              <button key={l.name} className={active === l.name ? "on" : ""} onClick={() => setActive(l.name)}>
                {ICONS[l.name]} {l.name} <span>{l.emails.length}</span>
              </button>
            ))}
          </div>

          {lists.length === 0 && <p className="page-muted">No emails to show.</p>}

          {shown.map((l) => (
            <section key={l.name} className="ml-list">
              <h2>{ICONS[l.name]} {l.name}</h2>
              {l.emails.map((m) => (
                <a
                  key={m.id}
                  className={`ml-mail ${m.unread ? "unread" : ""}`}
                  href={`https://mail.google.com/mail/u/0/#all/${m.threadId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="ml-from">{senderName(m.from)}</span>
                  <span className="ml-text"><b>{m.subject || "(no subject)"}</b> — {m.snippet}</span>
                  <span className="ml-date">{shortDate(m.date)}</span>
                </a>
              ))}
            </section>
          ))}
        </>
      )}
    </main>
  );
}
