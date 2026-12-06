import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { startLiveTranscription } from "../../liveTranscribe.js";
import Robot from "../sound-analyzer/Robot.jsx";
import EmailView from "../inbox/EmailView.jsx";
import SummaryCard from "../summaries/SummaryCard.jsx";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { senderName, shortDate } from "../../components/useRecentEmails.js";
import { downloadUrl } from "../attachments/api.js";
import { sendDraft } from "../reply/api.js";
import { playWithMouth } from "./pipVoice.js";
import { sendCommand } from "./api.js";
import { startHandsFree } from "./handsFree.js";
import "./voiceAssistant.css";

const EXAMPLES = [
  "What's new in my inbox?",
  "Show me my interview emails",
  "Remind me to pay rent on the 10th",
  "Find the PDF my landlord sent",
  "Who hasn't replied to me?",
  "Any scam emails?",
];
const SILENCE_MS = 1300;
const HF_KEY = "pip-handsfree";
const WAKE_KEY = "pip-wakeword";
const WAKE_RE = /(^|[\s,.!?])(hey |hi |ok |okay )?(pip|pipp|peep|पिप)(?=$|[\s,.!?:])[\s,.!?:]*/i;
const readPref = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v === "on"; } catch { return d; } };
const savePref = (k, v) => { try { localStorage.setItem(k, v ? "on" : "off"); } catch {} };

