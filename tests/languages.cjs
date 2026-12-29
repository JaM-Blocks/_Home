// Run from a checkout with the three pilots alongside the portal.
// Only read checked-out project files. This is a local development test.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const projects = path.resolve(__dirname, "../..");
const read = (repo, file) =>
  fs.readFileSync(path.join(projects, repo, "dist", file), "utf8");
const { games } = vm.runInNewContext(
  read("_Home", "games.js") + "\n;({games})",
);
const placeholders = (s) => [...s.matchAll(/{(\w+)}/g)].map((m) => m[1]).sort();
const pilots = games.filter((g) => g.languages?.includes("en"));
assert.ok(pilots.length);
for (const { id, version, languages } of pilots) {
  assert.match(id, /^[a-z0-9-]+$/);
  assert.ok(languages.includes("ru"));
  for (const f of ["jam.css", "jam.js"])
    assert.equal(read(id, f), read("_Home", f), id + " " + f);
  const html = read(id, "index.html");
  assert.ok(html.includes("v" + version), id + " version");
  const messages = vm.runInNewContext(read(id, "messages.js"), {
    Jam: { define: (catalogue) => catalogue },
  });
  for (const [key, pair] of Object.entries(messages)) {
    assert.equal(pair.length, 2, key);
    assert.ok(
      pair.every((line) => typeof line === "string" && line.trim()),
      key,
    );
    assert.deepEqual(placeholders(pair[0]), placeholders(pair[1]), key);
  }
  for (const [, key] of html.matchAll(
    /(?:data-jam(?:-label)?=|\bt\()["'](\w+)["']/g,
  ))
    assert.ok(Object.hasOwn(messages, key), id + " " + key);
  for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
    new vm.Script(code);
  console.log(id, version, Object.keys(messages).length, "message pairs");
}
