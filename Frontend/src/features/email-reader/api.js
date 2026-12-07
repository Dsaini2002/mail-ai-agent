import { getJSON } from "../../http.js";

// Full email (the backend also marks it as read, like Gmail)
export const getEmail = (id) => getJSON(`/api/features/inbox/${id}`);
