// Does an email's "From" match a hidden-sender rule (email address or domain)?
export const senderEmail = (from) => (from.match(/<([^>]+)>/)?.[1] || from).trim().toLowerCase();

export function matchesSender(from, rule) {
  const email = senderEmail(from);
  return email === rule || email.endsWith(`@${rule}`) || email.endsWith(`.${rule}`) || from.toLowerCase().includes(rule);
}
