// Email addresses from speech: "dinesh at gmail dot com" -> "dinesh@gmail.com"
// Also throws away made-up placeholder addresses like name@example.com.

const PLACEHOLDER = /@(example|test|domain|email|sample)\.(com|org|net)$/i;

// turn spoken words into symbols, then look for an address
function fromSpeech(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\s+(at the rate|at the rate of|at-the-rate|at)\s+(?=[a-z0-9-]+\s*(dot|\.)\s*[a-z])/g, "@")
    .replace(/\s*@\s*/g, "@")
    .replace(/\s+(dot|period)\s+(?=[a-z])/g, ".")
    .replace(/\s*\.\s*(com|in|org|net|co|io|edu|gov)\b/g, ".$1")
    .replace(/\s+underscore\s+/g, "_")
    .replace(/\s+(dash|hyphen)\s+/g, "-");
}

// The first real email address in some text (typed or spoken), else ""
export function findAddress(text) {
  const raw = String(text || "");
  for (const src of [raw, fromSpeech(raw)]) {
    for (const m of src.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) {
      const addr = m[0].replace(/\.$/, "").toLowerCase();
      if (!PLACEHOLDER.test(addr)) return addr;
    }
  }
  return "";
}

// Keep an address only if it looks real (not a placeholder the AI invented)
export function cleanAddress(addr) {
  const a = String(addr || "").trim();
  return a && /@/.test(a) && !PLACEHOLDER.test(a.replace(/[<>]/g, "")) ? a : "";
}
