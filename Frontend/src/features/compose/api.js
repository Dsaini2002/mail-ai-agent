import { getJSON, postJSON, timeZone } from "../../http.js";

export const draftEmail = ({ instruction, to, tone, previous }) =>
  postJSON("/api/features/compose/draft", { instruction, to, tone, previous, timeZone: timeZone() });
export const sendEmail = ({ to, subject, body }) => postJSON("/api/features/compose/send", { to, subject, body });
export const findContacts = (q) => getJSON(`/api/features/compose/contacts?${new URLSearchParams({ q })}`);
