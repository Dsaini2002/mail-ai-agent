import { getJSON } from "../../http.js";
export const scanInbox = () => getJSON("/api/features/safety/scan");
export const checkEmail = (id) => getJSON(`/api/features/safety/check/${id}`);
