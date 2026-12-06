import { getJSON, postJSON } from "../../http.js";
export const getCandidates = () => getJSON("/api/features/unsubscribe/candidates");
export const unsubscribe = (email) => postJSON("/api/features/unsubscribe/unsubscribe", { email });
export const archiveSender = (email) => postJSON("/api/features/unsubscribe/archive", { email });
export const hideSender = (email, name) => postJSON("/api/features/smart-memory/accept", { email, name });
