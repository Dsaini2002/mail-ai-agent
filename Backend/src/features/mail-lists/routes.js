import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { listMessages } from "../../services/gmailMessages.js";
import { getRules } from "../../memory/memoryStore.js";
import { categorize } from "./categorize.js";
import { CATEGORIES } from "../../shared/categories.js";

const router = Router();
router.use(requireAuth);

const senderEmail = (from) => (from.match(/<([^>]+)>/)?.[1] || from).trim().toLowerCase();
const matchesSender = (from, rule) => {
  const email = senderEmail(from);
  return email === rule || email.endsWith(`@${rule}`) || email.endsWith(`.${rule}`) || from.toLowerCase().includes(rule);
};

// GET /api/features/mail-lists?max=40
router.get("/", async (req, res, next) => {
  try {
    const rules = getRules(req.session.user.email);

    // Skip hidden mail at the Gmail level when we can (fewer emails to fetch)
    const q = ["in:inbox"];
    if (rules.hiddenCategories.includes("Promotions")) q.push("-category:promotions");
    if (rules.hiddenCategories.includes("Social")) q.push("-category:social");
    for (const s of rules.hiddenSenders) q.push(`-from:${s}`);

    const { messages } = await listMessages(gmailForSession(req), {
      q: q.join(" "),
      max: Math.min(Number(req.query.max) || 40, 100),
    });

    const sorted = (await categorize(messages)).filter(
      (m) =>
        !rules.hiddenCategories.includes(m.category) &&
        !rules.hiddenSenders.some((s) => matchesSender(m.from, s))
    );

    const lists = CATEGORIES.map((name) => ({
      name,
      emails: sorted.filter((m) => m.category === name).map(({ labelIds, ...m }) => m),
    })).filter((l) => l.emails.length);

    res.json({ lists, total: sorted.length, hidden: rules });
  } catch (err) {
    next(err);
  }
});

export default router;
