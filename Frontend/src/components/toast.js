// Tiny toast bus: any feature can call showToast({...}); <Toasts/> renders them
const listeners = new Set();
let nextId = 1;
export function showToast(toast) {
  const t = { id: nextId++, ...toast };
  listeners.forEach((fn) => fn(t));
  return t.id;
}
export const onToast = (fn) => (listeners.add(fn), () => listeners.delete(fn));
