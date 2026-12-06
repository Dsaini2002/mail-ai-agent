import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { listReminders, addReminder, updateReminder, deleteReminder, takeDueReminders } from "./store.js";
import { parseReminder } from "./parse.js";
import { draftNew } from "../reply/service.js";

const router = Router();
router.use(requireAuth);
const user = (req) => req.session.user.email;

router.get("/", (req, res) => res.json({ reminders: listReminders(user(req)) }));

// POST /api/features/calendar  { text, timeZone }  (natural language)  or  { title, dueAt, note }
router.post("/", async (req, res, next) => {
  try {
    const { text, timeZone = "UTC", title, dueAt, note } = req.body || {};
    if (title && dueAt) return res.json({ reminder: addReminder(user(req), { title, dueAt, note }) });
    if (!text?.trim()) return res.status(400).json({ error: "Say or type what to remember" });

    const r = await parseReminder(text.slice(0, 500), timeZone);
    let email = null;
    if (r.hasEmail && r.emailInstruction) {
      // prepare the email now, so on the day it's ready to send with one tap
      email = await draftNew({ to: r.emailTo, instruction: r.emailInstruction, userName: req.session.user.name || "" });
    }
    const reminder = addReminder(user(req), { title: r.title, dueAt: r.dueAt, allDay: r.allDay, note: r.note, email, source: text });
    res.json({ reminder, confirmation: r.confirmation });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", (req, res) => {
  const r = updateReminder(user(req), req.params.id, req.body || {});
  res.status(r ? 200 : 404).json(r ? { reminder: r } : { error: "Not found" });
});

router.delete("/:id", (req, res) => res.json({ ok: deleteReminder(user(req), req.params.id) }));

// GET /api/features/calendar/due  -> reminders whose time has come (the website checks every minute)
router.get("/due", (req, res) => res.json({ due: takeDueReminders(user(req)) }));

export default router;
