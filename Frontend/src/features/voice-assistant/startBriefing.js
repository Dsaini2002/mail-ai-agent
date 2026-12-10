import { getBriefing } from "../briefing/api.js";

const KEY = "pip-start-briefing";
const FRESH_MS = 30 * 60 * 1000; // reuse for 30 minutes (refreshing the page won't call Gemini again)

// Important emails from the last 24 hours, for Pip's welcome when the app opens
export async function getStartBriefing() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (saved && Date.now() - saved.at < FRESH_MS) return saved.data;
  } catch {}
  const data = await getBriefing();
  try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data })); } catch {}
  return data;
}

// Memory changed (e.g. "don't show promotions"): fetch the list again next time
export const clearStartBriefing = () => { try { sessionStorage.removeItem(KEY); } catch {} };
