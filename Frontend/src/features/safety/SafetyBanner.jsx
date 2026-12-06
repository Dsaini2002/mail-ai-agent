import { useEffect, useState } from "react";
import { checkEmail } from "./api.js";

// Red/amber warning shown above an opened email if Gemini thinks it's a scam
export default function SafetyBanner({ id }) {
  const [v, setV] = useState(null);
  useEffect(() => { setV(null); checkEmail(id).then(setV).catch(() => {}); }, [id]);
  if (!v || v.risk === "safe") return null;
  const danger = v.risk === "dangerous";
  return (
    <div style={{ display: "flex", gap: 10, padding: "10px 14px", margin: "0 0 14px", borderRadius: 10, background: danger ? "#fdecea" : "#fff4e5", color: danger ? "#8c1d18" : "#7a4500", fontSize: 14 }}>
      <span>{danger ? "⛔" : "⚠️"}</span>
      <span><b>{danger ? "Likely a scam." : "Be careful."}</b> {v.reason} Don't click links or share codes, passwords or bank details.</span>
    </div>
  );
}
