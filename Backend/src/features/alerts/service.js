import { createUserStore } from "../../shared/userStore.js";
import { listMessages } from "../../services/gmailMessages.js";
import { getRules } from "../../memory/memoryStore.js";
import { getSettings, isSensitive } from "../privacy/service.js";
import { scoreImportance } from "./importance.js";

const store = createUserStore("alerts", { seenIds: [], history: [] });

// New important emails since the last check (the website asks every 2 minutes)
export async function checkAlerts(gmail, userEmail) {
  if (!getSettings(userEmail).alerts) return [];
  const rules = getRules(userEmail);
  const { messages } = await listMessages(gmail, { q: "in:inbox newer_than:1d -category:promotions -category:social", max: 25 });

  const state = store.load(userEmail);
  const firstRun = state.seenIds.length === 0;
  const fresh = messages.filter((m) => !state.seenIds.includes(m.id));
  state.seenIds = [...messages.map((m) => m.id), ...state.seenIds].slice(0, 300);

  let alerts = [];
  if (fresh.length && !firstRun) {
    const scored = await scoreImportance(fresh, rules.preferences);
    alerts = scored
      .filter((m) => m.importance.important)
      .map((m) => ({
        id: m.id,
        threadId: m.threadId,
        from: m.from,
        subject: m.subject,
        short: isSensitive(m) ? "a security or account message" : m.importance.short,
        reason: m.importance.reason,
        at: new Date().toISOString(),
      }));
    state.history = [...alerts, ...state.history].slice(0, 50);
  }
  store.save(userEmail, state);
  return alerts;
}

export const alertHistory = (userEmail) => store.load(userEmail).history;
