import { Router } from "express";
import crypto from "crypto";
import { google } from "googleapis";
import { createOAuthClient, SCOPES } from "../services/google.js";
import { config, status } from "../config.js";

const router = Router();

// Step 1: send the user to Google's sign-in page
router.get("/google", (req, res) => {
  if (!status().google) return res.redirect(config.frontendUrl);
  const state = crypto.randomBytes(16).toString("hex");
  req.session.oauthState = state;
  const url = createOAuthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
    state,
  });
  res.redirect(url);
});

// Step 2: Google sends the user back here
router.get("/google/callback", async (req, res, next) => {
  try {
    if (!req.query.code || req.query.state !== req.session.oauthState) {
      return res.status(400).send("Invalid sign-in request");
    }
    delete req.session.oauthState;

    const client = createOAuthClient();
    const { tokens } = await client.getToken(req.query.code);
    client.setCredentials(tokens);
    const { data } = await google.oauth2({ version: "v2", auth: client }).userinfo.get();

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.tokens = tokens;
      req.session.user = { email: data.email, name: data.name, picture: data.picture };
      res.redirect(config.frontendUrl);
    });
  } catch (err) {
    next(err);
  }
});

router.get("/me", (req, res) => {
  res.json({ user: req.session.user || null });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

export default router;
