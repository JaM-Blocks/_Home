// Portable authoring check. Keep identical to _Home/tools/languages.mjs.
// Inspect static data only. Never evaluate an uploaded game or its dependencies.
import { createHash } from "node:crypto";
import { posix } from "node:path";
import { parse as html } from "parse5";
import { parse as javascript } from "acorn";

const runtime =
  "8a6be41f2af737ec623ab43c2fed4678bdf45d7337910df27f0b7ac204f9ed15";
const adapter =
  "14b009645cf539b0a3ccee918c8db931d092230d92edec59eb65ca1ffb4598fe";
const ru = /[а-яё]/i;
const slots = (s) =>
  [...s.matchAll(/{(\w+)}/g)]
    .map((m) => m[1])
    .sort()
    .join(",");
const key = (p) => p?.key?.name ?? p?.key?.value;
const field = (node, name) =>
  node?.properties?.find((p) => key(p) === name)?.value;
const literal = (n) =>
  n?.type === "Literal" && typeof n.value === "string" ? n.value : null;
export class LanguageError extends Error {}
function requireText(ok, message) {
  if (!ok) throw new LanguageError(message);
}
function pair(n) {
  const values = n?.elements?.map(literal);
  requireText(
    values?.length === 2 &&
      values.every((s) => s?.trim()) &&
      !ru.test(values[0]) &&
      (ru.test(values[1]) ||
        (values[0] === "EN" && values[1] === "RU") ||
        !/[a-z]/i.test(values[0])),
    "Для каждой надписи нужна пара [English, Русский].",
  );
  requireText(
    slots(values[0]) === slots(values[1]),
    "Проверьте переменные в обоих переводах.",
  );
  return values;
}
function walk(root, visit) {
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (visit(node) === false) continue;
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const n of child) if (n?.type) stack.push(n);
      } else if (child?.type) stack.push(child);
    }
  }
}

