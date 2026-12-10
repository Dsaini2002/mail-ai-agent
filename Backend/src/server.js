import "dotenv/config";
import express from "express";
import session from "express-session";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./routes/auth.js";
import gmailRoutes from "./routes/gmail.js";
import voiceRoutes from "./routes/voice.js";
import setupRoutes from "./routes/setup.js";
import keyRoutes from "./routes/keys.js";
import voiceSettingsRoutes from "./routes/voiceSettings.js";
import memoryRoutes from "./memory/memoryRoutes.js";
import featureRoutes from "./features/index.js";
import { config } from "./config.js";
import { FileSessionStore } from "./shared/fileSessionStore.js";
import { attachLiveTranscribe } from "./services/liveTranscribe.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = config.port;
const isProd = process.env.NODE_ENV === "production";

if (isProd) app.set("trust proxy", 1);

app.use(express.json({ limit: "1mb" }));
app.use(
  session({
    store: new FileSessionStore(path.join(__dirname, "..", "data", "sessions")), // sign-ins survive restarts
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax", secure: isProd, maxAge: 7 * 24 * 60 * 60 * 1000 },
  })
);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/setup", setupRoutes);
app.use("/api/keys", keyRoutes);
app.use("/api/voice-settings", voiceSettingsRoutes);
app.use("/auth", authRoutes);
app.use("/api/gmail", gmailRoutes);
app.use("/api/voice", voiceRoutes);
app.use("/api/memory", memoryRoutes);
app.use("/api/features", featureRoutes);

// Production: serve the built React app
const dist = path.join(__dirname, "..", "..", "frontend", "dist");
app.use(express.static(dist));
app.get(/^\/(?!api|auth).*/, (req, res) => res.sendFile(path.join(dist, "index.html")));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Server error", ...(err.code && { code: err.code }), ...(err.resetAt && { resetAt: err.resetAt }) });
});

const server = app.listen(PORT, () => console.log(`Backend running at http://localhost:${PORT}`));
attachLiveTranscribe(server); // live speech-to-text over WebSocket
