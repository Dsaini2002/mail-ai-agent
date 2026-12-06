// Live speech-to-text with Gemini (through our backend WebSocket).
// const stop = await startLiveTranscription({ onInterim, onFinal, onError, onLevel });  ...  stop();

import { loadPcmWorklet } from "./pcmWorklet.js";

export async function startLiveTranscription({ onInterim, onFinal, onError, onLevel, onReady } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });

  const ctx = new AudioContext();
  await loadPcmWorklet(ctx);

  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "pcm-capture");
  source.connect(node);

  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/voice/live`);
  ws.binaryType = "arraybuffer";
  let ready = false;

  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type === "ready") { ready = true; onReady?.(); }
    else if (msg.type === "interim") onInterim?.(msg.text);
    else if (msg.type === "final") onFinal?.(msg.text);
    else if (msg.type === "error") onError?.(msg.message);
  };
  ws.onerror = () => onError?.("Could not connect to the backend");

  node.port.onmessage = (e) => {
    if (typeof e.data === "number") return onLevel?.(e.data);
    if (ready && ws.readyState === WebSocket.OPEN) ws.send(e.data);
  };

  let stopped = false;
  return function stop() {
    if (stopped) return;
    stopped = true;
    if (ws.readyState === WebSocket.OPEN) ws.send("stop");
    setTimeout(() => ws.close(), 1500); // give Gemini a moment to send the last words
    node.disconnect();
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    ctx.close();
  };
}
