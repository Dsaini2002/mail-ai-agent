import { postJSON } from "../../http.js";
export const draftReply = (messageId, instruction) => postJSON("/api/features/reply/draft", { messageId, instruction });
export const draftNewEmail = (to, instruction) => postJSON("/api/features/reply/draft", { to, instruction });
export const sendDraft = (draft) => postJSON("/api/features/reply/send", { draft });
