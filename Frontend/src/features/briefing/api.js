import { getJSON } from "../../http.js";
export const getBriefing = () =>
  getJSON(`/api/features/briefing?${new URLSearchParams({ hour: new Date().getHours(), lang: (navigator.language || "en").split("-")[0] })}`);
