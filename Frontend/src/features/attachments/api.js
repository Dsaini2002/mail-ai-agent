import { getJSON } from "../../http.js";
export const findFiles = (q) => getJSON(`/api/features/attachments/search?${new URLSearchParams({ q })}`);
export const downloadUrl = (f) => `/api/features/attachments/download/${f.messageId}/${encodeURIComponent(f.attachmentId)}?${new URLSearchParams({ name: f.filename })}`;
