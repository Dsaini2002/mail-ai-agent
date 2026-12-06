import { generateJson } from "../../services/gemini.js";
import { getMessageForReply, sendEmail } from "../../services/gmailThreads.js";
import { senderEmail } from "../../shared/senders.js";

const SCHEMA = {
  type: "object",
  properties: { subject: { type: "string" }, body: { type: "string" } },
  required: ["subject", "body"],
};

// Draft a reply to an email from a short spoken instruction ("yes, Monday 11 works")
export async function draftReply(gmail, { messageId, instruction, userName = "" }) {
  const orig = await getMessageForReply(gmail, messageId);
  const iSentIt = orig.labelIds.includes("SENT");
  const to = iSentIt ? orig.to : orig.replyTo || orig.from;

  const out = await generateJson(
    `Write an email reply for the user${userName ? ` (${userName})` : ""}.
What the user wants to say (may be English, Hindi or Hinglish): """${instruction}"""
Write the reply in the same language as the original email, unless the user asks for another language.
Polite, natural, concise. Include a greeting and sign off with the user's first name if known. No placeholders like [Name].
Subject: keep the original subject with "Re: " in front.

Original email from ${orig.from}, subject "${orig.subject}":
"""${orig.text.slice(0, 4000)}"""`,
    SCHEMA
  );

  return {
    to,
    toEmail: senderEmail(to),
    subject: out.subject || `Re: ${orig.subject}`,
    body: out.body,
    threadId: orig.threadId,
    inReplyTo: orig.messageId,
    references: orig.references,
    replyingTo: { id: orig.id, from: orig.from, subject: orig.subject },
  };
}

// Draft a brand-new email ("email my landlord that rent is paid")
export async function draftNew({ to, instruction, userName = "" }) {
  const out = await generateJson(
    `Write a short, polite email for the user${userName ? ` (${userName})` : ""} to ${to || "the recipient"}.
What it should say: """${instruction}"""
Use the language the user used. No placeholders like [Name].`,
    SCHEMA
  );
  return { to, subject: out.subject, body: out.body };
}

export async function sendDraft(gmail, draft) {
  if (!draft?.to || !draft?.body) throw Object.assign(new Error("Draft needs 'to' and 'body'"), { status: 400 });
  return sendEmail(gmail, draft);
}
