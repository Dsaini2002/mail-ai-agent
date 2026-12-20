// Action: recruiter_triage  (the pipeline itself lives in features/triage/service.js)
import { runRecruiterTriage } from "../../triage/service.js";

export const recruiterActions = {
  async recruiter_triage(plan, { ctx, gmail, user }) {
    // One request, whole pipeline: search -> classify -> read threads -> draft replies -> set reminders
    const t = await runRecruiterTriage(gmail, user, { gmailQuery: plan.gmailQuery, timeZone: ctx.timeZone || "UTC" });
    return { cards: t.items.length ? t.items : undefined, emails: t.emails.length ? t.emails : undefined, triageStats: t.stats, reply: t.reply };
  },
};