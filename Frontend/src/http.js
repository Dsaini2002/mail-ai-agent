// Small fetch helpers shared by every feature's api.js
async function handle(res) {
  const type = res.headers.get("content-type") || "";
  const data = type.includes("application/json") ? await res.json() : null;
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}
export const getJSON = (url) => fetch(url, { credentials: "include" }).then(handle);
const send = (method) => (url, body) =>
  fetch(url, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).then(handle);
export const postJSON = send("POST");
export const putJSON = send("PUT");
export const patchJSON = send("PATCH");
export const deleteJSON = (url) => fetch(url, { method: "DELETE", credentials: "include" }).then(handle);

export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
