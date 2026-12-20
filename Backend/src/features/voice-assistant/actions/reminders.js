// Actions about time: add_reminder, list_reminders
import { parseReminder } from "../../calendar/parse.js";
import { addReminder, listReminders } from "../../calendar/store.js";
import { draftNew } from "../../reply/service.js";

export const reminderActions = {
  async add_reminder(plan, { text, ctx, user }) {
    const r = await parseReminder(plan.instruction || text, ctx.timeZone || "UTC");
    const email = r.hasEmail && r.emailInstruction ? await draftNew({ to: r.emailTo, instruction: r.emailInstruction, userName: user.name || "" }) : null;
    const reminder = addReminder(user.email, { title: r.title, dueAt: r.dueAt, allDay: r.allDay, note: r.note, email, source: text });
    return { reminder, reply: r.confirmation };
  },

  async list_reminders(plan, { ctx, user, lang }) {
    const upcoming = listReminders(user.email).filter((r) => !r.done && new Date(r.dueAt) > Date.now()).slice(0, 5);
    const fmt = (d) => new Date(d).toLocaleString(lang, { timeZone: ctx.timeZone || "UTC", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    return {
      reminders: upcoming,
      reply: upcoming.length ? `You have ${upcoming.length} upcoming reminders. ${upcoming.map((r) => `${r.title}, ${fmt(r.dueAt)}`).join(". ")}.` : "You have no upcoming reminders.",
      navigate: "/features/calendar",
    };
  },
};