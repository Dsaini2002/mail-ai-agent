import { getJSON, putJSON, deleteJSON } from "../../http.js";

// Pip's voice settings: one entry per voice provider the server knows about
export const getVoices = () => getJSON("/api/voice-settings");
export const selectVoice = (provider) => putJSON("/api/voice-settings/select", { provider });
export const saveVoiceKey = (id, value) => putJSON(`/api/voice-settings/${id}/key`, { value });
export const removeVoiceKey = (id) => deleteJSON(`/api/voice-settings/${id}/key`);
export const chooseVoice = (id, voice) => putJSON(`/api/voice-settings/${id}/voice`, { voice });

// Play a short test sentence from one provider (even if it isn't the selected one)
export async function testVoice(id) {
  const res = await fetch(`/api/voice-settings/${id}/test`, { method: "POST", credentials: "include" });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "The voice didn't answer");
  const url = URL.createObjectURL(await res.blob());
  const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  await audio.play();
  return audio;
}
