import { useState } from "react";
import MicButton from "../../components/MicButton.jsx";
import { draftReply, sendDraft } from "./api.js";
import "../../components/ui.css";

// Say what you want to reply -> Gemini writes it -> edit -> send (only when you press Send)
export default function ReplyComposer({ messageId, initialDraft = null, getDraft, onSent, onCancel }) {
  const [instruction, setInstruction] = useState("");
  const [draft, setDraft] = useState(initialDraft);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function write() {
    setBusy("write");
    setError("");
    try {
      setDraft(getDraft ? await getDraft(instruction) : await draftReply(messageId, instruction));
    } catch (e) {
      setError(e.message);
    }
    setBusy("");
  }

  async function send() {
    setBusy("send");
    setError("");
    try {
      await sendDraft(draft);
      setSent(true);
      onSent?.();
    } catch (e) {
      setError(e.message);
    }
    setBusy("");
  }

  if (sent) return <div className="card"><b>✅ Sent!</b> <span className="muted">Your email is on its way to {draft.to}.</span></div>;

  return (
    <div className="card stack">
      {!draft && (
        <>
          <b>What do you want to say?</b>
          <div className="row">
            <input className="input grow" value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder='e.g. "Yes, Monday 11 works for me" or "Usse bolo main kal aaunga"' />
            <MicButton value={instruction} onChange={setInstruction} />
          </div>
          <div className="row">
            <button className="btn primary" onClick={write} disabled={busy || (!instruction.trim() && !getDraft)}>{busy === "write" ? "Writing…" : "✨ Write reply"}</button>
            {onCancel && <button className="btn" onClick={onCancel}>Cancel</button>}
          </div>
        </>
      )}
      {draft && (
        <>
          <div className="row"><span className="muted">To</span><input className="input grow" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></div>
          <div className="row"><span className="muted">Subject</span><input className="input grow" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></div>
          <textarea className="input" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          <div className="row">
            <button className="btn primary" onClick={send} disabled={busy || !draft.to}>{busy === "send" ? "Sending…" : "Send"}</button>
            <button className="btn" onClick={() => setDraft(null)} disabled={busy}>Rewrite</button>
            {onCancel && <button className="btn" onClick={onCancel} disabled={busy}>Cancel</button>}
          </div>
        </>
      )}
      {error && <p className="page-error">{error}</p>}
    </div>
  );
}
