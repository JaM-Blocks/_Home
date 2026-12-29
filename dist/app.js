Jam.define({
  library: ["Game library", "Библиотека игр"],
  search: ["Search games", "Найти игру"],
  lists: ["Game lists", "Списки игр"],
  all: ["All games", "Все игры"],
  saved: ["Favourites", "Избранное"],
  recent: ["Recent", "Недавние"],
  english: ["English games", "На английском"],
  show: ["Show all games", "Показать все игры"],
  empty: ["No matching games.", "Игры не найдены."],
  saveHint: [
    "Tap a heart to save a game here.",
    "Нажми на сердечко, чтобы добавить игру в избранное.",
  ],
  recentHint: [
    "Games you open will appear here.",
    "Здесь появятся игры, которые ты открываешь.",
  ],
  favourite: ["Favourite {title}", "В избранное — {title}"],
  credit: ["Made by Johnnie & Millie", "Авторы — Джонни и Милли"],
  both: ["English & Russian", "Русский и английский"],
  ruOnly: ["Russian only", "Только русский"],
  intro: [
    "Choose English games to play in English. Tap a heart to save a favourite.",
    "Выбери игру. Нажми на сердечко, чтобы добавить её в избранное.",
  ],
  Arcade: ["Arcade", "Аркада"],
  Puzzle: ["Puzzle", "Головоломка"],
  Parkour: ["Parkour", "Паркур"],
  Board: ["Board game", "Настольная игра"],
  Horror: ["Horror", "Ужасы"],
  Comedy: ["Comedy", "Юмор"],
});
const { t } = Jam;
const bilingual = (game) => game.languages?.includes("en");
const titleFor = (game) =>
  Jam.language === "ru" ? game.ru || game.title : game.title;
const $ = (s) => document.querySelector(s);
const tabs = [...document.querySelectorAll("nav button")];
let mode = 0;
function read(key) {
  try {
    const data = JSON.parse(localStorage.getItem("jam." + key));
    if (Array.isArray(data))
      return data.filter((id) => games.some((g) => g.id === id));
  } catch {}
  return [];
}
function save(key, ids) {
  try {
    localStorage.setItem("jam." + key, JSON.stringify(ids));
  } catch {}
}
let favourites = read("stars"),
  recent = read("recent");
function render() {
  document.title = "JaM Blocks · " + t("library");
  $("input").placeholder = t("search");
  $("input").setAttribute("aria-label", t("search"));
  const q = $("input").value.toLowerCase().trim();
  const list = (
    mode === 2 ? recent.map((id) => games.find((g) => g.id === id)) : games
  ).filter(
    (g) =>
      (mode !== 3 || bilingual(g)) &&
      (mode !== 1 || favourites.includes(g.id)) &&
      [g.title, g.ru, g.genre, t(g.genre), g.id, ...(g.aliases || [])]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  if (mode === 0 && Jam.language === "en")
    list.sort((a, b) => Number(!!bilingual(b)) - Number(!!bilingual(a)));
  tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === mode)));
  $("section").replaceChildren();
  $("#empty").hidden = !!list.length;
  $("#empty span").textContent = q
    ? t("empty")
    : mode === 1
      ? t("saveHint")
      : t("recentHint");
  for (const g of list) {
    const card = document.createElement("article");
    card.innerHTML =
      '<a><canvas width="192" height="108" aria-hidden="true"></canvas><strong></strong><small></small></a><button></button>';
    const link = card.querySelector("a"),
      heart = card.querySelector("button");
    link.href = bilingual(g) ? Jam.link(g.url) : g.url;
    const tag = document.createElement("span");
    tag.className = "language-tag" + (bilingual(g) ? " both" : "");
    tag.textContent = t(bilingual(g) ? "both" : "ruOnly");
    link.append(tag);
    link.querySelector("strong").textContent = titleFor(g);
    link.querySelector("small").textContent = t(g.genre);
    link.onclick = () => {
      recent = [g.id, ...recent.filter((id) => id !== g.id)];
      save("recent", recent);
    };
    function sync() {
      const on = favourites.includes(g.id);
      heart.textContent = on ? "♥" : "♡";
      heart.setAttribute("aria-label", t("favourite", { title: titleFor(g) }));
      heart.setAttribute("aria-pressed", String(on));
    }
    heart.onclick = () => {
      favourites = favourites.includes(g.id)
        ? favourites.filter((id) => id !== g.id)
        : [...favourites, g.id];
      save("stars", favourites);
      if (mode === 1) render();
      else sync();
    };
    sync();
    drawCover(link.querySelector("canvas"), g.id);
    $("section").append(card);
  }
}
tabs.forEach(
  (b, i) =>
    (b.onclick = () => {
      mode = i;
      Jam.say(b.textContent);
      render();
    }),
);
$("input").oninput = render;
$("#empty button").onclick = () => {
  mode = 0;
  $("input").value = "";
  render();
};
Jam.bind({ change: render, describe: () => t("intro") });
window.addEventListener("pageshow", render);
render();
