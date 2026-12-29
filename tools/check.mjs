import fs from "node:fs";
import path from "node:path";
import { bilingual, LanguageError } from "./languages.mjs";

const args = process.argv.slice(2);
const existing = args[0] === "--existing";
if (existing) args.shift();
if (args.length !== 1)
  throw Error("node tools/check.mjs [--existing] HTML_OR_GAME_FOLDER");
const source = path.resolve(args[0]);
const files = new Map();
if (fs.statSync(source).isFile()) {
  files.set("index.html", fs.readFileSync(source));
} else {
  const dist = path.join(source, "dist");
  const base = fs.existsSync(path.join(dist, "index.html")) ? dist : source;
  function collect(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const file = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) throw Error("Use regular files only");
      if (entry.isDirectory()) collect(file);
      if (!entry.isFile() || !/\.(?:html|css|m?js|json)$/i.test(file)) continue;
      files.set(
        path.relative(base, file).split(path.sep).join("/"),
        fs.readFileSync(file),
      );
    }
  }
  collect(base);
}
if (!files.has("index.html")) throw Error("Missing index.html");
try {
  const details = bilingual(files, existing);
  console.log("EN + RU", details.title || "existing catalogue titles", args[0]);
} catch (error) {
  if (!(error instanceof LanguageError)) throw error;
  console.error(
    error.message,
    error.untranslated ? JSON.stringify(error.untranslated) : "",
  );
  process.exitCode = 1;
}
