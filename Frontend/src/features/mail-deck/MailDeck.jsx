import { useEffect, useRef, useState } from "react";
import { senderName, shortDate } from "../../components/useRecentEmails.js";
import "./mailDeck.css";

const VISIBLE_BEHIND = 3; // cards peeking out on the right
const SWIPE = 80; // px to drag before it counts as a swipe

function initials(name) {
  const parts = String(name || "?").replace(/[^\p{L}\p{N} ]/gu, "").trim().split(/\s+/);
  return ((parts[0]?.[0] || "?") + (parts[1]?.[0] || "")).toUpperCase();
}

// Emails as a horizontal stack: the current card on the left, the next ones
// stacked behind it to the right. Arrows, swipe/drag or ← → keys move through it.
export default function MailDeck({ emails, label, onOpen, focusId, keys = true }) {
  // when a new list arrives, the old cards fly out first, then the new ones deal in
  const [shown, setShown] = useState(emails);
  const [leaving, setLeaving] = useState(false);
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [deal, setDeal] = useState(0); // bumps on every new list, restarts the entrance animation
  const dragRef = useRef(null);

  useEffect(() => {
    if (emails === shown) return;
    if (!shown?.length) { setShown(emails); setIndex(0); setDeal((d) => d + 1); return; }
    setLeaving(true);
    const t = setTimeout(() => { setShown(emails); setIndex(0); setLeaving(false); setDeal((d) => d + 1); }, 420);
    return () => clearTimeout(t);
  }, [emails]);

  // when Pip opens an email by voice ("open the second one"), bring that card to the front
  useEffect(() => {
    const i = shown?.findIndex((m) => m.id === focusId) ?? -1;
    if (i >= 0) setIndex(i);
  }, [focusId, shown]);

  const n = shown?.length || 0;
  const go = (d) => setIndex((i) => Math.max(0, Math.min(n - 1, i + d)));

  useEffect(() => {
    if (!keys || !n) return;
    const onKey = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys, n]);

  if (!shown) return null;

  const onDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragRef.current = { x: e.clientX, moved: false, id: e.pointerId };
  };
  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) { d.moved = true; e.currentTarget.setPointerCapture?.(d.id); }
    if (d.moved) setDrag(dx);
  };
  const onUp = () => {
    const d = dragRef.current;
    if (d?.moved) {
      if (drag < -SWIPE) go(1);
      else if (drag > SWIPE) go(-1);
      setTimeout(() => (dragRef.current = null), 0); // swallow the click that follows a drag
    } else dragRef.current = null;
    setDrag(0);
  };

  const clickCard = (m, i) => {
    if (dragRef.current?.moved) return;
    if (i === index) onOpen(m, i);
    else setIndex(i);
  };

  return (
    <section className={`deck ${leaving ? "leaving" : ""}`} aria-roledescription="carousel" aria-label={label}>
      <header className="deck-head">
        <div>
          <p className="deck-kicker">{n ? label : "No results"}</p>
          <h2 className="deck-title">{n ? `${n} email${n > 1 ? "s" : ""}` : "Nothing found"}</h2>
        </div>
        {n > 0 && (
          <div className="deck-nav">
            <span className="deck-count"><b>{String(index + 1).padStart(2, "0")}</b> / {String(n).padStart(2, "0")}</span>
            <button className="deck-arrow" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous email">←</button>
            <button className="deck-arrow" onClick={() => go(1)} disabled={index >= n - 1} aria-label="Next email">→</button>
          </div>
        )}
      </header>

      {n > 0 && (
        <ol
          className="deck-stage"
          key={deal}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{ "--behind": Math.min(VISIBLE_BEHIND, n - 1) }}
        >
          {shown.map((m, i) => {
            const pos = i - index;
            if (pos > VISIBLE_BEHIND + 1 || pos < -2) return null; // keep the DOM light
            const front = pos === 0;
            const style = { "--pos": pos, zIndex: 50 - Math.abs(pos), "--deal": `${Math.max(0, pos) * 90}ms` };
            if (front && drag) { style["--drag"] = `${drag}px`; style["--rot"] = `${drag / 28}deg`; }
            const from = senderName(m.from);
            return (
              <li
                key={m.id}
                className={`deck-slot ${pos < 0 ? "gone" : front ? "front" : pos > VISIBLE_BEHIND ? "hidden" : "behind"} ${front && drag ? "dragging" : ""}`}
                style={style}
                aria-hidden={!front}
              >
                <button
                  className={`dcard ${m.unread ? "unread" : ""} ${m.verdict ? "risk" : ""}`}
                  onClick={() => clickCard(m, i)}
                  tabIndex={front ? 0 : -1}
                  aria-label={front ? `Open email: ${m.subject || "no subject"} from ${from}` : `Show email ${i + 1}`}
                >
                  <i className="dc-corner tl" /><i className="dc-corner br" />
                  <span className="dc-top">
                    <span className="dc-num">{String(i + 1).padStart(2, "0")}</span>
                    <span className="dc-tag">
                      {m.unread && <i className="dc-dot" />}
                      {m.verdict ? "Suspicious" : m.category || (m.unread ? "New" : "Email")}
                    </span>
                  </span>
                  <span className="dc-title">{m.subject || "(no subject)"}</span>
                  <span className="dc-snippet">{m.verdict ? `⚠ ${m.verdict.reason}` : m.short || m.snippet}</span>
                  <span className="dc-foot">
                    <span className="dc-avatar">{initials(from)}</span>
                    <span className="dc-who"><b>{from}</b><em>{shortDate(m.date)}</em></span>
                    <span className="dc-go" aria-hidden="true">↗</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {n > 1 && (
        <div className="deck-dots" aria-hidden="true">
          {shown.map((m, i) => <i key={m.id} className={i === index ? "on" : i < index ? "past" : ""} />)}
        </div>
      )}
      {n > 0 && <p className="deck-hint">Swipe, use ← → or the arrows · tap the front card to open</p>}
    </section>
  );
}
