import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { gmailForSession } from "../../services/google.js";
import { listMessages, getMessageFull } from "../../services/gmailMessages.js";
import { getRules } from "../../memory/memoryStore.js";
import { categorize } from "../mail-lists/categorize.js";

const router = Router();
router.use(requireAuth);

const senderEmail = (from) => (from.match(/<([^>]+)>/)?.[1] || from).trim().toLowerCase();
const matchesSender = (from, rule) => {
  const email = senderEmail(from);
  return email === rule || email.endsWith(`@${rule}`) || email.endsWith(`.${rule}`) || from.toLowerCase().includes(rule);
};

// GET /api/features/inbox?q=&pageToken=   ->  one page (50) of the inbox, memory rules applied
router.get("/", async (req, res, next) => {
  try {
    const gmail = gmailForSession(req);
    const rules = getRules(req.session.user.email);

    const q = ["in:inbox"];
    if (req.query.q) q.push(String(req.query.q).slice(0, 300));
    if (rules.hiddenCategories.includes("Promotions")) q.push("-category:promotions");
    if (rules.hiddenCategories.includes("Social")) q.push("-category:social");
    for (const s of rules.hiddenSenders) q.push(`-from:${s}`);

    const [{ messages, nextPageToken }, label] = await Promise.all([
      listMessages(gmail, { q: q.join(" "), max: 50, pageToken: req.query.pageToken }),
      req.query.pageToken ? null : gmail.users.labels.get({ userId: "me", id: "INBOX" }),
    ]);

    let list = messages.filter((m) => !rules.hiddenSenders.some((s) => matchesSender(m.from, s)));

    // Other hidden categories (e.g. "Interview") need Gemini to know which emails they are
    const needsAi = rules.hiddenCategories.some((c) => c !== "Promotions" && c !== "Social");
    if (needsAi && list.length) {
      list = (await categorize(list)).filter((m) => !rules.hiddenCategories.includes(m.category));
    }

    res.json({
      messages: list.map(({ labelIds, ...m }) => ({ ...m, starred: labelIds.includes("STARRED") })),
      nextPageToken,
      total: label?.data.messagesTotal ?? null,
      unread: label?.data.messagesUnread ?? null,
      hidden: rules,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/features/inbox/:id  ->  full email (and mark it as read, like Gmail does)
router.get("/:id", async (req, res, next) => {
  try {
    const gmail = gmailForSession(req);
    const email = await getMessageFull(gmail, req.params.id);
    if (email.labelIds.includes("UNREAD")) {
      gmail.users.messages
        .modify({ userId: "me", id: email.id, requestBody: { removeLabelIds: ["UNREAD"] } })
        .catch(() => {});
    }
    const { labelIds, ...rest } = email;
    res.json(rest);
  } catch (err) {
    next(err);
  }
});

export default router;
