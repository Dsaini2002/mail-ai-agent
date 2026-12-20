import { useState } from "react";
import { sendDraft } from "../reply/api.js";
import { senderName, shortDate } from "../../components/useRecentEmails.js";
import "./taskCards.css";

const BADGE = { urgent: "Urgent", soon: "Reply soon", normal: "Normal", low: "Low" };
const when = (iso) => new Date(iso).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// One card per conversation: who, how urgent, what it is about, the drafted reply, and the reminder.
// Nothing is sent by itself. The Send button is the only way a draft leaves from here.
function TaskCard({ card, onOpen, onError }) {
  const [draft, setDraft] = useState(card.draft || null);
  const [state, setState] = useState(""); // "" | sending | sent

  async function send() {
    setState("sending");
    try {
      await sendDraft(draft);
      setState("sent");
    } catch (e) {
      onError?.(e.message);
      setState("");
    }
  }

  return (
    <article className={`tc-card ${card.urgency || ""}`}>
      <header className="tc-head">
        <div>
          <b>{senderName(card.from) || "New email"}</b>
          <span className="tc-sub">{card.subject}{card.date ? ` · ${shortDate(card.date)}` : ""}</span>
        </div>
        {card.urgency && <span className={`tc-badge ${card.urgency}`}>{BADGE[card.urgency] || card.urgency}</span>}
      </header>

      {card.error && <p className="tc-note warn">{card.error}</p>}
      {card.summary && <p className="tc-summary">{card.summary}</p>}
      {card.reason && <p className="tc-why">Why: {card.reason}</p>}
      {card.userReplied && <p className="tc-note">You already replied last, so nothing is waiting on you.</p>}
      {card.needsUserInput && <p className="tc-note warn">Add before sending: {card.needsUserInput}</p>}

      {draft && state !== "sent" && (
        <div className="tc-draft">
          <label className="tc-field"><span>To</span><input className="va-input" type="email" value={draft.to || ""} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
          <label className="tc-field"><span>Subject</span><input className="va-input" value={draft.subject || ""} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></label>
          <textarea className="va-input" rows={6} value={draft.body || ""} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          <div className="va-actions">
            <button className="va-primary" onClick={send} disabled={state === "sending" || !/@/.test(draft.to || "")}>{state === "sending" ? "Sending…" : "Send"}</button>
            <button onClick={() => setDraft(null)}>Discard</button>
            <span className="va-hint">nothing is sent until you tap Send</span>
          </div>
        </div>
      )}
      {state === "sent" && <p className="tc-note ok">✅ Reply sent.</p>}

      <footer className="tc-foot">
        {card.reminder && <span className="tc-chip">⏰ Reminder {when(card.reminder.dueAt)}</span>}
        {card.deadline && <span className="tc-chip warn">Deadline {when(card.deadline)}</span>}
        {card.id && onOpen && <button className="tc-link" onClick={() => onOpen(card)}>Open email</button>}
      </footer>
    </article>
  );
}

export default function TaskCards({ cards, title = "Needs your attention", onOpen, onError }) {
  return (
    <section className="tc" aria-label={title}>
      <div className="va-card-head">{title} <span>{cards.length}</span></div>
      {cards.map((c, i) => <TaskCard key={c.id || i} card={c} onOpen={onOpen} onError={onError} />)}
    </section>
  );
}