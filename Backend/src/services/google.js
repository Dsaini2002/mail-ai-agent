import { google } from "googleapis";
import { config } from "../config.js";

export const SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.modify", // read, label, send
];

export function createOAuthClient() {
  return new google.auth.OAuth2(
    config.googleClientId,
    config.googleClientSecret,
    config.googleRedirectUri
  );
}

// Gmail client for the logged-in user (tokens kept in their session)
export function gmailForSession(req) {
  const client = createOAuthClient();
  client.setCredentials(req.session.tokens);
  client.on("tokens", (t) => {
    req.session.tokens = { ...req.session.tokens, ...t };
  });
  return google.gmail({ version: "v1", auth: client });
}
