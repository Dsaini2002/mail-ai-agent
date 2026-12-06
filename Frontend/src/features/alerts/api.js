import { getJSON } from "../../http.js";
export const checkAlerts = () => getJSON("/api/features/alerts/check");
export const alertHistory = () => getJSON("/api/features/alerts/history");
