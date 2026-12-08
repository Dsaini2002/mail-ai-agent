import { WebSocketServer } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";
import { config } from "../config.js";

const MODEL = process.env.GEMINI_LIVE_STT_MODEL || "gemini-3.5-transcribe-live";

// Browser  --(16 kHz PCM over WebSocket)-->  this server  --(Gemini Live API)-->  Gemini
// Gemini   --(interim + final text)-->        this server  --(JSON)-->           browser
// The Gemini API key stays on the server.
export function attachLiveTranscribe(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

  server.on("upgrade", (req, socket, head) => {
    if (!req.url.startsWith("/api/voice/live")) return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws));
  });

  wss.on("connection", async (ws) => {
    const send = (msg) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(msg));

    if (!config.geminiApiKey) {
      send({ type: "error", message: "Gemini API key is not set" });
      return ws.close();
    }

    let session;
    try {
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      session = await ai.live.connect({
        model: MODEL,
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: { languageCodes: ["en-US", "en-IN", "en-GB"] }, // English only (US, Indian and UK accents)
        },
        callbacks: {
          onmessage: (msg) => {
            const c = msg.serverContent;
            if (c?.interimInputTranscription?.text) send({ type: "interim", text: c.interimInputTranscription.text });
            if (c?.inputTranscription?.text) send({ type: "final", text: c.inputTranscription.text });
          },
          onerror: (e) => send({ type: "error", message: e.message || "Gemini error" }),
          onclose: () => ws.readyState === ws.OPEN && ws.close(),
        },
      });
    } catch (err) {
      send({ type: "error", message: err.message || "Could not connect to Gemini" });
      return ws.close();
    }

    send({ type: "ready" });

    ws.on("message", (data, isBinary) => {
      if (isBinary) {
        session.sendRealtimeInput({
          audio: { data: Buffer.from(data).toString("base64"), mimeType: "audio/pcm;rate=16000" },
        });
      } else if (data.toString() === "stop") {
        session.sendRealtimeInput({ audioStreamEnd: true });
      }
    });

    ws.on("close", () => session?.close());
  });
}
