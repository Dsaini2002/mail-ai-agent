import { getJSON, postJSON } from "../../http.js";
export const getSuggestions = () => getJSON("/api/features/smart-memory/suggestions");
export const acceptSuggestion = (s) => postJSON("/api/features/smart-memory/accept", { email: s.email, name: s.name });
export const dismissSuggestion = (s) => postJSON("/api/features/smart-memory/dismiss", { email: s.email });
