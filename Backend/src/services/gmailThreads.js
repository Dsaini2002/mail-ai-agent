import { header } from "./gmailMessages.js";

function decode(data) {
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function textOf(part) {
  if (!part) return "";
  if (part.mimeType === "text/plain" && part.body?.data) return decode(part.body.data);
  let html = "";
  for (const p of part.parts || []) {
    const t = textOf(p);
    if (p.mimeType === "text/plain" && t) return t;
    if (t && !html) html = t;
  }
  if (!html && part.mimeType === "text/html" && part.body?.data) html = decode(part.body.data);
  return html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+\n/g, "\n");
}

// Remove quoted older replies ("On Mon, X wrote:" and lines starting with ">")
export function stripQuoted(text) {
  const cut = text.search(/\n\s*On .{5,120}wrote:\s*\n|\n-{2,}\s*Original Message/i);
  return (cut > 0 ? text.slice(0, cut) : text)
    .split("\n")
    .filter((l) => !l.trim().startsWith(">"))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// One message with the headers needed for replying in the same thread
export async function getMessageForReply(gmail, id) {
  const { data: m } = await gmail.users.messages.get({ userId: "me", id, format: "full" });
  const h = m.payload.headers;
  return {
    id: m.id,
    threadId: m.threadId,
    from: header(h, "From"),
    replyTo: header(h, "Reply-To"),
    to: header(h, "To"),
    subject: header(h, "Subject"),
    date: header(h, "Date"),
    messageId: header(h, "Message-ID") || header(h, "Message-Id"),
    references: header(h, "References"),
    text: stripQuoted(textOf(m.payload)).slice(0, 6000),
    labelIds: m.labelIds || [],
  };
}

// Whole conversation, oldest first
export async function getThread(gmail, threadId) {
  const { data } = await gmail.users.threads.get({ userId: "me", id: threadId, format: "full" });
  return (data.messages || []).map((m) => {
    const h = m.payload.headers;
    return {
      id: m.id,
      from: header(h, "From"),
      to: header(h, "To"),
      subject: header(h, "Subject"),
      date: header(h, "Date"),
      labelIds: m.labelIds || [],
      text: stripQuoted(textOf(m.payload)).slice(0, 3000),
    };
  });
}

const encodeHeader = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);

// Send an email (optionally as a reply in an existing thread)
export async function sendEmail(gmail, { to, subject = "", body = "", threadId, inReplyTo, references }) {
  const lines = [`To: ${to}`, `Subject: ${encodeHeader(subject)}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8"];
  if (inReplyTo) lines.push(`In-Reply-To: ${inReplyTo}`, `References: ${[references, inReplyTo].filter(Boolean).join(" ")}`);
  const raw = Buffer.from([...lines, "", body].join("\r\n")).toString("base64url");
  const { data } = await gmail.users.messages.send({ userId: "me", requestBody: { raw, ...(threadId && { threadId }) } });
  return { id: data.id, threadId: data.threadId };
}
