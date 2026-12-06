import { useEffect, useState } from "react";
import SignInPrompt from "../../components/SignInPrompt.jsx";
import { getSettings, saveSettings } from "./api.js";
import "../../components/page.css";
import "../../components/ui.css";

export default function PrivacyPage({ user }) {
  const [s, setS] = useState(null);
  useEffect(() => { if (user) getSettings().then(setS); }, [user]);
  if (user === undefined) return null;
  if (!user) return <SignInPrompt what="change privacy settings" />;

  return (
    <main className="page">
      <div className="page-head"><div><h1>🔒 Privacy mode</h1><p>Some emails should never be read out loud, especially in public.</p></div></div>
      <div className="card row">
        <div className="grow">
          <b>Never read sensitive emails aloud</b>
          <div className="muted">OTPs and verification codes, passwords and reset links, bank, card and account details, PIN, Aadhaar, PAN, SSN.</div>
        </div>
        {s && <button className={`toggle ${s.privacyMode ? "on" : ""}`} aria-pressed={s.privacyMode} onClick={async () => setS(await saveSettings({ privacyMode: !s.privacyMode }))} />}
      </div>
      <div className="card stack">
        <b>What Pip does with privacy mode on</b>
        <span>🔇 Won't read these emails aloud. It shows them on screen only.</span>
        <span>🙈 Leaves codes and numbers out of the daily briefing and alerts.</span>
        <span>📝 Summaries leave out codes, passwords and account numbers.</span>
      </div>
    </main>
  );
}
