// What Pip says out loud, and how it is cut into pieces for fast starting.
// (The same split lives in Frontend/src/features/voice-assistant/pipVoice.js: keep them identical,
//  so the pieces the backend prepares early are exactly the ones the browser asks for.)

// At most ~2 sentences are spoken. The full reply is always shown on screen.
export function forSpeech(text, max = 240) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "), cut.lastIndexOf("। "));
  return end > 60 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

// A short first piece (the first sound comes back fast), then everything else as one piece
const FIRST_MAX = 110;
export function speechPieces(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t) return [];
  if (t.length <= FIRST_MAX) return [t];
  const head = t.slice(0, FIRST_MAX + 1);
  let cut = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! "), head.lastIndexOf("। "));
  if (cut < 25) cut = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "), head.lastIndexOf(": "));
  if (cut < 25) cut = head.lastIndexOf(" ");
  if (cut < 25) cut = FIRST_MAX - 1;
  const first = t.slice(0, cut + 1).trim();
  const rest = t.slice(cut + 1).trim();
  return rest ? [first, rest] : [first];
}
