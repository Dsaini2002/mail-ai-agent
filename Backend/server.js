import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Health check for the API
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Serve the frontend
app.use(express.static(path.join(__dirname, "..", "frontend")));

app.listen(PORT, () => {
  console.log(`Gmail AI Agent running at http://localhost:${PORT}`);
});
