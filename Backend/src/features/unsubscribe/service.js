import dns from "dns/promises";
import net from "net";
import { senderStats } from "../../shared/senderStats.js";
import { sendEmail } from "../../services/gmailThreads.js";

// Newsletters / bulk senders the user rarely opens
export async function findCandidates(gmail) {
  const stats = await senderStats(gmail, { days: 60, scan: 300 });
  return stats
    .filter((s) => s.total >= 3 && (s.unsubscribe || s.unread / s.total >= 0.8))
    .map((s) => ({ ...s, openRate: Math.round(((s.total - s.unread) / s.total) * 100), canUnsubscribe: Boolean(s.unsubscribe) }))
    .sort((a, b) => a.openRate - b.openRate || b.total - a.total)
    .slice(0, 40);
}

// Move every inbox email from a sender to the archive (not deleted, still searchable)
export async function archiveSender(gmail, email) {
  const ids = [];
  let pageToken;
  do {
    const { data } = await gmail.users.messages.list({ userId: "me", q: `in:inbox from:${email}`, maxResults: 500, pageToken });
    ids.push(...(data.messages || []).map((m) => m.id));
    pageToken = data.nextPageToken;
  } while (pageToken && ids.length < 2000);
  for (let i = 0; i < ids.length; i += 1000) {
    await gmail.users.messages.batchModify({ userId: "me", requestBody: { ids: ids.slice(i, i + 1000), removeLabelIds: ["INBOX"] } });
  }
  return { archived: ids.length };
}

async function isPublicHost(hostname) {
  try {
    const { address } = await dns.lookup(hostname);
    if (net.isIPv4(address)) {
      const [a, b] = address.split(".").map(Number);
      return !(a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254));
    }
    return !(address === "::1" || address.startsWith("fc") || address.startsWith("fd") || address.startsWith("fe80"));
  } catch {
    return false;
  }
}

// Unsubscribe using the sender's official List-Unsubscribe header
export async function unsubscribe(gmail, email) {
  const { data } = await gmail.users.messages.list({ userId: "me", q: `from:${email}`, maxResults: 1 });
  const id = data.messages?.[0]?.id;
  if (!id) return { ok: false, message: "No emails from this sender" };
  const { data: m } = await gmail.users.messages.get({ userId: "me", id, format: "metadata", metadataHeaders: ["List-Unsubscribe", "List-Unsubscribe-Post"] });
  const get = (n) => m.payload.headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || "";
  const links = [...get("List-Unsubscribe").matchAll(/<([^>]+)>/g)].map((x) => x[1]);
  const https = links.find((l) => l.startsWith("https://"));
  const mailto = links.find((l) => l.startsWith("mailto:"));

  // 1. One-click unsubscribe (RFC 8058)
  if (https && /One-Click/i.test(get("List-Unsubscribe-Post"))) {
    const url = new URL(https);
    if (await isPublicHost(url.hostname)) {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "List-Unsubscribe=One-Click",
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (r && r.status < 400) return { ok: true, method: "one-click", message: "Unsubscribed" };
    }
  }
  // 2. Unsubscribe by email
  if (mailto) {
    const u = new URL(mailto);
    await sendEmail(gmail, { to: decodeURIComponent(u.pathname), subject: u.searchParams.get("subject") || "unsubscribe", body: u.searchParams.get("body") || "unsubscribe" });
    return { ok: true, method: "email", message: "Unsubscribe request sent" };
  }
  // 3. The user has to open the sender's page
  if (https) return { ok: false, method: "link", url: https, message: "Open this page to finish unsubscribing" };
  return { ok: false, message: "This sender doesn't offer an unsubscribe option. You can archive or hide them instead." };
}