export function bilingual(files, existing = false) {
  const labels = [],
    needed = new Set(),
    messages = new Map(),
    fragments = new Map();
  let jam = false,
    ui = false,
    controls = false,
    bind = false,
    say = false,
    names,
    style;
  const scripts = new Set();
  const coverage = (value) => {
    if (typeof value === "string" && ru.test(value)) labels.push(value);
  };
  function code(js, active) {
    const digest = createHash("sha256")
      .update(js.trim().replaceAll("\r\n", "\n"))
      .digest("hex");
    if (digest === runtime) {
      if (active) jam = true;
      return;
    }
    if (digest === adapter) {
      if (active) ui = true;
      return;
    }
    const tree = javascript(js, {
      ecmaVersion: "latest",
      sourceType: "module",
    });
    walk(tree, (n) => {
      if (n.type === "Literal") coverage(literal(n));
      if (n.type === "TemplateElement") coverage(n.value.cooked);
      if (!active || n.type !== "CallExpression") return;
      const obj = n.callee.object?.name,
        prop = n.callee.property?.name;
      const [a, b] = n.arguments;
      if (obj === "Jam" && prop === "define") {
        requireText(
          !style && a?.type === "ObjectExpression",
          "Нужен один словарь Jam.define.",
        );
        style = "keys";
        for (const p of a.properties) {
          requireText(
            p.type === "Property" && !p.computed && !messages.has(key(p)),
            "Проверьте ключи переводов.",
          );
          messages.set(key(p), pair(p.value));
        }
        names = messages.get("title");
        return false;
      }
      if (obj === "GameUI" && prop === "setup") {
        requireText(
          !style && a?.type === "ArrayExpression",
          "Проверьте список переводов GameUI.",
        );
        style = "fragments";
        for (const entry of a.elements) {
          const [en, original] = pair(entry);
          requireText(!fragments.has(original), "Повтор надписи в GameUI.");
          fragments.set(original, en);
        }
        pair(field(b, "guide"));
        requireText(
          field(b, "prompts")?.elements?.every((p) => literal(p)?.trim()),
          "Укажите подсказки для озвучки.",
        );
        if (field(b, "title")) names = pair(field(b, "title"));
        return false;
      }
      if (obj === "Jam" && prop === "bind")
        bind = !!field(a, "describe") && !!field(a, "change");
      if (obj === "Jam" && prop === "say") say = true;
      if (
        ((obj === "Jam" && prop === "t") || n.callee.name === "t") &&
        literal(a)
      )
        needed.add(a.value);
    });
  }
  function visit(node) {
    const attrs = Object.fromEntries(
      (node.attrs || []).map((a) => [a.name, a.value]),
    );
    if (node.tagName === "script") {
      if (attrs.type === "application/json") {
        coverage(node.childNodes[0]?.value);
        return;
      }
      if (
        attrs.type &&
        !["module", "text/javascript", "application/javascript"].includes(
          attrs.type,
        )
      )
        return;
      if (attrs.src) {
        const path = posix.normalize(attrs.src.split(/[?#]/)[0]);
        if (!scripts.has(path) && files.has(path)) {
          scripts.add(path);
          code(files.get(path).toString(), true);
        }
      } else if (node.childNodes[0]) code(node.childNodes[0].value, true);
      return;
    }
    if (attrs.class?.split(/\s+/).includes("jam-options")) controls = true;
    for (const a of ["data-jam", "data-jam-label"])
      if (a in attrs) needed.add(attrs[a]);
    if (!attrs["data-jam-label"]) coverage(attrs["aria-label"]);
    for (const [k, v] of Object.entries(attrs))
      if (k.startsWith("on") || k === "style") coverage(v);
    if (node.tagName === "input") coverage(attrs.value);
    for (const a of [
      "placeholder",
      "title",
      "alt",
      "aria-description",
      "aria-valuetext",
      "content",
    ])
      coverage(attrs[a]);
    for (const child of node.childNodes || []) {
      if (child.nodeName === "#text") {
        if (!attrs["data-jam"]) coverage(child.value);
      } else visit(child);
    }
    if (node.content) visit(node.content);
  }
  visit(html(files.get("index.html").toString()));
  requireText(
    jam &&
      (style === "keys"
        ? controls && bind && say && messages.size >= 2
        : style === "fragments" && ui && fragments.size > 0),
    "Нужны EN/RU и озвучка. Возьмите актуальный шаблон или опубликованную игру из GitHub.",
  );
  for (const name of needed)
    requireText(
      messages.has(name),
      "Отсутствует перевод ключа Jam. Проверьте кнопки и подписи.",
    );
  if (names) {
    requireText(
      names.every(
        (s) =>
          s.trim() === s &&
          s.length <= 70 &&
          /^[\p{L}\d][\p{L}\d .!?,()«»'"·–—&:+-]*$/u.test(s),
      ) &&
        /[a-z]/i.test(names[0]) &&
        ru.test(names[1]),
      "Проверьте названия игры на английском и русском.",
    );
  } else
    requireText(
      existing && style === "fragments",
      "Добавьте title с названием игры на двух языках.",
    );
  for (const [path, bytes] of files) {
    if (!scripts.has(path) && /\.m?js$/i.test(path))
      code(bytes.toString(), false);
    if (/\.(css|json)$/i.test(path)) coverage(bytes.toString());
  }
  // Existing contextual Russian plurals and turn announcements already have
  // explicit English branches. All new text belongs in the dictionary.
  const contextual = new Set([
    "литр",
    "литра",
    "литров",
    ", игрок ",
    "Ход компьютера!",
    ", твой ход!",
  ]);
  const keys = [...fragments.keys()].sort((a, b) => b.length - a.length);
  requireText(
    keys.length <= 2048 && keys.join("").length <= 128000,
    "Разделите слишком большой список подписей.",
  );
  const match =
    keys.length &&
    new RegExp(
      keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
      "g",
    );
  for (const label of labels) {
    if (style === "keys" && existing && contextual.has(label)) continue;
    const remainder = match ? label.replace(match, "") : label;
    if (ru.test(remainder)) {
      const error = new LanguageError(
        "Остался русский текст без английского перевода. Обновите словарь до новой пробы.",
      );
      // Local authors can find the missing string. Never send it in an API error.
      error.untranslated = label.slice(0, 120);
      throw error;
    }
  }
  return {
    languages: ["en", "ru"],
    ...(names ? { title: names[0], ru: names[1] } : {}),
  };
}
