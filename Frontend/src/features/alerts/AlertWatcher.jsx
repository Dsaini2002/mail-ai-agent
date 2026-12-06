import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { showToast } from "../../components/toast.js";
import { checkAlerts } from "./api.js";
import { browserNotify } from "./notify.js";
import { pipSay } from "../voice-assistant/pipVoice.js";

const EVERY_MS = 2 * 60 * 1000;

// Runs in the background on every page: checks for new important emails every 2 minutes
export default function AlertWatcher({ user }) {
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    const run = async () => {
      try {
        const { alerts } = await checkAlerts();
        if (stopped) return;
        for (const a of alerts) {
          const title = "📬 Important email";
          const text = `${a.short}`;
          showToast({ kind: "alert", icon: "📬", title, text, actions: [{ label: "Open", onClick: () => navigate(`/features/voice-assistant?open=${a.id}`) }] });
          browserNotify(title, text, () => navigate(`/features/voice-assistant?open=${a.id}`));
        }
        if (alerts.length) pipSay(alerts.length === 1 ? `You have an important email: ${alerts[0].short}.` : `You have ${alerts.length} important new emails.`);
      } catch {}
    };
    run();
    const t = setInterval(run, EVERY_MS);
    return () => { stopped = true; clearInterval(t); };
  }, [user, navigate]);
  return null;
}
