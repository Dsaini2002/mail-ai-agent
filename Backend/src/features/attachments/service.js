import { generateJson } from "../../services/gemini.js";
import { header } from "../../services/gmailMessages.js";

const SCHEMA = {
  type: "object",
  properties: { gmailQuery: { type: "string" } },
  required: ["gmailQuery"],
};

function collectFiles(part, out = []) {
  if (!part) return out;
  if (part.filename && part.body?.attachmentId) {
    out.push({ filename: part.filename, mimeType: part.mimeType, size: part.body.size || 0, attachmentId: part.body.attachmentId });
  }
  for (const p of part.parts || []) collectFiles(p, out);
  return out;
}

// "Find the PDF my landlord sent last month" -> files
export async function findAttachments(gmail, text) {
  const today = new Date().toISOString().slice(0, 10);
  let q = "has:attachment";
  if (text?.trim()) {
    try {
      const out = await generateJson(
        `Today is ${today}. Turn this request into a Gmail search query for emails WITH attachments.
Always include has:attachment. Use filename:pdf / filename:jpg / filename:xlsx etc. for file types,
from:<name or domain> for people/companies (e.g. landlord -> try words like "landlord OR rent"), newer_than / after:YYYY/MM/DD before:YYYY/MM/DD for dates,
and plain keywords for topics. Request (any language): """${text}"""`,
        SCHEMA
      );
      if (out.gmailQuery) q = out.gmailQuery.includes("has:attachment") ? out.gmailQuery : `has:attachment ${out.gmailQuery}`;
    } catch (err) {
      console.error("Attachment query failed:", err.message);
      q = `has:attachment ${text}`;
    }
  }

  const { data } = await gmail.users.messages.list({ userId: "me", q, maxResults: 20 });
  const messages = await Promise.all(
    (data.messages || []).map((m) => gmail.users.messages.get({ userId: "me", id: m.id, format: "full" }).then((r) => r.data))
  );

  const files = [];
  for (const m of messages) {
    const h = m.payload.headers;
    for (const f of collectFiles(m.payload)) {
      if (/^image\/(png|gif)$/.test(f.mimeType) && f.size < 15000) continue; // skip tiny logos
      files.push({ ...f, messageId: m.id, threadId: m.threadId, from: header(h, "From"), subject: header(h, "Subject"), date: header(h, "Date") });
    }
  }
  return { query: q, files };
}

export async function downloadAttachment(gmail, messageId, attachmentId) {
  const { data } = await gmail.users.messages.attachments.get({ userId: "me", messageId, id: attachmentId });
  return Buffer.from(data.data, "base64url");
}
