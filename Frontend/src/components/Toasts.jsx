import { useEffect, useState } from "react";
import { onToast } from "./toast.js";
import "./toasts.css";

export default function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(
    () =>
      onToast((t) => {
        setItems((list) => [...list, t]);
        if (!t.sticky) setTimeout(() => setItems((list) => list.filter((x) => x.id !== t.id)), t.duration || 8000);
      }),
    []
  );
  const close = (id) => setItems((list) => list.filter((x) => x.id !== id));
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind || ""}`}>
          <span className="toast-icon">{t.icon || "🤖"}</span>
          <div className="toast-body">
            <b>{t.title}</b>
            {t.text && <p>{t.text}</p>}
            {t.actions && (
              <div className="toast-actions">
                {t.actions.map((a) => (
                  <button key={a.label} onClick={() => { a.onClick?.(); close(t.id); }}>{a.label}</button>
                ))}
              </div>
            )}
          </div>
          <button className="toast-x" onClick={() => close(t.id)} aria-label="Close">✕</button>
        </div>
      ))}
    </div>
  );
}
