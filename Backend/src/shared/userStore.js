import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Small JSON store: one file per user per collection.
// Backend/data/<collection>/<email>.json   (swap for a real database before going worldwide)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..", "..", "data");

const safe = (email) => email.toLowerCase().replace(/[^a-z0-9@._-]/g, "_");

export function createUserStore(collection, defaults) {
  const dir = path.join(ROOT, collection);
  fs.mkdirSync(dir, { recursive: true });
  const fileFor = (email) => path.join(dir, `${safe(email)}.json`);

  return {
    load(email) {
      try {
        return { ...structuredClone(defaults), ...JSON.parse(fs.readFileSync(fileFor(email), "utf8")) };
      } catch {
        return { user: email, ...structuredClone(defaults) };
      }
    },
    save(email, data) {
      const file = fileFor(email);
      fs.writeFileSync(`${file}.tmp`, JSON.stringify({ ...data, user: email }, null, 2));
      fs.renameSync(`${file}.tmp`, file);
      return data;
    },
    update(email, fn) {
      const data = this.load(email);
      const result = fn(data);
      this.save(email, data);
      return result;
    },
    // every user's file (used by the reminder checker)
    users() {
      return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
    },
  };
}
