import { getJSON, putJSON, deleteJSON } from "../../http.js";
export const getKeys = () => getJSON("/api/keys");
export const changeKey = (name, value) => putJSON(`/api/keys/${name}`, { value });
export const removeKey = (name) => deleteJSON(`/api/keys/${name}`);
