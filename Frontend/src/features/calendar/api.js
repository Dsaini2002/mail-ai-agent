import { getJSON, postJSON, patchJSON, deleteJSON, timeZone } from "../../http.js";
export const listReminders = () => getJSON("/api/features/calendar");
export const addReminderText = (text) => postJSON("/api/features/calendar", { text, timeZone: timeZone() });
export const updateReminder = (id, patch) => patchJSON(`/api/features/calendar/${id}`, patch);
export const deleteReminder = (id) => deleteJSON(`/api/features/calendar/${id}`);
export const dueReminders = () => getJSON("/api/features/calendar/due");
