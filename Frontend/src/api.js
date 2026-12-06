// ---------- First-time setup ----------
export async function getSetupStatus() {
  const res = await fetch("/api/setup/status");
  if (!res.ok) throw new Error("Backend not reachable");
  return res.json();
}

export async function saveSetup(values) {
  const res = await fetch("/api/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not save");
  return data;
}

// ---------- Auth (Sign in with Google) ----------
export const signIn = () => (window.location.href = "/auth/google");

export async function getUser() {
  const res = await fetch("/auth/me", { credentials: "include" });
  return (await res.json()).user;
}

export async function signOut() {
  await fetch("/auth/logout", { method: "POST", credentials: "include" });
}

// ---------- Gmail ----------
async function json(res) {
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const listEmails = ({ q = "", max = 10, pageToken } = {}) =>
  fetch(`/api/gmail/messages?${new URLSearchParams({ q, max, ...(pageToken && { pageToken }) })}`, {
    credentials: "include",
  }).then(json);

export const getEmail = (id) =>
  fetch(`/api/gmail/messages/${id}`, { credentials: "include" }).then(json);

export const sendEmail = ({ to, subject, body }) =>
  fetch("/api/gmail/send", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, subject, body }),
  }).then(json);

// ---------- Gemini: Speech to Text ----------
// const rec = await startRecording();  ...later...  const blob = await rec.stop();
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start();
  return {
    stop: () =>
      new Promise((resolve) => {
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
        };
        recorder.stop();
      }),
  };
}

export async function speechToText(audioBlob) {
  const form = new FormData();
  form.append("audio", audioBlob, "speech.webm");
  const res = await fetch("/api/voice/stt", { method: "POST", credentials: "include", body: form });
  return (await json(res)).text;
}

// ---------- Gemini: Text to Speech ----------
export async function textToSpeech(text, voice) {
  const res = await fetch("/api/voice/tts", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice }),
  });
  if (!res.ok) throw new Error((await res.json()).error || "TTS failed");
  return res.blob(); // audio/wav
}

export async function speak(text, voice) {
  const blob = await textToSpeech(text, voice);
  const audio = new Audio(URL.createObjectURL(blob));
  await audio.play();
  return audio;
}

// ---------- Memory ----------
export const getMemories = () => fetch("/api/memory", { credentials: "include" }).then(json);

export const addMemory = (text) =>
  fetch("/api/memory", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  }).then(json);

export const deleteMemory = (id) =>
  fetch(`/api/memory/${id}`, { method: "DELETE", credentials: "include" }).then(json);

// ---------- Features ----------
export const getMailLists = (max = 40) =>
  fetch(`/api/features/mail-lists?max=${max}`, { credentials: "include" }).then(json);

export const getInbox = ({ q = "", pageToken } = {}) =>
  fetch(`/api/features/inbox?${new URLSearchParams({ q, ...(pageToken && { pageToken }) })}`, {
    credentials: "include",
  }).then(json);

export const getInboxEmail = (id) =>
  fetch(`/api/features/inbox/${id}`, { credentials: "include" }).then(json);

export const sendVoiceCommand = (text) =>
  fetch("/api/features/voice-assistant/command", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  }).then(json);
