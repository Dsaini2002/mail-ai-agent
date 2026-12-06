import { useEffect, useRef, useState } from "react";
import { getMemories, addMemory, deleteMemory } from "../api.js";
import { startLiveTranscription } from "../liveTranscribe.js";
import SignInPrompt from "../components/SignInPrompt.jsx";
import "../components/page.css";
import "./memory.css";

const TYPE_LABEL = { hide_category: "Hide category", hide_sender: "Hide sender", preference: "Preference" };

export default function MemoryPage({ user }) {
  const [data, setData] = useState(null);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const stopRef = useRef(null);

  useEffect(() => {
    if (user) getMemories().then(setData).catch((e) => setError(e.message));
  }, [user]);
  useEffect(() => () => stopRef.current?.(), []);

  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="save memories" />;

  async function save(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    setError("");
    try {
      const memory = await addMemory(text);
      setData((d) => ({ ...d, memories: [...d.memories, memory] }));
      setText("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    await deleteMemory(id);
    setData((d) => ({ ...d, memories: d.memories.filter((m) => m.id !== id) }));
  }

  async function toggleMic() {
    if (listening) {
      stopRef.current?.();
      setListening(false);
      return;
    }
    setError("");
    try {
      let base = text ? text.trim() + " " : "";
      stopRef.current = await startLiveTranscription({
        onReady: () => setListening(true),
        onInterim: (t) => setText(base + t),
        onFinal: (t) => { base += t.trim() + " "; setText(base); },
        onError: (msg) => { setError(msg); stopRef.current?.(); setListening(false); },
      });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Memory</h1>
          <p>Tell your agent what to remember. Every feature follows these rules.</p>
        </div>
      </div>

      <form className="mem-form" onSubmit={save}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Remember, don't show me promotion emails"
          maxLength={500}
        />
        <button type="button" className={`mem-mic ${listening ? "on" : ""}`} onClick={toggleMic} aria-label="Speak">
          {listening ? "■" : "🎤"}
        </button>
        <button className="btn primary" disabled={saving || !text.trim()}>{saving ? "Saving…" : "Remember"}</button>
      </form>

      {error && <p className="page-error">{error}</p>}

      {data && data.memories.length === 0 && <p className="page-muted">Nothing saved yet.</p>}

      <ul className="mem-list">
        {data?.memories.slice().reverse().map((m) => (
          <li key={m.id}>
            <div>
              <span className={`mem-type t-${m.type}`}>{TYPE_LABEL[m.type]}</span>
              <p className="mem-summary">{m.summary}</p>
              <p className="mem-said">You said: "{m.text}" · {new Date(m.createdAt).toLocaleDateString()}</p>
            </div>
            <button className="btn" onClick={() => remove(m.id)}>Forget</button>
          </li>
        ))}
      </ul>

      {data && data.memories.length > 0 && (
        <details className="mem-json">
          <summary>View saved JSON</summary>
          <pre>{JSON.stringify(data, null, 2)}</pre>
        </details>
      )}
    </main>
  );
}