export default function VoiceAssistantPage({ user }) {
  const [phase, setPhase] = useState("ready"); // ready | listening | thinking | speaking
  const [heard, setHeard] = useState("");
  const [interim, setInterim] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [voiceOn, setVoiceOn] = useState(false);

  // results + conversation context (so "open the second one" works)
  const [emails, setEmails] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [summary, setSummary] = useState(null);
  const [files, setFiles] = useState(null);
  const [reminder, setReminder] = useState(null);
  const [sendState, setSendState] = useState("");
  const ctxRef = useRef({ history: [], lastEmails: [], openEmail: null, lastSearch: null });

  const robotRef = useRef(null);
  const stopRef = useRef(null);
  const textRef = useRef("");
  const silenceRef = useRef(null);
  const speechRef = useRef(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  useEffect(() => () => { stopRef.current?.(); speechRef.current?.stop(); clearTimeout(silenceRef.current); }, []);
  useEffect(() => { const id = params.get("open"); if (id) setOpenId(id); }, [params]);

  // ---- hands-free: Pip listens automatically, no buttons ----
  const [handsFree, setHandsFree] = useState(() => readPref(HF_KEY, true));
  const [wakeWord, setWakeWord] = useState(() => readPref(WAKE_KEY, false));
  const [hfState, setHfState] = useState("off"); // off | starting | waiting | hearing | paused | muted
  const [needsTap, setNeedsTap] = useState(false);
  const hfRef = useRef(null);
  const runRef = useRef(null);
  const busyRef = useRef(false);
  const mutedRef = useRef(false);
  const wakeRef = useRef(wakeWord);
  wakeRef.current = wakeWord;

  useEffect(() => {
    if (!user || !handsFree) return;
    let cancelled = false;
    setHfState("starting");
    startHandsFree({
      onState: (st) => !mutedRef.current && setHfState(st),
      onInterim: (t) => { setHeard(""); setInterim(t); },
      onLevel: (v) => {
        const el = robotRef.current;
        if (!el || busyRef.current) return;
        el.style.setProperty("--level", v.toFixed(3));
        for (let i = 0; i < 5; i++) el.style.setProperty(`--b${i}`, (v * (0.5 + Math.random() * 0.7)).toFixed(3));
      },
      onUtterance: (text) => {
        setInterim("");
        let command = text;
        if (wakeRef.current) {
          const m = text.match(WAKE_RE);
          if (!m) { setHeard(""); return; } // not talking to Pip
          command = text.slice(m.index + m[0].length).trim() || text;
        }
        runRef.current?.(command);
      },
      onError: (msg) => setError(msg),
    })
      .then((hf) => {
        if (cancelled) return hf.stop();
        hfRef.current = hf;
        if (!hf.audioRunning) setNeedsTap(true); // browser wants one click first
      })
      .catch((err) => {
        setHfState("off");
        setError(err.name === "NotAllowedError" ? "Microphone permission was blocked. Allow it in the address bar to talk to Pip." : err.message);
      });

    // pause when the tab is hidden (privacy + cost), resume when you come back
    const onVis = () => {
      const hf = hfRef.current;
      if (!hf || mutedRef.current) return;
      if (document.hidden) hf.pause();
      else if (!busyRef.current) hf.resume();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      hfRef.current?.stop();
      hfRef.current = null;
      setHfState("off");
    };
  }, [user, handsFree]);

  useEffect(() => {
    if (!needsTap) return;
    const wake = () => { hfRef.current?.wake().then(() => setNeedsTap(false)); };
    window.addEventListener("pointerdown", wake, { once: true });
    window.addEventListener("keydown", wake, { once: true });
    return () => { window.removeEventListener("pointerdown", wake); window.removeEventListener("keydown", wake); };
  }, [needsTap]);

  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="talk to Pip about your emails" />;

  const setLevel = (v) => {
    const el = robotRef.current;
    if (!el) return;
    el.style.setProperty("--level", v.toFixed(3));
    for (let i = 0; i < 5; i++) el.style.setProperty(`--b${i}`, (v * (0.5 + Math.random() * 0.7)).toFixed(3));
  };

  // ---- 1. listen ----
  async function startListening() {
    setError(""); setInterim(""); setHeard("");
    textRef.current = "";
    speechRef.current?.stop();
    setPhase("listening");
    try {
      stopRef.current = await startLiveTranscription({
        onLevel: (peak) => { const v = Math.min(1, peak * 3); setLevel(v); setVoiceOn(v > 0.15); },
        onInterim: (t) => { setInterim(t); clearTimeout(silenceRef.current); },
        onFinal: (t) => {
          textRef.current = (textRef.current + " " + t).trim();
          setHeard(textRef.current);
          setInterim("");
          clearTimeout(silenceRef.current);
          silenceRef.current = setTimeout(finishListening, SILENCE_MS);
        },
        onError: (msg) => { setError(msg); stopListening(); setPhase("ready"); },
      });
    } catch (err) {
      setError(err.name === "NotAllowedError" ? "Microphone permission was blocked. Allow it in the address bar." : err.message);
      setPhase("ready");
    }
  }
  function stopListening() {
    clearTimeout(silenceRef.current);
    stopRef.current?.();
    stopRef.current = null;
    setVoiceOn(false);
    setLevel(0);
  }
  function finishListening() {
    stopListening();
    const text = textRef.current.trim();
    if (text) runCommand(text); else setPhase("ready");
  }

  // ---- 2. Gemini decides, the right feature runs ----
  runRef.current = (text) => runCommand(text);
  async function runCommand(text) {
    busyRef.current = true;
    hfRef.current?.pause(); // don't listen to ourselves
    setHeard(text);
    setPhase("thinking");
    setError("");
    const ctx = ctxRef.current;
    try {
      const res = await sendCommand(text, { history: ctx.history, lastEmails: ctx.lastEmails, openEmail: ctx.openEmail, lastSearch: ctx.lastSearch, draft });
      ctx.history = [...ctx.history, { role: "user", text }, { role: "pip", text: res.reply }].slice(-12);
      setReply(res.reply);

      if (res.emails) {
        setEmails(res.emails);
        ctx.lastEmails = res.emails.map((e) => ({ id: e.id, threadId: e.threadId, from: senderName(e.from), subject: e.subject }));
        setOpenId(null);
      }
      if (res.lastSearch) ctx.lastSearch = res.lastSearch;
      if (res.openEmailId) {
        setOpenId(res.openEmailId);
        const e = ctx.lastEmails.find((x) => x.id === res.openEmailId);
        ctx.openEmail = e || { id: res.openEmailId };
      }
      setSummary(res.summary || null);
      setFiles(res.files || null);
      setReminder(res.reminder || null);
      if (res.draft) { setDraft(res.draft); setSendState(""); }
      if (res.clearDraft) setDraft(null);
      if (res.sent) setSendState("sent");

      if (res.speak !== false) await say(res.reply);
      if (res.navigate) navigate(res.navigate);
    } catch (err) {
      setError(err.message);
    }
    setPhase("ready");
    busyRef.current = false;
    if (!mutedRef.current && !document.hidden) setTimeout(() => !busyRef.current && hfRef.current?.resume(), 300);
  }

  // ---- 3. Pip answers out loud ----
  async function say(text) {
    setPhase("speaking");
    try {
      speechRef.current = await playWithMouth(text, robotRef.current);
      await speechRef.current.done;
    } catch {}
  }

  async function sendNow() {
    setSendState("sending");
    try {
      await sendDraft(draft);
      setSendState("sent");
      setDraft(null);
      ctxRef.current.history.push({ role: "pip", text: "The email was sent." });
    } catch (e) {
      setError(e.message);
      setSendState("");
    }
  }

  function toggleMute() {
    const hf = hfRef.current;
    if (!hf) return;
    mutedRef.current = !mutedRef.current;
    if (mutedRef.current) { hf.pause(); setHfState("muted"); }
    else { hf.resume(); setHfState("waiting"); }
  }

  function onRobotClick() {
    if (handsFree) {
      if (phase === "speaking") speechRef.current?.stop();
      else if (phase === "ready") toggleMute();
      return;
    }
    if (phase === "listening") finishListening();
    else if (phase === "speaking") { speechRef.current?.stop(); startListening(); }
    else if (phase === "ready") startListening();
  }

  const robotState =
    phase === "thinking" ? "thinking" : phase === "speaking" ? "voice" :
    phase === "listening" ? (voiceOn || interim ? "voice" : "idle") :
    handsFree ? (hfState === "hearing" ? "voice" : hfState === "muted" || hfState === "off" ? "off" : "idle") : "idle";
  const hfLabel = {
    starting: "Starting the mic…",
    waiting: wakeWord ? "Listening… say “Pip” and then your request" : "Listening… just talk, no buttons needed",
    hearing: "I'm listening…",
    paused: "Paused",
    muted: "Pip is muted. Tap Pip to unmute",
    off: "Mic is off",
  }[hfState];
  const label = phase === "ready" && handsFree ? hfLabel
    : { ready: "Tap Pip and talk. Pip remembers the conversation.", listening: "Listening… I'll answer when you stop talking", thinking: "Thinking…", speaking: "Tap Pip to stop talking" }[phase];

  return (
    <main className="va">
      <section className="va-stage">
        <button className={`va-pip ${phase}`} onClick={onRobotClick} aria-label={phase === "listening" ? "Stop and send" : "Talk to Pip"}>
          <span className="va-halo" />
          <Robot ref={robotRef} state={robotState} />
        </button>

        <div className="va-talk">
          {(heard || interim) && <p className="va-bubble from-you"><span>{heard}</span>{interim && <span className="interim"> {interim}</span>}</p>}
          {reply && <p className="va-bubble from-pip">{reply}</p>}
          {label && <p className="va-label">{label}</p>}
          {error && <p className="va-error">{error}</p>}
        </div>

        {phase === "ready" && !heard && (
          <div className="va-examples">{EXAMPLES.map((e) => <button key={e} onClick={() => runCommand(e)}>"{e}"</button>)}</div>
        )}

        <form className="va-type" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && phase !== "thinking") { runCommand(typed.trim()); setTyped(""); } }}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="…or type to Pip" />
          <button disabled={!typed.trim() || phase === "thinking"}>Send</button>
        </form>

        <div className="va-modes">
          <button className={handsFree ? "on" : ""} onClick={() => { const v = !handsFree; setHandsFree(v); savePref(HF_KEY, v); mutedRef.current = false; }}>
            🎙️ Hands-free {handsFree ? "on" : "off"}
          </button>
          {handsFree && (
            <button className={wakeWord ? "on" : ""} onClick={() => { const v = !wakeWord; setWakeWord(v); savePref(WAKE_KEY, v); }} title="Pip only answers when you start with “Pip”">
              🗣️ Wake word “Pip” {wakeWord ? "on" : "off"}
            </button>
          )}
          {handsFree && hfState !== "off" && hfState !== "starting" && (
            <span className={`va-live ${hfState === "hearing" ? "hot" : ""} ${hfState === "muted" ? "muted" : ""}`}><i />{hfState === "muted" ? "Muted" : "Live"}</span>
          )}
        </div>
        {needsTap && <p className="va-tap">👆 Click anywhere once so your browser lets Pip use the mic and speak</p>}
      </section>

      <section className="va-results">
        {draft && (
          <div className="va-card va-draft">
            <div className="va-card-head">✉️ Reply draft <span>to {draft.to}</span></div>
            <input className="va-input" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
            <textarea className="va-input" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={7} />
            <div className="va-actions">
              <button className="va-primary" onClick={sendNow} disabled={sendState === "sending"}>{sendState === "sending" ? "Sending…" : "Send"}</button>
              <button onClick={() => setDraft(null)}>Cancel</button>
              <span className="va-hint">or say “send it” / “make it more formal”</span>
            </div>
          </div>
        )}
        {sendState === "sent" && !draft && <div className="va-card">✅ Email sent.</div>}

        {summary && <div className="va-light"><SummaryCard summary={summary} /></div>}

        {reminder && (
          <div className="va-card">
            <div className="va-card-head">⏰ Reminder saved</div>
            <b>{reminder.title}</b>
            <div className="va-hint">{new Date(reminder.dueAt).toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}{reminder.email ? " · ✉️ email ready to send" : ""}</div>
          </div>
        )}

        {files && (
          <div className="va-files">
            {files.map((f) => (
              <a key={f.messageId + f.attachmentId} href={downloadUrl(f)} download={f.filename} className="va-file">
                <b>📎 {f.filename}</b><span>{senderName(f.from)} · {shortDate(f.date)}</span>
              </a>
            ))}
          </div>
        )}

        {openId ? (
          <div className="va-reader"><EmailView id={openId} onClose={() => { setOpenId(null); ctxRef.current.openEmail = null; }} /></div>
        ) : emails && (
          <>
            <h2>{emails.length ? `${emails.length} email${emails.length > 1 ? "s" : ""}` : "No emails found"}</h2>
            <ul>
              {emails.map((m, i) => (
                <li key={m.id} style={{ animationDelay: `${i * 40}ms` }}>
                  <button className={`va-mail ${m.unread ? "unread" : ""}`} onClick={() => { setOpenId(m.id); ctxRef.current.openEmail = ctxRef.current.lastEmails[i]; }}>
                    <span className="vm-from"><span className="vm-num">{i + 1}</span>{senderName(m.from)}</span>
                    <span className="vm-date">{shortDate(m.date)}</span>
                    <span className="vm-subject">{m.subject || "(no subject)"}</span>
                    <span className="vm-snippet">{m.verdict ? `⚠️ ${m.verdict.reason}` : m.short || m.snippet}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}
