// Shared Gmail helpers used by routes and features
export const header = (headers, name) =>
  headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || "";

// List messages with basic details (from, subject, snippet, labels)
export async function listMessages(gmail, { q = "", max = 10, pageToken } = {}) {
  const { data } = await gmail.users.messages.list({
    userId: "me",
    q,
    maxResults: Math.min(Number(max) || 10, 100),
    pageToken,
  });

  const messages = await Promise.all(
    (data.messages || []).map(async ({ id }) => {
      const { data: m } = await gmail.users.messages.get({
        userId: "me",
        id,
        format: "metadata",
        metadataHeaders: ["From", "To", "Subject", "Date"],
      });
      const h = m.payload.headers;
      return {
        id: m.id,
        threadId: m.threadId,
        from: header(h, "From"),
        to: header(h, "To"),
        subject: header(h, "Subject"),
        date: header(h, "Date"),
        snippet: m.snippet,
        labelIds: m.labelIds || [],
        unread: m.labelIds?.includes("UNREAD") || false,
      };
    })
  );

  return { messages, nextPageToken: data.nextPageToken || null };
}

function decode(data) {
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

// Walk the MIME tree and collect text, html and attachment names
function walk(part, out) {
  if (!part) return out;
  const type = part.mimeType || "";
  if (part.filename) {
    out.attachments.push({ name: part.filename, size: part.body?.size || 0 });
  } else if (type === "text/plain" && part.body?.data && !out.text) {
    out.text = decode(part.body.data);
  } else if (type === "text/html" && part.body?.data && !out.html) {
    out.html = decode(part.body.data);
  }
  for (const p of part.parts || []) walk(p, out);
  return out;
}

// One full email: headers, text, html, attachments
export async function getMessageFull(gmail, id) {
  const { data: m } = await gmail.users.messages.get({ userId: "me", id, format: "full" });
  const h = m.payload.headers;
  const body = walk(m.payload, { text: "", html: "", attachments: [] });
  return {
    id: m.id,
    threadId: m.threadId,
    from: header(h, "From"),
    to: header(h, "To"),
    cc: header(h, "Cc"),
    subject: header(h, "Subject"),
    date: header(h, "Date"),
    labelIds: m.labelIds || [],
    ...body,
  };
}
