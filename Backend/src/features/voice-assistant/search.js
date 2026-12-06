import { listMessages } from "../../services/gmailMessages.js";
import { getRules } from "../../memory/memoryStore.js";
import { matchesSender } from "../../shared/senders.js";
import { categorize } from "../mail-lists/categorize.js";

// Search Gmail for a plan { gmailQuery, category, max }, following memory rules
export async function searchEmails(gmail, userEmail, { gmailQuery = "", category = "", max = 20 }) {
  const rules = getRules(userEmail);
  const exclude = [];
  for (const c of ["Promotions", "Social"]) {
    if (rules.hiddenCategories.includes(c) && category !== c) exclude.push(`-category:${c.toLowerCase()}`);
  }
  for (const s of rules.hiddenSenders) exclude.push(`-from:${s}`);
  const withRules = (q) => [q, ...exclude].filter(Boolean).join(" ");

  const queries = [withRules(gmailQuery || (category ? "" : "in:inbox"))];
  if (category) queries.push(withRules("in:inbox"));
  const results = await Promise.all(queries.map((q) => listMessages(gmail, { q, max: 50 })));

  const seen = new Set();
  let emails = results
    .flatMap((r) => r.messages)
    .filter((m) => !seen.has(m.id) && seen.add(m.id))
    .filter((m) => !rules.hiddenSenders.some((s) => matchesSender(m.from, s)));

  if (category) {
    emails = (await categorize(emails)).filter((m) => m.category === category);
  } else if (rules.hiddenCategories.some((c) => c !== "Promotions" && c !== "Social")) {
    emails = (await categorize(emails)).filter((m) => !rules.hiddenCategories.includes(m.category));
  }

  return emails
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, Math.min(max || 20, 50))
    .map(({ labelIds, ...m }) => m);
}
