import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { startLiveTranscription } from "../../liveTranscribe.js";
import VoiceOrb from "../voice-orb/VoiceOrb.jsx";
import MailDeck from "../mail-deck/MailDeck.jsx";
import EmailReader from "../email-reader/EmailReader.jsx";
import SummaryCard from "../summaries/SummaryCard.jsx";
import TaskCards from "../triage/TaskCards.jsx";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { senderName, shortDate } from "../../components/useRecentEmails.js";
import { downloadUrl } from "../attachments/api.js";
import { sendDraft } from "../reply/api.js";
import { playWithMouth, speechPieces } from "./pipVoice.js";
import { sendCommand } from "./api.js";
import { getStartBriefing, clearStartBriefing } from "./startBriefing.js";
import { startHandsFree } from "./handsFree.js";
import "./voiceAssistant.css";

const SILENCE_MS = 1300;

// After Pip asks "Ready to send… say yes", only a clear yes sends. Checked in code, not by the AI.
const YES = /^(yes|yeah|yep|yup|haan|han|haa|ha|ji|ji haan|confirm|confirmed|send|send it|yes send|yes,? send( it)?|ok(ay)?,? send( it)?|हाँ|हां|जी|भेज दो|bhej do)\b/i;
const NO_WORDS = /\b(no|not|don'?t|do not|wait|stop|cancel|mat|nahi|nahin|na)\b|मत|नहीं/i;

// Speak at most ~2 sentences (Gemini makes the whole audio before playing, so long text = long wait).
// The full reply is always shown on screen.
function forSpeech(text, max = 240) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "), cut.lastIndexOf("। "));
  return end > 60 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…";
}
const WAKE_RE = /(^|[\s,.!?])(hey |hi |ok |okay )?(pip|pipp|peep|पिप)(?=$|[\s,.!?:])[\s,.!?:]*/i;

