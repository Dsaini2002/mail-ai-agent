import { useState } from "react";
import { saveSetup } from "./api.js";
import "./setup.css";

function CopyBox({ value }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="copy-box">
      <code>{value}</code>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export default function Setup({ status, onDone }) {
  const [form, setForm] = useState({ geminiApiKey: "", googleClientId: "", googleClientSecret: "", groqApiKey: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      // Groq is optional: an empty Groq box on the last step means "skip"
      const onlyVoiceLeft = status.done && !status.groq;
      onDone(await saveSetup({ ...form, ...(onlyVoiceLeft && !form.groqApiKey.trim() ? { groqSkipped: true } : {}) }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="setup">
      <header>
        <h1>{status.done ? "One more step: Pip's voice" : "First-time setup"}</h1>
        <p>Add your keys once. They're saved on your server, never in the browser.</p>
      </header>

      <form onSubmit={submit}>
        {!status.done && <>
        <section className={`step ${status.gemini ? "is-done" : ""}`}>
          <h2><span className="num">1</span> Gemini API key</h2>
          {status.gemini ? (
            <p className="done-note">✓ Saved</p>
          ) : (
            <>
              <ol>
                <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a> and sign in.</li>
                <li>Click <b>Create API key</b> and copy it.</li>
              </ol>
              <label>
                Gemini API key
                <input type="password" value={form.geminiApiKey} onChange={set("geminiApiKey")} placeholder="AIza..." autoComplete="off" required />
              </label>
            </>
          )}
        </section>

        <section className={`step ${status.google ? "is-done" : ""}`}>
          <h2><span className="num">2</span> Google sign-in (Gmail API)</h2>
          {status.google ? (
            <p className="done-note">✓ Saved</p>
          ) : (
            <>
              <ol>
                <li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noreferrer">Google Cloud Console</a> and create a project.</li>
                <li>Enable the <a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noreferrer">Gmail API</a>.</li>
                <li>Set up the <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noreferrer">OAuth consent screen</a>: choose <b>External</b> and add your Gmail as a <b>Test user</b>.</li>
                <li>Go to <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Credentials</a> → <b>Create credentials</b> → <b>OAuth client ID</b> → <b>Web application</b>.</li>
                <li>Under <b>Authorized redirect URIs</b>, paste this:
                  <CopyBox value={status.redirectUri} />
                </li>
                <li>Click Create, then copy the Client ID and Client Secret below.</li>
              </ol>
              <label>
                Client ID
                <input value={form.googleClientId} onChange={set("googleClientId")} placeholder="xxxx.apps.googleusercontent.com" autoComplete="off" required />
              </label>
              <label>
                Client Secret
                <input type="password" value={form.googleClientSecret} onChange={set("googleClientSecret")} placeholder="GOCSPX-..." autoComplete="off" required />
              </label>
            </>
          )}
        </section>


        </>}

        {!status.groq && (
          <section className="step">
            <h2><span className="num">{status.done ? 1 : 3}</span> Pip's voice (Groq) <em className="optional">optional</em></h2>
            <p className="step-note">Pip thinks with Gemini and speaks with Groq: a fast, natural English voice. Without it, Pip uses Gemini's voice (small free daily limit).</p>
            <ol>
              <li>Sign up free at <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">console.groq.com</a> and click <b>Create API Key</b> (it starts with <code>gsk_</code>).</li>
              <li>Open the <a href="https://console.groq.com/playground?model=canopylabs/orpheus-v1-english" target="_blank" rel="noreferrer">Groq Playground</a>, choose <b>Orpheus English</b>, and accept its terms once.</li>
            </ol>
            <label>
              Groq API key
              <input type="password" value={form.groqApiKey} onChange={set("groqApiKey")} placeholder="gsk_..." autoComplete="off" />
            </label>
          </section>
        )}

        {error && <p className="error">{error}</p>}
        <button className="save" disabled={saving}>{saving ? "Checking…" : status.done && !form.groqApiKey.trim() ? "Skip, use Gemini's voice" : "Save and continue"}</button>
      </form>
    </main>
  );
}
