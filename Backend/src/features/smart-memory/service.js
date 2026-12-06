import { createUserStore } from "../../shared/userStore.js";
import { senderStats } from "../../shared/senderStats.js";
import { getRules, addMemory } from "../../memory/memoryStore.js";

const store = createUserStore("smart-memory", { dismissed: [] });

// Pip notices senders you never open and suggests hiding them
export async function getSuggestions(gmail, userEmail) {
  const rules = getRules(userEmail);
  const { dismissed } = store.load(userEmail);
  const stats = await senderStats(gmail, { days: 60, scan: 250 });
  return stats
    .filter((s) => s.total >= 4 && s.unread === s.total)
    .filter((s) => !dismissed.includes(s.email) && !rules.hiddenSenders.includes(s.email))
    .slice(0, 10)
    .map((s) => ({
      email: s.email,
      name: s.name,
      total: s.total,
      message: `You haven't opened any of the ${s.total} emails from ${s.name} in the last 2 months. Should I hide them?`,
    }));
}

export function acceptSuggestion(userEmail, { email, name }) {
  return addMemory(userEmail, {
    text: `(Suggested by Pip) Hide emails from ${name || email}`,
    type: "hide_sender",
    value: email.toLowerCase(),
    summary: `Hide emails from ${name || email}`,
  });
}

export function dismissSuggestion(userEmail, email) {
  store.update(userEmail, (s) => { if (!s.dismissed.includes(email)) s.dismissed.push(email); });
  return { ok: true };
}
