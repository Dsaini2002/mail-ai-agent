import { header } from "../../services/gmailMessages.js";
import { senderEmail } from "../../shared/senders.js";

// Emails you sent 3–14 days ago that nobody has replied to yet
export async function findFollowUps(gmail, userEmail) {
  const { data } = await gmail.users.messages.list({ userId: "me", q: "in:sent newer_than:14d older_than:3d", maxResults: 40 });
  const threadIds = [...new Set((data.messages || []).map((m) => m.threadId))];

  const threads = await Promise.all(
    threadIds.map((id) =>
      gmail.users.threads
        .get({ userId: "me", id, format: "metadata", metadataHeaders: ["From", "To", "Subject", "Date"] })
        .then((r) => r.data)
        .catch(() => null)
    )
  );

  const me = userEmail.toLowerCase();
  const out = [];
  for (const t of threads.filter(Boolean)) {
    const last = t.messages[t.messages.length - 1];
    const h = last.payload.headers;
    const from = senderEmail(header(h, "From"));
    if (from !== me) continue; // someone already replied
    const to = header(h, "To");
    if (!to || /no-?reply|noreply|donotreply/i.test(to) || senderEmail(to) === me) continue;
    const date = new Date(Number(last.internalDate));
    out.push({
      messageId: last.id,
      threadId: t.id,
      to,
      subject: header(h, "Subject"),
      date: date.toISOString(),
      daysAgo: Math.floor((Date.now() - date) / 86400000),
      snippet: last.snippet,
    });
  }
  return out.sort((a, b) => b.daysAgo - a.daysAgo);
}
