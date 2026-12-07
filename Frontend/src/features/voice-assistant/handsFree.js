// Hands-free listening for Pip: no buttons.
// The mic stays on, but audio is sent to Gemini Live ONLY while someone is speaking
// (the local voice detector ignores silence and background noise).
// When you finish a sentence, onUtterance(text) is called.
//
//   const pip = await startHandsFree({ onState, onInterim, onUtterance, onLevel, onError });
//   pip.pause(); pip.resume(); pip.stop();

import { loadPcmWorklet } from "../../pcmWorklet.js";
import { attachVoiceDetector } from "../sound-analyzer/voiceDetector.js";

const PREROLL_CHUNKS = 8;      // keep the last ~0.8 s so the first word isn't cut off
const END_SILENCE_MS = 900;    // this much quiet after you speak = end of sentence
const FINAL_WAIT_MS = 700;     // after asking Gemini to finish, wait at most this long for the final text
const NO_FINAL_WAIT_MS = 2500; // a sound with no words at all is dropped after this
const IDLE_CLOSE_MS = 20000;   // close the Gemini session after 20 s without speech
const MAX_QUEUE = 80;          // ~8 s of audio waiting for the connection
const MAX_UTTERANCE_MS = 15000; // a noisy room can't keep Pip listening forever

export async function startHandsFree({ onState, onInterim, onUtterance, onLevel, onError, sensitivity = "medium" } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true, voiceIsolation: true },
  });
  const ctx = new AudioContext();
  await loadPcmWorklet(ctx);
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "pcm-capture");
  source.connect(node);
  const vad = attachVoiceDetector(ctx, source, { sensitivity });

  let paused = false;
  let stopped = false;
  let ws = null;
  let wsReady = false;
  let queue = [];          // chunks waiting for the connection
  const preroll = [];      // recent chunks while nobody speaks
  let active = false;      // currently capturing an utterance
  let lastVoiceAt = 0;
  let lastSpeechAt = 0;    // last time we streamed voice (for closing idle sessions)
  let startedAt = 0;
  let finalText = "";
  let interimText = "";
  let lastTextAt = 0;
  let state = "";
  let flushAt = 0;          // when we asked Gemini to finalize the sentence

  const setState = (s) => { if (s !== state) { state = s; onState?.(s); } };

  function connect() {
    if (ws && ws.readyState <= 1) return;
    wsReady = false;
    ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/voice/live`);
    ws.binaryType = "arraybuffer";
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === "ready") {
        wsReady = true;
        for (const c of queue) ws.send(c);
        queue = [];
      } else if (msg.type === "interim") {
        interimText = msg.text;
        lastTextAt = performance.now();
        onInterim?.((finalText + " " + interimText).trim());
      } else if (msg.type === "final") {
        finalText = (finalText + " " + msg.text).trim();
        interimText = "";
        lastTextAt = performance.now();
        onInterim?.(finalText);
      } else if (msg.type === "error") {
        onError?.(msg.message);
      }
    };
    ws.onclose = () => { wsReady = false; ws = null; }; // reconnects on the next sentence (also handles the 10-min session limit)
    ws.onerror = () => onError?.("Could not connect to the backend");
  }

  function sendChunk(chunk) {
    if (!ws) connect(); // reconnect if the session closed mid-sentence
    if (ws && wsReady && ws.readyState === 1) ws.send(chunk);
    else if (queue.length < MAX_QUEUE) queue.push(chunk);
  }

  function finishUtterance() {
    const text = (finalText || interimText).trim();
    active = false;
    finalText = "";
    interimText = "";
    queue = [];
    setState("waiting");
    if (text) onUtterance?.(text);
  }

  // audio chunks from the worklet (~10 per second)
  node.port.onmessage = (e) => {
    if (typeof e.data === "number" || paused || stopped) return;
    if (active) sendChunk(e.data);
    else {
      preroll.push(e.data);
      if (preroll.length > PREROLL_CHUNKS) preroll.shift();
    }
  };

  // voice detection loop (setInterval keeps running even if the tab is in the background)
  const timer = setInterval(() => {
    if (stopped) return;
    const v = vad.read();
    const now = performance.now();
    onLevel?.(paused ? 0 : v.speaking ? v.level : 0);
    if (paused) return;

    if (v.speaking) {
      lastVoiceAt = now;
      lastSpeechAt = now;
      if (!active) {
        active = true;
        flushAt = 0;
        startedAt = now;
        finalText = "";
        interimText = "";
        connect();
        for (const c of preroll.splice(0)) sendChunk(c);
        setState("hearing");
      }
    }

    if (active) {
      const quietFor = now - lastVoiceAt;
      const textQuietFor = now - lastTextAt;
      if (now - startedAt > MAX_UTTERANCE_MS) {
        finishUtterance();
      } else if (quietFor > END_SILENCE_MS && (finalText || interimText)) {
        // you stopped talking: tell Gemini the sentence is over so it sends the final text right away
        if (!flushAt) {
          flushAt = now;
          if (ws && wsReady && ws.readyState === 1) ws.send("stop");
        }
        if ((finalText && textQuietFor > 250) || now - flushAt > FINAL_WAIT_MS) finishUtterance();
      } else if (quietFor > NO_FINAL_WAIT_MS + 2000 && !finalText && !interimText) {
        // it was a noise, not words
        active = false;
        setState("waiting");
      }
    } else if (ws && now - lastSpeechAt > IDLE_CLOSE_MS) {
      ws.close(); // save cost while nobody talks
      ws = null;
    }
  }, 30);

  setState("waiting");

  return {
    get audioRunning() { return ctx.state === "running"; },
    wake: () => ctx.resume(),            // browsers may need one tap/click before audio starts
    pause() { paused = true; active = false; queue = []; preroll.length = 0; setState("paused"); },
    resume() { paused = false; preroll.length = 0; setState("waiting"); },
    setSensitivity: (s) => vad.setSensitivity(s),
    stop() {
      stopped = true;
      clearInterval(timer);
      ws?.close();
      node.disconnect();
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
    },
  };
}
