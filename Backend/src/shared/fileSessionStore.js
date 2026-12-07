import fs from "fs";
import path from "path";
import session from "express-session";

// Keeps sign-ins in files (Backend/data/sessions/) so restarting the backend
// doesn't sign everyone out. For a worldwide launch, swap this for Redis or a database.
export class FileSessionStore extends session.Store {
  constructor(dir) {
    super();
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    setInterval(() => this.cleanup(), 60 * 60 * 1000).unref(); // remove expired sign-ins hourly
  }

  file(sid) {
    return path.join(this.dir, `${String(sid).replace(/[^\w-]/g, "_")}.json`);
  }

  get(sid, cb) {
    fs.readFile(this.file(sid), "utf8", (err, data) => {
      if (err) return cb(null, null);
      try {
        const sess = JSON.parse(data);
        if (sess.cookie?.expires && new Date(sess.cookie.expires) < new Date()) return this.destroy(sid, () => cb(null, null));
        cb(null, sess);
      } catch {
        cb(null, null);
      }
    });
  }

  set(sid, sess, cb) {
    const file = this.file(sid);
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFile(tmp, JSON.stringify(sess), { mode: 0o600 }, (err) => {
      if (err) return cb?.(err);
      fs.rename(tmp, file, (e) => cb?.(e || null));
    });
  }

  touch(sid, sess, cb) {
    this.set(sid, sess, cb);
  }

  destroy(sid, cb) {
    fs.rm(this.file(sid), { force: true }, () => cb?.(null));
  }

  cleanup() {
    for (const f of fs.readdirSync(this.dir)) {
      if (!f.endsWith(".json")) continue;
      try {
        const s = JSON.parse(fs.readFileSync(path.join(this.dir, f), "utf8"));
        if (s.cookie?.expires && new Date(s.cookie.expires) < new Date()) fs.rmSync(path.join(this.dir, f), { force: true });
      } catch {}
    }
  }
}
