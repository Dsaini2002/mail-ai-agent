import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { showToast } from "../../components/toast.js";
import { browserNotify } from "../alerts/notify.js";
import { pipSay } from "../voice-assistant/pipVoice.js";
import { dueReminders } from "./api.js";

// Checks every minute; when a reminder's date/time arrives, Pip tells you
export default function ReminderWatcher({ user }) {
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) return;
    const run = async () => {
      try {
        const { due } = await dueReminders();
        for (const r of due) {
          const text = r.email ? `Your email to ${r.email.to || "…"} is ready to send.` : r.note || "";
          showToast({
            kind: "reminder", icon: "⏰", title: `Reminder: ${r.title}`, text, sticky: true,
            actions: [{ label: r.email ? "Review & send" : "Open calendar", onClick: () => navigate(`/features/calendar?due=${r.id}`) }, { label: "Dismiss" }],
          });
          browserNotify(`⏰ ${r.title}`, text, () => navigate(`/features/calendar?due=${r.id}`));
          pipSay(`Reminder: ${r.title}.${r.email ? " Your email is ready to send." : ""}`);
        }
      } catch {}
    };
    run();
    const t = setInterval(run, 60 * 1000);
    return () => clearInterval(t);
  }, [user, navigate]);
  return null;
}
