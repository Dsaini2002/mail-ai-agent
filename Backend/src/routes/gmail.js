import { Router } from "express";
import { gmailForSession } from "../services/google.js";
import { header, listMessages } from "../services/gmailMessages.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

router.use(requireAuth);

function decode(data) {
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

// Pull plain-text (fallback HTML) body out of a Gmail message payload
function extractBody(payload) {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) return decode(payload.body.data);
  let html = "";
  for (const part of payload.parts || []) {
    const text = extractBody(part);
    if (part.mimeType === "text/plain" && text) return text;
    if (text && !html) html = text;
  }
  if (!html && payload.mimeType === "text/html" && payload.body?.data) html = decode(payload.body.data);
  return html;
}

// GET /api/gmail/messages?q=is:unread&max=10
router.get("/messages", async (req, res, next) => {
  try {
    const { messages, nextPageToken } = await listMessages(gmailForSession(req), {
      q: req.query.q || "",
      max: Math.min(Number(req.query.max) || 10, 50),
      pageToken: req.query.pageToken,
    });
    res.json({ messages: messages.map(({ labelIds, ...m }) => m), nextPageToken });
  } catch (err) {
    next(err);
  }
});

// GET /api/gmail/messages/:id
router.get("/messages/:id", async (req, res, next) => {
  try {
    const gmail = gmailForSession(req);
    const { data: m } = await gmail.users.messages.get({ userId: "me", id: req.params.id, format: "full" });
    const h = m.payload.headers;
    res.json({
      id: m.id,
      threadId: m.threadId,
      from: header(h, "From"),
      to: header(h, "To"),
      subject: header(h, "Subject"),
      date: header(h, "Date"),
      body: extractBody(m.payload),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/gmail/send  { to, subject, body }
router.post("/send", async (req, res, next) => {
  try {
    const { to, subject = "", body = "" } = req.body || {};
    if (!to) return res.status(400).json({ error: "'to' is required" });

    const encodedSubject = `=?UTF-8?B?${Buffer.from(subject).toString("base64")}?=`;
    const raw = [
      `To: ${to}`,
      `Subject: ${encodedSubject}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "",
      body,
    ].join("\r\n");

    const gmail = gmailForSession(req);
    const { data } = await gmail.users.messages.send({
      userId: "me",
      requestBody: { raw: Buffer.from(raw).toString("base64url") },
    });
    res.json({ id: data.id, threadId: data.threadId });
  } catch (err) {
    next(err);
  }
});

export default router;
