// Finds "ERR_MODULE_NOT_FOUND" problems BEFORE you start the server.
// It follows every import from src/server.js and tells you, for each missing file:
//   - which file is missing
//   - which file tried to import it
//
// Run from the Backend folder:   node check-imports.js
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { builtinModules, createRequire } from "module";

const root = path.dirname(fileURLToPath(import.meta.url));
const entry = path.join(root, "src", "server.js");
const require = createRequire(import.meta.url);

// import x from "a"; import "a"; export * from "a"; export { x } from "a"; import("a")
const IMPORT_RE = /(?:^|[\s;])(?:import|export)\s*(?:[^'"`;]*?\sfrom\s*)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

const problems = [];
const seen = new Set();
const queue = [entry];
let filesChecked = 0;

const rel = (p) => path.relative(root, p).replaceAll("\\", "/");

// A case-sensitive existence check, so a Windows folder named "Frontend" vs "frontend" is also caught
// Only the part BELOW the Backend folder is checked for letter case: the way you typed the Backend
// folder itself ("backend" or "Backend") does not matter.
function existsExact(p) {
  if (!fs.existsSync(p)) return false;
  const inside = path.relative(root, p);
  if (inside.startsWith("..") || path.isAbsolute(inside)) return true; // outside Backend: plain exists check
  const parts = inside.split(path.sep).filter(Boolean);
  let cur = root;
  for (const part of parts) {
    if (!fs.readdirSync(cur).includes(part)) return false;
    cur = path.join(cur, part);
  }
  return true;
}

while (queue.length) {
  const file = queue.pop();
  if (seen.has(file)) continue;
  seen.add(file);
  let src;
  try {
    src = fs.readFileSync(file, "utf8");
  } catch {
    continue;
  }
  filesChecked++;
  src = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1"); // ignore comments

  for (const m of src.matchAll(IMPORT_RE)) {
    const spec = m[1] || m[2];
    if (!spec) continue;
    if (spec.startsWith("node:") || builtinModules.includes(spec.split("/")[0])) continue;

    if (spec.startsWith(".") || spec.startsWith("/")) {
      const target = path.resolve(path.dirname(file), spec);
      if (!existsExact(target) || fs.statSync(target).isDirectory()) {
        problems.push({ kind: "missing file", spec, from: file, target });
      } else {
        queue.push(target);
      }
    } else {
      const pkg = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
      try {
        require.resolve(pkg + "/package.json");
      } catch (e) {
        // some packages hide package.json; fall back to the folder
        if (!fs.existsSync(path.join(root, "node_modules", pkg))) problems.push({ kind: "package not installed", spec: pkg, from: file });
      }
    }
  }
}

console.log(`\nChecked ${filesChecked} files starting from ${rel(entry)}\n`);
if (!problems.length) {
  console.log("OK: every import was found. If the server still fails, the problem is not a missing file.\n");
  process.exit(0);
}

const missingFiles = problems.filter((p) => p.kind === "missing file");
const missingPkgs = [...new Set(problems.filter((p) => p.kind === "package not installed").map((p) => p.spec))];

for (const p of missingFiles) {
  console.log(`MISSING FILE   ${rel(p.target)}`);
  console.log(`   imported by ${rel(p.from)}   (as "${p.spec}")`);
  // a close match in the same folder usually means a wrong name or wrong letter case
  const dir = path.dirname(p.target);
  if (fs.existsSync(dir)) {
    const base = path.basename(p.target).toLowerCase();
    const close = fs.readdirSync(dir).filter((f) => f.toLowerCase() === base || f.toLowerCase().startsWith(base.replace(/\.\w+$/, "")));
    if (close.length) console.log(`   did you mean ${close.map((c) => rel(path.join(dir, c))).join(", ")} ?`);
  } else {
    console.log(`   the folder ${rel(dir)} does not exist: copy that whole folder`);
  }
  console.log("");
}
if (missingPkgs.length) {
  console.log(`PACKAGES NOT INSTALLED: ${missingPkgs.join(", ")}`);
  console.log("   fix: run  npm install  in the Backend folder\n");
}
console.log(`${problems.length} problem(s) found.\n`);
process.exit(1);