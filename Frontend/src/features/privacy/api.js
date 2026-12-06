import { getJSON, putJSON } from "../../http.js";
export const getSettings = () => getJSON("/api/features/privacy/settings");
export const saveSettings = (patch) => putJSON("/api/features/privacy/settings", patch);
export const canReadAloud = (id) => getJSON(`/api/features/privacy/check/${id}`);
