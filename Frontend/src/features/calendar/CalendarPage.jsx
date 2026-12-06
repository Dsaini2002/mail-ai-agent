import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import MicButton from "../../components/MicButton.jsx";
import ReplyComposer from "../reply/ReplyComposer.jsx";
import { notifyPermission, askNotifyPermission } from "../alerts/notify.js";
import { listReminders, addReminderText, updateReminder, deleteReminder } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";
import "./calendar.css";

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const fmt = (iso, allDay) =>
  new Date(iso).toLocaleString([], allDay ? { weekday: "short", day: "numeric", month: "short" } : { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function CalendarPage({ user }) {
  const [reminders, setReminders] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selected, setSelected] = useState(null);
  const [sending, setSending] = useState(null);
  const [perm, setPerm] = useState(notifyPermission());
  const [params] = useSearchParams();

  const load = () => listReminders().then((d) => setReminders(d.reminders)).catch((e) => setError(e.message));
  useEffect(() => { if (user) load(); }, [user]);
  useEffect(() => { const due = params.get("due"); if (due) setSending(due); }, [params]);

  const byDay = useMemo(() => {
    const m = new Map();
    for (const r of reminders || []) { const k = dayKey(new Date(r.dueAt)); m.set(k, [...(m.get(k) || []), r]); }
    return m;
  }, [reminders]);

  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="use your calendar" />;

  async function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setError(""); setMsg("");
    try {
      const { reminder, confirmation } = await addReminderText(text);
      setMsg(confirmation || `Saved: ${reminder.title}`);
      setText("");
      load();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  // month grid
  const first = new Date(month);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7)); // Monday first
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const todayKey = dayKey(new Date());

  const now = Date.now();
  const shown = (reminders || []).filter((r) => (selected ? dayKey(new Date(r.dueAt)) === selected : !r.done && (new Date(r.dueAt) >= now - 864e5 || r.notified)));

  return (
    <main className="page">
      <div className="page-head"><div><h1>📅 Calendar & reminders</h1><p>Tell Pip what to remember and when. On that date Pip reminds you, and an email can be ready to send.</p></div></div>

      <form className="row" onSubmit={add}>
        <input className="input grow" value={text} onChange={(e) => setText(e.target.value)} placeholder='e.g. "Remind me to send the rent message to my landlord on 10 December"' />
        <MicButton value={text} onChange={setText} />
        <button className="btn primary" disabled={busy || !text.trim()}>{busy ? "Saving…" : "Remember"}</button>
      </form>
      {msg && <p className="cal-ok">🤖 {msg}</p>}
      {error && <p className="page-error">{error}</p>}
      {perm === "default" && <p className="muted">Want a pop-up even when this tab is in the background? <button className="btn" onClick={async () => setPerm(await askNotifyPermission())}>Turn on notifications</button></p>}

      <div className="cal">
        <div className="cal-head">
          <button className="btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
          <b>{month.toLocaleString([], { month: "long", year: "numeric" })}</b>
          <button className="btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
        </div>
        <div className="cal-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="cal-dow">{d}</span>)}
          {days.map((d) => {
            const k = dayKey(d), items = byDay.get(k) || [];
            return (
              <button key={k} className={`cal-day ${d.getMonth() !== month.getMonth() ? "out" : ""} ${k === todayKey ? "today" : ""} ${selected === k ? "sel" : ""}`} onClick={() => setSelected(selected === k ? null : k)}>
                <span>{d.getDate()}</span>
                <span className="cal-dots">{items.slice(0, 3).map((r) => <i key={r.id} className={r.done ? "done" : r.email ? "mail" : ""} />)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <h2 className="cal-h2">{selected ? "Reminders on this day" : "Upcoming"} {selected && <button className="btn" onClick={() => setSelected(null)}>Show all</button>}</h2>
      {shown.length === 0 ? <div className="empty">Nothing here yet.</div> : (
        <div className="stack">
          {shown.map((r) => (
            <div key={r.id} className={`card stack ${r.done ? "cal-done" : ""}`}>
              <div className="row">
                <div className="grow">
                  <b>{r.title}</b>
                  <div className="muted">{fmt(r.dueAt, r.allDay)}{r.note ? ` · ${r.note}` : ""}</div>
                </div>
                {r.notified && !r.done && <span className="badge red">Due</span>}
                {r.email && <span className="badge violet">✉️ Email ready</span>}
                {!r.done && r.email && <button className="btn primary" onClick={() => setSending(sending === r.id ? null : r.id)}>Review & send</button>}
                <button className="btn" onClick={() => updateReminder(r.id, { done: !r.done }).then(load)}>{r.done ? "Undo" : "Done"}</button>
                <button className="btn" onClick={() => deleteReminder(r.id).then(load)} aria-label="Delete">🗑</button>
              </div>
              {sending === r.id && r.email && (
                <ReplyComposer initialDraft={r.email} onCancel={() => setSending(null)} onSent={() => updateReminder(r.id, { done: true }).then(load)} />
              )}
            </div>
          ))}
        </div>
      )}
      <p className="muted" style={{ marginTop: 20 }}>Reminders pop up while the website is open in any tab. If you missed one, it shows up the next time you open the site.</p>
    </main>
  );
}
