import { senderEmail } from "./senders.js";

// Group recent inbox mail by sender: how many, how many never opened, unsubscribe info.
// Used by the Unsubscribe helper and by Smart Memory suggestions.
export async function senderStats(gmail, { days = 60, scan = 300 } = {}) {
  const ids = [];
  let pageToken;
  while (ids.length < scan) {
    const { data } = await gmail.users.messages.list({
      userId: "me",
      q: `in:inbox newer_than:${days}d`,
      maxResults: Math.min(100, scan - ids.length),
      pageToken,
    });
    ids.push(...(data.messages || []).map((m) => m.id));
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  const metas = [];
  for (let i = 0; i < ids.length; i += 25) {
    const chunk = await Promise.all(
      ids.slice(i, i + 25).map((id) =>
        gmail.users.messages
          .get({ userId: "me", id, format: "metadata", metadataHeaders: ["From", "Subject", "List-Unsubscribe", "List-Unsubscribe-Post"] })
          .then((r) => r.data)
          .catch(() => null)
      )
    );
    metas.push(...chunk.filter(Boolean));
  }

  const bySender = new Map();
  for (const m of metas) {
    const h = m.payload.headers;
    const get = (n) => h.find((x) => x.name.toLowerCase() === n.toLowerCase())?.value || "";
    const from = get("From");
    const email = senderEmail(from);
    if (!bySender.has(email)) {
      bySender.set(email, { email, name: from.replace(/<[^>]+>/, "").replace(/"/g, "").trim() || email, total: 0, unread: 0, unsubscribe: "", oneClick: false, lastSubject: "" });
    }
    const s = bySender.get(email);
    s.total++;
    if (m.labelIds?.includes("UNREAD")) s.unread++;
    if (!s.lastSubject) s.lastSubject = get("Subject");
    const lu = get("List-Unsubscribe");
    if (lu && !s.unsubscribe) {
      s.unsubscribe = lu;
      s.oneClick = /One-Click/i.test(get("List-Unsubscribe-Post"));
    }
  }
  return [...bySender.values()].sort((a, b) => b.total - a.total);
}
