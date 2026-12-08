// Small fetch helpers shared by every feature's api.js
// Read a response safely (an empty or non-JSON answer won't crash) and turn errors into clear messages
export async function readResponse(res) {
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event("auth-expired")); // sign-in ended -> show "Sign in" again
    const msg =
      data?.error ||
      (res.status >= 502 || res.status === 500 && !text ? "Can't reach the backend right now. Is it running? Try again in a moment." : `Request failed (${res.status})`);
    const err = new Error(msg);
    err.status = res.status;
    if (data?.code) err.code = data.code;
    throw err;
  }
  return data;
}
const handle = readResponse;
export const getJSON = (url) => fetch(url, { credentials: "include" }).then(handle);
const send = (method) => (url, body) =>
  fetch(url, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).then(handle);
export const postJSON = send("POST");
export const putJSON = send("PUT");
export const patchJSON = send("PATCH");
export const deleteJSON = (url) => fetch(url, { method: "DELETE", credentials: "include" }).then(handle);

export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
