import { useState } from "react";
import { speak } from "../../api.js";
import "../../components/ui.css";

export default function SummaryCard({ summary }) {
  const [playing, setPlaying] = useState(false);
  async function listen() {
    setPlaying(true);
    try {
      const a = await speak(`${summary.summary} ${summary.actionNeeded || ""}`);
      a.onended = () => setPlaying(false);
    } catch { setPlaying(false); }
  }
  return (
    <div className="card stack summary-card">
      <div className="row">
        <span className="badge violet">✨ Summary{summary.messages ? ` · ${summary.messages} messages` : ""}</span>
        <span className="grow" />
        {summary.sensitive
          ? <span className="badge amber">🔒 Sensitive – not read aloud</span>
          : <button className="btn" onClick={listen} disabled={playing}>{playing ? "Speaking…" : "🔊 Listen"}</button>}
      </div>
      <p style={{ margin: 0, fontSize: 16 }}>{summary.summary}</p>
      {summary.keyPoints?.length > 0 && <ul style={{ margin: 0, paddingLeft: 20 }}>{summary.keyPoints.map((k, i) => <li key={i}>{k}</li>)}</ul>}
      {summary.actionNeeded && <p style={{ margin: 0 }}><span className="badge blue">To do</span> {summary.actionNeeded}</p>}
    </div>
  );
}
