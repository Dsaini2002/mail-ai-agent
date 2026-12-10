import { useEffect, useState } from "react";
import { getSettings, saveSetup, removeKey } from "./api.js";
import "./settings.css";

const FIELDS = [
  { key: "geminiApiKey", label: "Gemini API key", hint: "Get one at aistudio.google.com/apikey", placeholder: "AIza...", required: true },
  { key: "elevenLabsApiKey", label: "ElevenLabs API key (Pip's voice)", hint: "Optional. Used first when set. Create one at elevenlabs.io → Developers → API Keys", placeholder: "sk_..." },
  { key: "elevenLabsVoiceId", label: "ElevenLabs voice ID", hint: "Optional. Leave empty for the default voice (Rachel). Copy an ID from your ElevenLabs voices.", placeholder: "21m00Tcm4TlvDq8ikWAM", plain: true },
  { key: "groqApiKey", label: "Groq API key (Pip's voice)", hint: "Optional. Starts with gsk_", placeholder: "gsk_..." },
  { key: "googleClientId", label: "Google Client ID", hint: "Ends with .apps.googleusercontent.com", placeholder: "xxxx.apps.googleusercontent.com", plain: true },
  { key: "googleClientSecret", label: "Google Client Secret", hint: "From Google Cloud Console → Credentials", placeholder: "GOCSPX-..." },
];

export default function Settings() {
  const [current, setCurrent] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => getSettings().then(setCurrent).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError(""); setMsg(""); setSaving(true);
    try {
      // Empty boxes are ignored by the backend, so only changed keys are replaced
      await saveSetup(form);
      setForm({});
      setMsg("Saved. New keys are used right away, no restart needed.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(key) {
    if (!confirm("Remove this saved key?")) return;
    setError(""); setMsg("");
    try {
      await removeKey(key);
      setMsg("Key removed.");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!current && !error) return null;

  return (
    <main className="settings page">
      <header className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Change your API keys. They're stored on your server (Backend/config.json), never in the browser.</p>
        </div>
      </header>

      {!current ? (
        <p className="page-error">{error}</p>
      ) : (
        <form onSubmit={submit}>
          {FIELDS.map((f) => (
            <section className="set-card" key={f.key}>
              <div className="set-top">
                <label htmlFor={f.key}>{f.label}</label>
                {current[f.key] && <span className="set-current">Current: <code>{current[f.key]}</code></span>}
              </div>
              <input
                id={f.key}
                type={f.plain ? "text" : "password"}
                value={form[f.key] || ""}
                onChange={set(f.key)}
                placeholder={current[f.key] ? "Leave empty to keep the current one" : f.placeholder}
                autoComplete="off"
              />
              <div className="set-foot">
                <small>{f.hint}</small>
                {!f.required && !f.plain && current[f.key] && (
                  <button type="button" className="link-danger" onClick={() => remove(f.key)}>Remove</button>
                )}
              </div>
            </section>
          ))}

          {error && <p className="page-error">{error}</p>}
          {msg && <p className="set-ok">{msg}</p>}
          <button className="btn primary" disabled={saving || !Object.values(form).some((v) => v?.trim())}>
            {saving ? "Checking keys…" : "Save changes"}
          </button>
        </form>
      )}
    </main>
  );
}
