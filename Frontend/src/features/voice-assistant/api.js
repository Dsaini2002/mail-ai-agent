import { postJSON, timeZone } from "../../http.js";
export const sendCommand = (text, context) =>
  postJSON("/api/features/voice-assistant/command", { text, context: { ...context, timeZone: timeZone(), hour: new Date().getHours() } });
