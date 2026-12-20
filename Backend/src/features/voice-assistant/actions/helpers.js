// Small helpers shared by the action files.

// The user's own words must contain "send" (in any of these forms) and no "don't / not / mat / nahi".
// This is checked in code, not by the AI, so a misheard or vague sentence can't trigger sending.
const SEND_WORDS = /\b(send|sent)\b|bhej|bhejo|भेज|भेजो|envía|enviar|envoie|envoyer|senden|schick/i;
const NEGATION = /\b(don'?t|do not|not|never|no|wait|stop|cancel|mat|nahi|nahin|na)\b|मत|नहीं|ना\b/i;
export const clearlySaidSend = (text) => SEND_WORDS.test(text) && !NEGATION.test(text);

// "the second one" -> that email; otherwise the open email, otherwise the first search result
export const pick = (ctx, n) => (n > 0 ? ctx.lastEmails?.[n - 1] : ctx.openEmail || ctx.lastEmails?.[0]);

// "Priya Shah <priya@acme.com>" -> "Priya Shah"
export const niceName = (from = "") => from.replace(/<[^>]+>/, "").replace(/"/g, "").trim();