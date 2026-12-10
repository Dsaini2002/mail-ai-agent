import { useEffect, useState } from "react";
import { getVoices, selectVoice, saveVoiceKey, removeVoiceKey, chooseVoice, testVoice } from "./voiceApi.js";

// "Pip's voice": pick which text-to-voice provider speaks. Each provider has its own key and voice.
// The list comes from the server, so a new provider file in Backend/src/voices shows up here by itself.
function Provider({ p, canEdit, onData }) {
  const [value, setValue] = useState("");
  const [voice, setVoice] = useState(p.voice || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => setVoice(p.voice || ""), [p.voice]);

  async function run(fn, okText) {
    setBusy(true); setMsg(null);
    try { onData(await fn()); setValue(""); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  }
  async function test() {
    setBusy(true); setMsg(null);
    try { await testVoice(p.id); setMsg({ ok: true, text: `Playing ${p.name}…` }); }
    catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  }

  return (
    <section className={`card voice-card ${p.selected ? "on" : ""}`}>
      <div className="key-head">
        <label className="voice-pick">
          <input type="radio" name="pip-voice" checked={p.selected} disabled={!canEdit || busy || !p.ready}
            onChange={() => run(() => selectVoice(p.id), `${p.name} will speak now.`)} />
          <span>
            <b>{p.name}</b> {p.selected && <em className="voice-tag">In use</em>}
            <span className="muted">{p.description}</span>
          </span>
        </label>
        {p.needsKey && (
          <span className={`key-state ${p.keySet ? "on" : ""}`}>
            {p.keySet ? <>✓ {p.keyHint}</> : "No key yet"}
          </span>
        )}
      </div>

      {canEdit && p.needsKey && (
        <form className="key-form" onSubmit={(e) => { e.preventDefault(); if (value.trim()) run(() => saveVoiceKey(p.id, value), "Key saved."); }}>
          <input type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" spellCheck="false"
            placeholder={p.keySet ? "Paste a new key to replace it" : `${p.name} key ${p.keyPlaceholder}`} />
          <button className="btn primary" disabled={busy || !value.trim()}>{busy ? "Checking…" : p.keySet ? "Change" : "Save"}</button>
          {p.keySet && <button type="button" className="btn danger" disabled={busy} onClick={() => run(() => removeVoiceKey(p.id), "Key removed.")}>Remove</button>}
        </form>
      )}

      {p.ready && (
        <div className="key-form">
          {p.voices ? (
            <select value={voice} disabled={!canEdit || busy} onChange={(e) => { setVoice(e.target.value); run(() => chooseVoice(p.id, e.target.value), "Voice changed."); }}>
              {p.voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          ) : (
            <input type="text" value={voice} disabled={!canEdit || busy} placeholder={p.voiceHint || "Voice ID"}
              onChange={(e) => setVoice(e.target.value)}
              onBlur={() => voice !== p.voice && run(() => chooseVoice(p.id, voice), "Voice saved.")} />
          )}
          <button type="button" className="btn" onClick={test} disabled={busy}>Test voice</button>
        </div>
      )}

      {msg && <p className={`key-msg ${msg.ok ? "ok" : "bad"}`}>{msg.text}</p>}
      {p.keyLink && <a className="key-link" href={p.keyLink[0]} target="_blank" rel="noreferrer">{p.keyLink[1]} ↗</a>}
    </section>
  );
}

export default function VoiceSettings() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { getVoices().then(setData).catch((e) => setError(e.message)); }, []);
  return (
    <>
      <div className="page-head voice-head">
        <div>
          <h2>Pip's voice</h2>
          <p>Choose who reads Pip's replies out loud. Each voice keeps its own key. If the chosen voice fails, Pip falls back to Gemini so he is never silent.</p>
        </div>
      </div>
      {error && <p className="key-msg bad">{error}</p>}
      {data && data.providers.map((p) => <Provider key={p.id} p={p} canEdit={data.canEdit} onData={setData} />)}
    </>
  );
}
