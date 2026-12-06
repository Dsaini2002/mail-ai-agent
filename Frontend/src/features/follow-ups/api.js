import { getJSON, postJSON } from "../../http.js";
export const getFollowUps = () => getJSON("/api/features/follow-ups");
export const draftFollowUp = (messageId, instruction) => postJSON(`/api/features/follow-ups/draft/${messageId}`, instruction ? { instruction } : {});
