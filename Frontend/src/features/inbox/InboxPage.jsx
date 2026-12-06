import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getInbox } from "../../api.js";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import EmailView from "./EmailView.jsx";
import "../../components/page.css";
import "./inbox.css";

const senderName = (from) => from.replace(/<[^>]+>/, "").replace(/"/g, "").trim() || from;
const shortDate = (d) => {
  const date = new Date(d);
  if (isNaN(date)) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (date.getFullYear() === now.getFullYear()) return date.toLocaleDateString([], { day: "numeric", month: "short" });
  return date.toLocaleDateString();
};

export default function InboxPage({ user }) {
  const [messages, setMessages] = useState([]);
  const [nextPage, setNextPage] = useState(null);
  const [info, setInfo] = useState(null); // total, unread, hidden
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(null);
  const sentinel = useRef(null);
  const loadingRef = useRef(false);

  const load = useCallback(async (q, pageToken) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setError("");
    try {
      const data = await getInbox({ q, pageToken });
      setMessages((prev) => (pageToken ? [...prev, ...data.messages] : data.messages));
      setNextPage(data.nextPageToken);
      if (!pageToken) setInfo({ total: data.total, unread: data.unread, hidden: data.hidden });
    } catch (err) {
      setError(err.message);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  // First page / new search
  useEffect(() => {
    if (user) load(query);
  }, [user, query, load]);

  // Load the next page when you scroll to the bottom
  useEffect(() => {
    if (!sentinel.current || !nextPage) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && load(query, nextPage), { rootMargin: "400px" });
    io.observe(sentinel.current);
    return () => io.disconnect();
  }, [nextPage, query, load]);

  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="see your inbox" />;

  const hidden = [...(info?.hidden.hiddenCategories || []), ...(info?.hidden.hiddenSenders || [])];

  function markRead(id) {
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, unread: false } : m)));
  }

  return (
    <main className={`inbox ${openId ? "has-open" : ""}`}>
      <section className="inbox-list">
        <div className="inbox-head">
          <h1>Inbox</h1>
          {info?.total != null && (
            <span className="inbox-count">
              {info.total.toLocaleString()} emails · {info.unread.toLocaleString()} unread
            </span>
          )}
        </div>

        <form
          className="inbox-search"
          onSubmit={(e) => {
            e.preventDefault();
            setOpenId(null);
            setQuery(search.trim());
          }}
        >
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search mail (e.g. from:amazon, is:unread, interview)" />
          {query && (
            <button type="button" onClick={() => { setSearch(""); setQuery(""); }} aria-label="Clear search">✕</button>
          )}
        </form>

        {hidden.length > 0 && (
          <p className="inbox-hidden">🧠 Hidden by memory: <b>{hidden.join(", ")}</b> · <Link to="/memory">Manage</Link></p>
        )}

        {error && <p className="page-error">{error}</p>}

        <ul className="inbox-rows">
          {messages.map((m) => (
            <li key={m.id}>
              <button
                className={`inbox-row ${m.unread ? "unread" : ""} ${openId === m.id ? "open" : ""}`}
                onClick={() => setOpenId(m.id)}
              >
                <span className="r-from">{m.starred && <span className="r-star">★</span>}{senderName(m.from)}</span>
                <span className="r-date">{shortDate(m.date)}</span>
                <span className="r-subject">{m.subject || "(no subject)"}</span>
                <span className="r-snippet">{m.snippet}</span>
              </button>
            </li>
          ))}
        </ul>

        {loading && [1, 2, 3].map((i) => <div key={i} className="skeleton" />)}
        {!loading && messages.length === 0 && !error && <p className="page-muted inbox-empty">No emails found.</p>}
        {!loading && !nextPage && messages.length > 0 && <p className="page-muted inbox-end">That's everything.</p>}
        <div ref={sentinel} />
      </section>

      {openId && <EmailView id={openId} onClose={() => setOpenId(null)} onLoaded={markRead} />}
    </main>
  );
}
