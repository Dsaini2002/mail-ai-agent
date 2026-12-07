import { useEffect, useRef, useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import MicButton from "../../components/MicButton.jsx";
import { draftEmail, sendEmail, findContacts } from "./api.js";
import "../../components/page.css";
import "./compose.css";

const TONES = [
  { id: "professional", label: "Professional" },
  { id: "friendly", label: "Friendly" },
  { id: "short", label: "Short" },
];
const IDEAS = [
  "Ask my manager for 3 days vacation from next Monday",
  "Tell HR I'll join the interview 15 minutes late",
  "Thank the team for their help on the project",
];

// Say what you want -> Gemini writes the email (subject + message) -> edit -> Send
export default function ComposePage({ user }) {
  const [instruction, setInstruction] = useState("");
  const [to, setTo] = useState("");
  const [tone, setTone] = useState("professional");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(""); // write | rewrite | send
  const [error, setError] = useState("");
  const [sent, setSent] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [showContacts, setShowContacts] = useState(false);
  const [change, setChange] = useState("");
  const timer = useRef(null);

  // "To" suggestions from people you've emailed with
  useEffect(() => {
    if (!user) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => findContacts(to.includes("@") && to.includes(".") ? "" : to).then((d) => setContacts(d.contacts)).catch(() => {}), 300);
    return () => clearTimeout(timer.current);
  }, [to, user]);

  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="write emails with Gemini" />;

  async function write(e) {
    e?.preventDefault();
    if (!instruction.trim()) return;
    setBusy("write"); setError(""); setSent(null);
    try {
      const d = await draftEmail({ instruction, to, tone });
      setDraft(d);
      if (!to && d.to) setTo(d.to);
    } catch (err) { setError(err.message); }
    setBusy("");
  }

  async function rewrite(request) {
    setBusy("rewrite"); setError("");
    try {
      const d = await draftEmail({ instruction: request, to, tone, previous: draft });
      setDraft({ ...draft, subject: d.subject, body: d.body });
      setChange("");
    } catch (err) { setError(err.message); }
    setBusy("");
  }

  async function send() {
    setBusy("send"); setError("");
    try {
      await sendEmail({ to, subject: draft.subject, body: draft.body });
      setSent({ to, subject: draft.subject });
      setDraft(null); setInstruction(""); setTo("");
    } catch (err) { setError(err.message); }
    setBusy("");
  }

  return (
    <main className="page compose">
      <div className="page-head">
        <div>
          <h1>Compose</h1>
          <p>Say what the email is about. Gemini writes the subject and the message, and you send it.</p>
        </div>
      </div>

      {sent && (
        <div className="cp-sent">
          <span>✅</span>
          <div><b>Sent to {sent.to}</b><p>“{sent.subject}”</p></div>
          <button className="btn" onClick={() => setSent(null)}>Write another</button>
        </div>
      )}

      <form className="cp-ask" onSubmit={write}>
        <span className="cp-step">01 · What's it about?</span>
        <div className="cp-ask-row">
          <textarea
            className="cp-ask-input"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) write(e); }}
            placeholder="e.g. Write a mail to my manager asking for 3 days vacation from next Monday"
            rows={2}
          />
          <MicButton value={instruction} onChange={setInstruction} />
        </div>
        {!draft && !instruction && (
          <div className="cp-ideas">{IDEAS.map((i) => <button type="button" key={i} onClick={() => setInstruction(i)}>{i}</button>)}</div>
        )}

        <div className="cp-row">
          <div className="cp-to">
            <label>To</label>
            <input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              onFocus={() => setShowContacts(true)}
              onBlur={() => setTimeout(() => setShowContacts(false), 150)}
              placeholder="name@example.com"
              autoComplete="off"
            />
            {showContacts && contacts.length > 0 && (
              <ul className="cp-contacts">
                {contacts.map((c) => (
                  <li key={c.email}><button type="button" onMouseDown={() => setTo(c.email)}><b>{c.name || c.email}</b>{c.name && <span>{c.email}</span>}</button></li>
                ))}
              </ul>
            )}
          </div>
          <div className="cp-tones" role="radiogroup" aria-label="Tone">
            {TONES.map((t) => (
              <button type="button" key={t.id} className={tone === t.id ? "on" : ""} onClick={() => setTone(t.id)} role="radio" aria-checked={tone === t.id}>{t.label}</button>
            ))}
          </div>
        </div>

        <button className="cp-write" disabled={!instruction.trim() || !!busy}>{busy === "write" ? "Writing…" : draft ? "✨ Write again" : "✨ Write with Gemini"}</button>
      </form>

      {error && <p className="page-error">{error}</p>}

      {busy === "write" && !draft && <div className="cp-draft cp-loading"><div /><div /><div /></div>}

      {draft && (
        <section className={`cp-draft ${busy === "rewrite" ? "busy" : ""}`}>
          <span className="cp-step">02 · Your email</span>
          <div className="cp-field"><label>To</label><input value={to} onChange={(e) => setTo(e.target.value)} placeholder={draft.toName ? `${draft.toName}'s email address` : "name@example.com"} /></div>
          <div className="cp-field"><label>Subject</label><input className="cp-subject" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></div>
          <textarea className="cp-body" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={Math.min(18, Math.max(8, draft.body.split("\n").length + 2))} />

          <div className="cp-tweaks">
            {["Make it shorter", "More formal", "Friendlier"].map((c) => (
              <button key={c} onClick={() => rewrite(c)} disabled={!!busy}>{c}</button>
            ))}
            <form onSubmit={(e) => { e.preventDefault(); if (change.trim()) rewrite(change); }}>
              <input value={change} onChange={(e) => setChange(e.target.value)} placeholder="Other change… (e.g. mention I'll check email)" />
            </form>
          </div>

          <div className="cp-actions">
            <button className="cp-send" onClick={send} disabled={!!busy || !/@/.test(to)}>{busy === "send" ? "Sending…" : "Send email →"}</button>
            <button className="btn" onClick={() => navigator.clipboard?.writeText(`${draft.subject}\n\n${draft.body}`)}>Copy</button>
            <button className="btn" onClick={() => setDraft(null)} disabled={!!busy}>Discard</button>
            {!/@/.test(to) && <span className="muted">Add who it's to, then send.</span>}
          </div>
        </section>
      )}
    </main>
  );
}
