import { postJSON } from "../../http.js";
const lang = () => (navigator.language || "en").split("-")[0];
export const summarizeEmail = (id) => postJSON(`/api/features/summaries/email/${id}`, { lang: lang() });
export const summarizeThread = (threadId) => postJSON(`/api/features/summaries/thread/${threadId}`, { lang: lang() });
