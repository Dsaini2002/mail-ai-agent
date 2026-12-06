import { generateJson } from "../../services/gemini.js";
import { CATEGORIES } from "../../shared/categories.js";

const cache = new Map(); // messageId -> category (so each email is sorted by Gemini only once)

const SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      category: { type: "string", enum: CATEGORIES },
    },
    required: ["id", "category"],
  },
};

// Fallback if Gemini fails: use Gmail's own tabs
function fromGmailLabels(m) {
  if (m.labelIds.includes("CATEGORY_PROMOTIONS")) return "Promotions";
  if (m.labelIds.includes("CATEGORY_SOCIAL")) return "Social";
  if (m.labelIds.includes("CATEGORY_UPDATES")) return "Updates";
  return "Other";
}

export async function categorize(messages) {
  const todo = messages.filter((m) => !cache.has(m.id));

  if (todo.length) {
    try {
      const input = todo.map((m) => ({
        id: m.id,
        from: m.from,
        subject: m.subject,
        snippet: (m.snippet || "").slice(0, 200),
        gmailTabs: m.labelIds.filter((l) => l.startsWith("CATEGORY_")),
      }));
      const result = await generateJson(
        `Sort each email into exactly one category: ${CATEGORIES.join(", ")}.
- Interview: interview invites, scheduling, interview results
- Job: job applications, recruiters, job alerts, offers
- Personal: friends and family, personal conversations
- Work: colleagues, projects, meetings
- Finance: banks, payments, bills, invoices, salary, tax
- Travel: tickets, bookings, hotels, flights, trains
- Shopping: orders, deliveries, receipts
- Social: social networks and community notifications
- Promotions: marketing, offers, discounts, newsletters
- Updates: account alerts, security, service notices
- Other: anything else
Return one entry for every email id.

Emails:
${JSON.stringify(input)}`,
        SCHEMA
      );
      for (const r of result) cache.set(r.id, r.category);
    } catch (err) {
      console.error("Categorize failed, using Gmail tabs:", err.message);
    }
  }

  return messages.map((m) => ({ ...m, category: cache.get(m.id) || fromGmailLabels(m) }));
}
