// Builds the document shown inside the email "paper".
// The email runs in a sandboxed iframe: its scripts can't run and links open in a new tab.

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function emailDocument(email, { dark = false } = {}) {
  const body = email.html || `<pre>${escapeHtml(email.text || "(This email is empty)")}</pre>`;
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank">
<style>
  html { background: #fff; }
  body { margin: 0; padding: 22px 26px; font: 15px/1.65 "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1a1a1f; word-wrap: break-word; }
  img { max-width: 100%; height: auto; }
  table { max-width: 100% !important; }
  pre { white-space: pre-wrap; font: inherit; margin: 0; }
  a { color: #c2410c; }
  ${dark ? `
  /* "dark email": flip the colours, then flip images back so photos look normal */
  html { filter: invert(0.92) hue-rotate(180deg); background: #fff; }
  img, video, picture, svg, [style*="background-image"] { filter: invert(1) hue-rotate(180deg); }` : ""}
</style></head><body>${body}</body></html>`;
}
