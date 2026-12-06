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
  const [form, setForm] = useState({ geminiApiKey: "", googleClientId: "", googleClientSecret: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      onDone(await saveSetup(form));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="setup">
      <header>
        <h1>First-time setup</h1>
        <p>Add your keys once. They're saved on your server, never in the browser.</p>
      </header>

      <form onSubmit={submit}>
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

        {error && <p className="error">{error}</p>}
        <button className="save" disabled={saving}>{saving ? "Checking…" : "Save and continue"}</button>
      </form>
    </main>
  );
}
