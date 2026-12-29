// Run with the catalogue's game checkouts alongside the portal.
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
let sharedUI;
for (const { id, version, languages } of games) {
  assert.match(id, /^[a-z0-9-]+$/);
  assert.deepEqual(Array.from(languages), ["en", "ru"], id);
  const inline = id === "star-raid-arcade";
  const html = inline
    ? fs.readFileSync(path.join(projects, id, "index.html"), "utf8")
    : read(id, "index.html");
  for (const f of ["jam.css", "jam.js"]) {
    const expected = read("_Home", f);
    if (inline) assert.ok(html.includes(expected.trim()), id + " " + f);
    else assert.equal(read(id, f), expected, id + " " + f);
  }
  assert.ok(html.includes("v" + version), id + " version");
  const scripts = Array.from(
    html.matchAll(/<script(?: type="text\/javascript")?>([\s\S]*?)<\/script>/g),
    (m) => m[1],
  );
  for (const script of scripts) new vm.Script(script);
  const source = inline
    ? scripts.find((s) => s.includes("GameUI.setup(["))
    : read(id, "messages.js");
  let messages;
  if (source.includes("GameUI.setup(")) {
    const ui = inline
      ? scripts.find((s) => s.includes("const GameUI ="))
      : read(id, "game-ui.js");
    sharedUI ??= ui.trim();
    assert.equal(ui.trim(), sharedUI, id + " display logic");
    const sandbox = {
      Jam: { language: "en", define() {} },
      document: { addEventListener() {} },
    };
    const convert = vm.runInNewContext(
      ui + "\n" + source + "\nGameUI.text",
      sandbox,
    );
    const { pairs, guide } = vm.runInNewContext(source, {
      GameUI: { setup: (pairs, options) => ({ pairs, guide: options.guide }) },
    });
    for (const [en, ru] of pairs) assert.equal(convert(ru), en, id + " " + ru);
    messages = { guide, ...pairs };
  } else {
    messages = vm.runInNewContext(source, {
      Jam: { define: (catalogue) => catalogue },
    });
    for (const [, key] of html.matchAll(
      /(?:data-jam(?:-label)?=|\bt\()["'](\w+)["']/g,
    ))
      assert.ok(Object.hasOwn(messages, key), id + " " + key);
  }
  for (const [key, pair] of Object.entries(messages)) {
    assert.equal(pair.length, 2, key);
    assert.ok(
      pair.every((line) => typeof line === "string" && line.trim()),
      id + " " + key,
    );
    assert.doesNotMatch(pair[0], /[а-яё]/i, id + " " + key);
    assert.deepEqual(placeholders(pair[0]), placeholders(pair[1]), key);
  }
  console.log(id, version, Object.keys(messages).length, "message pairs");
}
