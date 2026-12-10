import { useEffect, useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { playWithMouth } from "../voice-assistant/pipVoice.js";
import VoiceSettings from "./VoiceSettings.jsx";
import { getKeys, changeKey, removeKey } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";
import "./settings.css";

// The keys the app uses. "required" keys can be replaced but not removed.
const ROWS = [
  { name: "gemini", title: "Gemini API key", note: "Pip's brain and his ears (understanding, writing, listening).", placeholder: "AIza...", required: true,
    link: ["https://aistudio.google.com/apikey", "Get a key in Google AI Studio"] },
  { name: "googleId", title: "Google client ID", note: "For \"Sign in with Google\". After changing it, sign in again.", placeholder: "xxxx.apps.googleusercontent.com", plain: true, required: true,
    link: ["https://console.cloud.google.com/apis/credentials", "Open Google Cloud credentials"] },
  { name: "googleSecret", title: "Google client secret", note: "Goes together with the client ID.", placeholder: "GOCSPX-...", required: true },
];

const SOURCE = { saved: "Saved here", env: "From the .env file", none: "Not set" };

function KeyRow({ row, info, canEdit, onData }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }

  async function run(fn, okText) {
    setBusy(true); setMsg(null);
    try { onData(await fn()); setValue(""); setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  }

  async function testVoice() {
    setMsg(null); setBusy(true);
    try {
      const { done } = await playWithMouth("Hi, I'm Pip. This is my voice.", null);
      setMsg({ ok: true, text: "Playing Pip's voice…" });
      await done;
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  }

  return (
    <section className="card key-row">
      <div className="key-head">
        <div>
          <b>{row.title}</b>
          <div className="muted">{row.note}</div>
        </div>
        <span className={`key-state ${info?.set ? "on" : ""}`}>
          {info?.set ? <>✓ {info.hint || "Set"}</> : "Not set"}
          {info?.set && <em>{SOURCE[info.source]}</em>}
        </span>
      </div>

      {canEdit ? (
        <form className="key-form" onSubmit={(e) => { e.preventDefault(); if (value.trim()) run(() => changeKey(row.name, value), "Saved. It is used right away."); }}>
          <input
            type={row.plain ? "text" : "password"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={info?.set ? `Paste a new one to replace it` : row.placeholder}
            autoComplete="off"
            spellCheck="false"
          />
          <button className="btn primary" disabled={busy || !value.trim()}>{busy ? "Checking…" : info?.set ? "Change" : "Save"}</button>
          {row.test && info?.set && <button type="button" className="btn" onClick={testVoice} disabled={busy}>Test voice</button>}
          {!row.required && info?.source === "saved" && (
            <button type="button" className="btn danger" disabled={busy} onClick={() => run(() => removeKey(row.name), "Removed.")}>Remove</button>
          )}
        </form>
      ) : null}

      {msg && <p className={`key-msg ${msg.ok ? "ok" : "bad"}`}>{msg.text}</p>}
      {row.link && <a className="key-link" href={row.link[0]} target="_blank" rel="noreferrer">{row.link[1]} ↗</a>}
      {info?.source === "env" && canEdit && <p className="muted">This one comes from your <code>.env</code> file. Saving here overrides it.</p>}
    </section>
  );
}

export default function SettingsPage({ user }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { if (user) getKeys().then(setData).catch((e) => setError(e.message)); }, [user]);
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="change your API keys" />;

  return (
    <main className="page settings">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Change the API keys Pip uses. Keys are checked before they are saved, kept on your server, and never sent back to the browser in full.</p>
        </div>
      </div>
      {error && <p className="key-msg bad">{error}</p>}
      {data && !data.canEdit && (
        <p className="card key-lock">🔒 Keys can only be changed on the computer that runs the server. You can see which keys are set, but not change them from here.</p>
      )}
      {data && ROWS.map((row) => (
        <KeyRow key={row.name} row={row} info={data.keys[row.name]} canEdit={data.canEdit} onData={setData} />
      ))}
      {data && <VoiceSettings />}
    </main>
  );
}
