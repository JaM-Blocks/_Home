// Only the trusted local catalogue runs in this test. Game sources are parsed as data.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");
const home = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(home, file), "utf8");
const games = vm.runInNewContext(read("dist/games.js") + "\n;games");
function check(source, existing = false) {
  execFileSync(
    process.execPath,
    ["tools/check.mjs", ...(existing ? ["--existing"] : []), source],
    { cwd: home, stdio: "inherit" },
  );
}
const starter = read("templates/game.html");
for (const file of ["jam.js", "jam.css"])
  assert.ok(
    starter.includes(read("dist/" + file).trim()),
    "Update starter " + file,
  );
check("templates/game.html");
for (const { id, version, languages } of games) {
  assert.match(id, /^[a-z0-9-]+$/);
  assert.deepEqual(Array.from(languages), ["en", "ru"], id);
  const repo = path.resolve(home, "..", id);
  const dir = fs.existsSync(path.join(repo, "dist/index.html"))
    ? path.join(repo, "dist")
    : repo;
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  assert.ok(html.includes("v" + version), id + " version");
  for (const file of ["jam.js", "jam.css"]) {
    const canonical = read("dist/" + file).trim();
    if (!html.includes(canonical))
      assert.equal(
        fs.readFileSync(path.join(dir, file), "utf8").trim(),
        canonical,
        id + " " + file,
      );
  }
  check(dir, true);
}