export default function VoiceAssistantPage({ user }) {
  const [phase, setPhase] = useState("ready"); // ready | listening | thinking | speaking
  const [heard, setHeard] = useState("");
  const [interim, setInterim] = useState("");
  const [reply, setReply] = useState("Hello! I'm Pip, your AI mail agent.");
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [voiceOn, setVoiceOn] = useState(false);

  // results + conversation context (so "open the second one" works)
  const [emails, setEmails] = useState(null);
  const [listLabel, setListLabel] = useState("Results");
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [summary, setSummary] = useState(null);
  const [files, setFiles] = useState(null);
  const [reminder, setReminder] = useState(null);
  const [cards, setCards] = useState(null);             // one card per conversation (recruiter triage, several drafts)
  const [steps, setSteps] = useState(null);             // what Pip did, for a multi-task command
  const [newReminders, setNewReminders] = useState(null); // reminders set by a multi-task command
  const [sendState, setSendState] = useState("");
  const [confirmSend, setConfirmSend] = useState(false); // Pip asked "send it?" and is waiting for a clear yes
  const [voiceError, setVoiceError] = useState("");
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

  // When the app opens, Pip tells you about important emails — only once.
  // Coming back to this page later (e.g. from Memory) just shows the list quietly.
  const greetedRef = useRef(false);
  useEffect(() => {
    if (!user || greetedRef.current || params.get("open")) return;
    greetedRef.current = true;
    const key = `pip-welcomed:${user.email || ""}`;
    let done = false;
    try { done = sessionStorage.getItem(key) === "1"; sessionStorage.setItem(key, "1"); } catch {}
    if (done) welcomeBack(); else welcome();
  }, [user]);

  // The "say yes to send" question expires after 30 seconds
  useEffect(() => {
    if (!confirmSend) return;
    const t = setTimeout(() => setConfirmSend(false), 30000);
    return () => clearTimeout(t);
  }, [confirmSend]);

  // Opening an email starts a fresh chat about that email (the email list is still remembered)
  useEffect(() => {
    if (!openId) return;
    const e = ctxRef.current.lastEmails.find((x) => x.id === openId);
    setHeard("");
    setInterim("");
    setError("");
    setVoiceError("");
    setSummary(null);
    setDraft(null);
    setSendState("");
    setFiles(null);
    setReminder(null);
    setReply(e?.subject
      ? `Let's talk about “${e.subject}”. I can summarize it, write a reply, or read it to you.`
      : "Ask me anything about this email. I can summarize it, write a reply, or read it to you.");
    ctxRef.current.history = [];
    ctxRef.current.openEmail = e || { id: openId };
  }, [openId]);

  // ---- hands-free: Pip listens automatically, no buttons ----
  const handsFree = true; // Pip always listens hands-free
  const wakeWord = false;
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
        if (busyRef.current) hf.pause(); // Pip is talking (e.g. the welcome): don't listen to ourselves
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
    // Waiting for a "yes" to send? Handle it here, in the browser, without asking the AI.
    if (confirmSend) {
      setConfirmSend(false);
      setHeard(text);
      const t = text.trim().replace(/[.!?]+$/, "");
      if (draft && YES.test(t) && !NO_WORDS.test(t)) {
        busyRef.current = true;
        hfRef.current?.pause();
        await sendNow();
        setReply("Done, your email has been sent.");
        await say("Done, your email has been sent.");
        setPhase("ready");
        busyRef.current = false;
        if (!mutedRef.current && !document.hidden) setTimeout(() => !busyRef.current && hfRef.current?.resume(), 300);
        return;
      }
      setReply("Okay, I haven't sent it. You can edit it, or tap Send when you're ready.");
      if (NO_WORDS.test(t)) return;
    }
    busyRef.current = true;
    hfRef.current?.pause(); // don't listen to ourselves
    setHeard(text);
    setPhase("thinking");
    setError("");
    const ctx = ctxRef.current;
    try {
      const context = () => ({ history: ctx.history, lastEmails: ctx.lastEmails, openEmail: ctx.openEmail, lastSearch: ctx.lastSearch, draft });
      let res;
      try {
        res = await sendCommand(text, context());
      } catch (err) {
        if (err.code !== "ai_busy") throw err;
        // Gemini was busy: tell the user and quietly try once more
        setReply("Gemini is busy for a moment, trying again…");
        await new Promise((r) => setTimeout(r, 2500));
        res = await sendCommand(text, context());
      }
      // Show the text (and cards) at the very moment Pip starts to talk, so voice and text arrive together.
      // If Pip has nothing to say out loud, or his voice fails, it shows straight away.
      let shown = false;
      const reveal = () => {
        if (shown) return;
        shown = true;
        // Starting a new email = a fresh chat: old lists, summaries and drafts go away
        const newCompose = res.draft?.compose && !draft?.compose;
        if (newCompose) {
          setEmails(null);
          setOpenId(null);
          ctx.history = [];
          ctx.lastEmails = [];
          ctx.openEmail = null;
          setVoiceError("");
        }
        ctx.history = [...ctx.history, { role: "user", text }, { role: "pip", text: res.reply }].slice(-12);
        setReply(res.reply);

        if (res.emails) {
          setEmails(res.emails);
          setListLabel("Results");
          ctx.lastEmails = res.emails.map((e) => ({ id: e.id, threadId: e.threadId, from: senderName(e.from), subject: e.subject }));
          setOpenId(null);
        }
        if (res.lastSearch) ctx.lastSearch = res.lastSearch;
        // Saved to memory ("don't show promotions"): hide those cards now
        if (res.memorySaved) clearStartBriefing();
        if (res.hideCategory && !res.emails) {
          setEmails((list) => list && list.filter((m) => m.category !== res.hideCategory));
          ctx.lastEmails = ctx.lastEmails.filter((m) => m.category !== res.hideCategory);
        }
        if (res.openEmailId) {
          setOpenId(res.openEmailId);
          const e = ctx.lastEmails.find((x) => x.id === res.openEmailId);
          ctx.openEmail = e || { id: res.openEmailId };
        }
        setSummary(res.summary || null);
        setFiles(res.files || null);
        setReminder(res.reminder || null);
        setCards(res.cards?.length ? res.cards : null);
        setSteps(res.steps?.length ? res.steps : null);
        setNewReminders(res.newReminders?.length ? res.newReminders : null);
        if (res.draft) { setDraft(res.draft); setSendState(""); }
        if (res.clearDraft) setDraft(null);
        setConfirmSend(Boolean(res.confirmSend && (res.draft || draft)));
      };

      if (res.speak !== false) await say(res.pieces || res.reply, { onStart: reveal });
      reveal();
      if (res.navigate) navigate(res.navigate);
    } catch (err) {
      if (err.code === "ai_busy" || err.code === "ai_quota") setReply(err.message); // Pip says it, not a red error
      else setError(err.message);
    }
    setPhase("ready");
    busyRef.current = false;
    if (!mutedRef.current && !document.hidden) setTimeout(() => !busyRef.current && hfRef.current?.resume(), 300);
  }

  // ---- 3. Pip answers out loud ----
  // `input` is text, or the ready-made pieces from the backend. onStart runs when the first sound begins
  // (or after 4 seconds, or if the voice fails), so the text never waits for the voice forever.
  async function say(input, { quiet = false, onStart } = {}) {
    const pieces = Array.isArray(input) ? input : speechPieces(forSpeech(input));
    setVoiceError("");
    const timer = onStart ? setTimeout(onStart, 4000) : null;
    try {
      speechRef.current = await playWithMouth(pieces, robotRef.current);
      clearTimeout(timer);
      setPhase("speaking");
      onStart?.();
      await speechRef.current.done;
    } catch (err) {
      clearTimeout(timer);
      onStart?.();
      if (!quiet) setVoiceError(err.message); // show why Pip couldn't speak instead of staying silent
    }
  }

  // ---- welcome: important emails when the app opens ----
  async function welcome() {
    const h = new Date().getHours();
    const first = (user?.name || "").split(" ")[0];
    const hi = `${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}${first ? `, ${first}` : ""}!`;
    setReply(`${hi} Let me check your inbox for anything important…`);
    setPhase("thinking");
    busyRef.current = true;
    hfRef.current?.pause();
    let text;
    try {
      const b = await getStartBriefing();
      const imp = b.important || [];
      if (imp.length) {
        const items = imp.slice(0, 3).map((m) => m.short || `an email from ${senderName(m.from)}`);
        const list = items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0];
        text = `${hi} You have ${imp.length} important email${imp.length > 1 ? "s" : ""}: ${list}.${imp.length > 3 ? " The rest are below." : ""}`;
        setEmails(imp);
        setListLabel("Important");
        ctxRef.current.lastEmails = imp.map((e) => ({ id: e.id, threadId: e.threadId, from: senderName(e.from), subject: e.subject }));
      } else if (b.total) {
        text = `${hi} Nothing urgent today. You have ${b.total} new email${b.total > 1 ? "s" : ""} from the last 24 hours, but none look important.`;
      } else {
        text = `${hi} No new emails in the last 24 hours. Just talk to me if you need anything.`;
      }
      ctxRef.current.history = [{ role: "pip", text }];
    } catch {
      text = `${hi} I'm Pip, your AI mail agent. Just talk to me.`;
    }
    setReply(text);
    await say(text, { quiet: true }); // if the browser blocks sound before a click, the text is still there
    setPhase("ready");
    busyRef.current = false;
    if (!mutedRef.current && !document.hidden) setTimeout(() => !busyRef.current && hfRef.current?.resume(), 300);
  }

  // Back on the page: no greeting again, just show the important emails without speaking
  async function welcomeBack() {
    setReply("Welcome back! Just talk to me when you need anything.");
    try {
      const imp = (await getStartBriefing()).important || [];
      if (imp.length) {
        setEmails(imp);
        setListLabel("Important");
        ctxRef.current.lastEmails = imp.map((e) => ({ id: e.id, threadId: e.threadId, from: senderName(e.from), subject: e.subject }));
      }
    } catch {}
  }

  async function hearAgain() {
    if (!reply || phase === "speaking" || phase === "thinking") return;
    busyRef.current = true;
    hfRef.current?.pause();
    await say(reply);
    setPhase("ready");
    busyRef.current = false;
    if (!mutedRef.current && !document.hidden) setTimeout(() => !busyRef.current && hfRef.current?.resume(), 300);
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
  const step = phase === "thinking" ? "think" : phase === "speaking" ? "speak" : robotState === "off" ? "" : "listen";
  const orbTag = { listen: robotState === "voice" ? "Hearing you" : "Listening", think: "Thinking", speak: "Speaking" }[step] || (hfState === "muted" ? "Muted" : "Mic off");
  const label = phase === "ready" && handsFree ? hfLabel
    : { ready: "Tap Pip and talk. Pip remembers the conversation.", listening: "Listening… I'll answer when you stop talking", thinking: "Thinking…", speaking: "Tap Pip to stop talking" }[phase];

  return (
    <main className={`va ${openId ? "reading" : ""}`}>
      <section className="va-stage">
        <button className={`va-pip ${phase}`} onClick={onRobotClick} aria-label={phase === "speaking" ? "Stop talking" : "Talk to Pip"}>
          <VoiceOrb ref={robotRef} state={robotState} />
          <span className="va-orb-tag">{orbTag}</span>
        </button>

        <div className="va-copy">
        <p className="va-kicker"><i className={`va-live-dot ${robotState}`} />AI Mail Agent <span>— {orbTag}</span></p>
        {!openId && <h1 className="va-headline">Talk to<br /><span>your inbox.</span></h1>}
        <ol className="va-steps" aria-label="What Pip is doing">
          {[["listen", "Listen"], ["think", "Think"], ["speak", "Speak"]].map(([k, name], i) => (
            <li key={k} className={step === k ? "on" : ""}><b>{String(i + 1).padStart(2, "0")}</b>{name}</li>
          ))}
        </ol>

        <div className="va-talk">
          {(heard || interim) && <p className="va-bubble from-you"><span>{heard}</span>{interim && <span className="interim"> {interim}</span>}</p>}
          {reply && (
            <div className="va-bubble from-pip">
              <span>{reply}</span>
              <button className="va-replay" onClick={hearAgain} disabled={phase === "speaking" || phase === "thinking"} aria-label="Hear again">Hear again</button>
            </div>
          )}
          {voiceError && <p className="va-error">{voiceError}</p>}
          {label && <p className="va-label">{label}</p>}
          {error && <p className="va-error">{error}</p>}
        </div>

        <form className="va-type" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && phase !== "thinking") { runCommand(typed.trim()); setTyped(""); } }}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="…or type to Pip" />
          <button disabled={!typed.trim() || phase === "thinking"}>Send</button>
        </form>

        {openId && (draft || summary || sendState === "sent") && <div className="va-side">
        {draft && (
          <div className="va-card va-draft">
            <div className="va-card-head">✉️ {draft.compose ? "New email" : "Reply draft"}</div>
            <label className="va-field"><span>To</span><input className="va-input" type="email" value={draft.to || ""} onChange={(e) => setDraft({ ...draft, to: e.target.value })} placeholder={draft.toName ? `${draft.toName}'s address, e.g. name@gmail.com` : "name@gmail.com"} /></label>
            <label className="va-field"><span>Subject</span><input className="va-input" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></label>
            <textarea className="va-input" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={7} />
            <div className="va-actions">
              <button className="va-primary" onClick={sendNow} disabled={sendState === "sending" || !/@/.test(draft.to || "")}>{sendState === "sending" ? "Sending…" : "Send"}</button>
              <button onClick={() => setDraft(null)}>Cancel</button>
              <span className="va-hint">
                {confirmSend ? "Pip is waiting: say “yes, send” or tap Send" : /@/.test(draft.to || "") ? "nothing is sent until you tap Send or say “send it” and then “yes”" : "add the email address first"}
              </span>
            </div>
          </div>
        )}
        {sendState === "sent" && !draft && <div className="va-card">✅ Email sent.</div>}

        {summary && <div className="va-light"><SummaryCard summary={summary} /></div>}
        </div>}
        {needsTap && <p className="va-tap">Click anywhere once so your browser lets Pip use the mic and speak</p>}
        </div>
      </section>

      <section className="va-results">
        {!openId && <>
        {draft && (
          <div className="va-card va-draft">
            <div className="va-card-head">✉️ {draft.compose ? "New email" : "Reply draft"}</div>
            <label className="va-field"><span>To</span><input className="va-input" type="email" value={draft.to || ""} onChange={(e) => setDraft({ ...draft, to: e.target.value })} placeholder={draft.toName ? `${draft.toName}'s address, e.g. name@gmail.com` : "name@gmail.com"} /></label>
            <label className="va-field"><span>Subject</span><input className="va-input" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></label>
            <textarea className="va-input" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={7} />
            <div className="va-actions">
              <button className="va-primary" onClick={sendNow} disabled={sendState === "sending" || !/@/.test(draft.to || "")}>{sendState === "sending" ? "Sending…" : "Send"}</button>
              <button onClick={() => setDraft(null)}>Cancel</button>
              <span className="va-hint">
                {confirmSend ? "Pip is waiting: say “yes, send” or tap Send" : /@/.test(draft.to || "") ? "nothing is sent until you tap Send or say “send it” and then “yes”" : "add the email address first"}
              </span>
            </div>
          </div>
        )}
        {sendState === "sent" && !draft && <div className="va-card">✅ Email sent.</div>}

        {summary && <div className="va-light"><SummaryCard summary={summary} /></div>}
        </>}

        {reminder && (
          <div className="va-card">
            <div className="va-card-head">⏰ Reminder saved</div>
            <b>{reminder.title}</b>
            <div className="va-hint">{new Date(reminder.dueAt).toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}{reminder.email ? " · ✉️ email ready to send" : ""}</div>
          </div>
        )}

        {newReminders && newReminders.map((r) => (
          <div className="va-card" key={r.id}>
            <div className="va-card-head">⏰ Reminder saved</div>
            <b>{r.title}</b>
            <div className="va-hint">{new Date(r.dueAt).toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}{r.email ? " · ✉️ email ready to send" : ""}</div>
          </div>
        ))}

        {steps && (
          <div className="va-card">
            <div className="va-card-head">🧩 What I did</div>
            <ol className="tc-steps">
              {steps.map((s, i) => <li key={i} className={s.failed || s.skipped ? "failed" : ""}><b>{s.task}</b>{s.reply ? ` — ${s.reply}` : ""}</li>)}
            </ol>
          </div>
        )}

        {cards && !openId && (
          <TaskCards
            cards={cards}
            title={cards.some((c) => c.urgency) ? "Recruiter emails that need you" : "Drafts ready to review"}
            onError={setError}
            onOpen={(c) => { setOpenId(c.id); ctxRef.current.openEmail = ctxRef.current.lastEmails.find((x) => x.id === c.id) || { id: c.id }; }}
          />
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

        {openId && <EmailReader id={openId} onClose={() => { setOpenId(null); ctxRef.current.openEmail = null; }} />}
        {emails && (
          <MailDeck
            emails={emails}
            label={listLabel}
            focusId={openId}
            keys={!openId}
            onOpen={(m) => { setOpenId(m.id); ctxRef.current.openEmail = ctxRef.current.lastEmails.find((x) => x.id === m.id) || { id: m.id }; }}
          />
        )}
      </section>
    </main>
  );
}