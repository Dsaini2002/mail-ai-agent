import crypto from "crypto";
import { createUserStore } from "../../shared/userStore.js";

// Each user's reminders: Backend/data/calendar/<email>.json
// { reminders: [{ id, title, note, dueAt, allDay, createdAt, notified, done, email: { to, subject, body } | null }] }
const store = createUserStore("calendar", { reminders: [] });

export const listReminders = (user) => store.load(user).reminders.sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));

export function addReminder(user, r) {
  const reminder = {
    id: `rem_${crypto.randomBytes(6).toString("hex")}`,
    title: r.title,
    note: r.note || "",
    dueAt: new Date(r.dueAt).toISOString(),
    allDay: Boolean(r.allDay),
    createdAt: new Date().toISOString(),
    notified: false,
    done: false,
    email: r.email || null,
    source: r.source || "",
  };
  store.update(user, (d) => d.reminders.push(reminder));
  return reminder;
}

export function updateReminder(user, id, patch) {
  return store.update(user, (d) => {
    const r = d.reminders.find((x) => x.id === id);
    if (!r) return null;
    for (const k of ["title", "note", "done", "notified"]) if (k in patch) r[k] = patch[k];
    if (patch.dueAt) { r.dueAt = new Date(patch.dueAt).toISOString(); r.notified = false; }
    if ("email" in patch) r.email = patch.email;
    return r;
  });
}

export function deleteReminder(user, id) {
  return store.update(user, (d) => {
    const before = d.reminders.length;
    d.reminders = d.reminders.filter((x) => x.id !== id);
    return d.reminders.length < before;
  });
}

// Reminders whose time has come (marked so they only pop up once)
export function takeDueReminders(user) {
  return store.update(user, (d) => {
    const now = Date.now();
    const due = d.reminders.filter((r) => !r.done && !r.notified && new Date(r.dueAt).getTime() <= now);
    for (const r of due) r.notified = true;
    return due;
  });
}
