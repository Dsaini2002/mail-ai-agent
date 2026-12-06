import { generateJson } from "../../services/gemini.js";

const SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Short reminder title, in the user's language" },
    localDateTime: { type: "string", description: "YYYY-MM-DDTHH:mm in the user's local time" },
    allDay: { type: "boolean", description: "true if the user gave only a date" },
    note: { type: "string" },
    hasEmail: { type: "boolean", description: "true if the user wants to send an email/message to someone then" },
    emailTo: { type: "string", description: "Recipient email address if given, else empty" },
    emailInstruction: { type: "string", description: "What the email should say, else empty" },
    confirmation: { type: "string", description: "Short spoken confirmation in the user's language, e.g. 'Okay, I'll remind you on Monday, 10 December at 9 AM.'" },
  },
  required: ["title", "localDateTime", "allDay", "note", "hasEmail", "emailTo", "emailInstruction", "confirmation"],
};

// Convert local "YYYY-MM-DDTHH:mm" in an IANA time zone to a real Date
export function zonedToDate(local, timeZone) {
  const [d, t = "09:00"] = local.split("T");
  const [y, mo, da] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, da, h, mi);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(guess))
    .reduce((a, p) => ((a[p.type] = p.value), a), {});
  const asLocal = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess - (asLocal - guess));
}

// "Remind me to send the rent message to my landlord on 10 December" -> reminder
export async function parseReminder(text, timeZone = "UTC") {
  const now = new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "full", timeStyle: "short" }).format(new Date());
  const out = await generateJson(
    `Create a reminder from what the user said (English, Hindi or Hinglish).
Now it is: ${now} (time zone ${timeZone}).
If no time is given, use 09:00 and set allDay true. "tomorrow", "next Monday", "kal", "parso" etc. are relative to now.
If they want to send a message/email to someone at that time, set hasEmail and fill emailTo (only a real address if spoken) and emailInstruction.
User said: """${text}"""`,
    SCHEMA
  );
  const due = zonedToDate(out.localDateTime, timeZone);
  if (isNaN(due)) throw Object.assign(new Error("I couldn't understand the date. Try 'on 10 December at 9 AM'."), { status: 400 });
  return { ...out, dueAt: due.toISOString() };
}
