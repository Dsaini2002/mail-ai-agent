// Browser notifications (shown even when the tab is in the background, while the site is open)
export const canNotify = () => typeof Notification !== "undefined";
export const notifyPermission = () => (canNotify() ? Notification.permission : "unsupported");
export const askNotifyPermission = () => (canNotify() ? Notification.requestPermission() : Promise.resolve("unsupported"));
export function browserNotify(title, body, onClick) {
  if (!canNotify() || Notification.permission !== "granted") return;
  const n = new Notification(title, { body, icon: "/favicon.ico", tag: title + body });
  n.onclick = () => { window.focus(); onClick?.(); n.close(); };
}
