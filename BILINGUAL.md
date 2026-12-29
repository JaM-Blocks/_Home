# Creating or updating a JaM Blocks game

Write the game in **English and Russian on every turn that changes it**, even in an old conversation conducted entirely in one language. Answer the player in their language. Translate the game yourself. Keep the two languages together in the tested files, with no external translation service or separate English build.

## Start with the right version

1. Read the current [catalogue](dist/games.js) from main. Match the game by its stable ID, URL and any previous receipt. When a game already exists, use its latest public GitHub main source as the base. Keep its slug, genre, controls, levels, artwork, translations, progress keys and saves. Compare the old chat's private version and carry over any newer private edits the player wants. If the identity is ambiguous, resolve it before editing. Never replace a released bilingual game with the old chat's single-language copy.
2. For an update, copy the published game files into a separate working directory **before** editing. Run `python3 tools/prepare.py /path/to/checkout /path/to/new-draft` from this repository. This copies dist or the standalone root game, omits the publisher's jam-deploy.json, and prepares two known older builds for offline play. The preparation only transforms an exact match of the original engine or sound script. It disables unused remote loaders in the bundled 3D engine and embeds local sound effects in the waterpark. Keep licence notices. Use the resulting directory as the source for this playtest. Do not copy repository tooling, documentation, secrets or test files into a game package.
3. For a new game or an unpublished single-language draft, use [templates/game.html](templates/game.html) as the starting point. Copy it to index.html, replace the example gameplay and messages, and keep the shared controls. A game with separate assets can instead reference local copies of [jam.js](dist/jam.js) and [jam.css](dist/jam.css). Keep each shared script in a separate script tag without editing, reformatting or minifying it. Instructions and controls must work offline.
4. New games start at 1.0.0. For an update advance the highest version in the chat, receipt, game and catalogue. Keep the visible version consistent with the submitted one. The private site remains private. The usual player confirmation still applies to every version.

## Translate as you build

- New games and the original pilots use a single literal `Jam.define` dictionary. Give each message a stable key and an array in **[English, Russian]** order. Include a short `title` in both languages for the portal, with no version or emoji. Use natural wording and the same placeholders on both sides. Keep the script that contains the dictionary directly in index.html or load it from a local script tag.
- Use `data-jam` for element text, `data-jam-label` for accessible names and `Jam.t` for dynamic text. Translate new labels, menus, messages, instructions, dialogues, errors, pause, help, end states, tooltips, image descriptions, accessibility labels and the one-time playtest reminder. Keep player-entered names and game data intact. Avoid text baked into images.
- For example, when a player asks for «Открыть сундук», add a button with `data-jam="openChest"` and the following dictionary entries. Render the second with `Jam.t("keys", {count})`.

```js
openChest: ["Open chest", "Открыть сундук"],
keys: ["Keys left: {count}", "Осталось ключей: {count}"]
```

- Older games that use `GameUI.setup` retain that interface. Add literal pairs such as `["Open chest", "Открыть сундук"]` to its array and use the exact Russian phrase in the DOM. Keep its bilingual guide and update the selectors for spoken prompts. For canvas, WebGL or cached signs, call `GameUI.text` before drawing and rerender when the window emits `jam-language`. Never translate by replacing game logic or player content. Preserve existing catalogue names.
- With a keyed dictionary keep a visible `.jam-options` container and call `Jam.bind` once. The change callback rerenders dynamic labels, canvas text, status, active prompts and controls without resetting the round. The describe callback returns the current localized instruction. Call `Jam.say` on meaningful new prompts and results. Exclude timers and repetitive score changes. Respect mute, stop speech on pause when appropriate and keep all messages readable without speech. Speech defaults to off and starts after a gesture.
- Use `?lang=ru` for a Russian playtest or `?lang=en` for an English one. The portal sends the language and read preferences. Without explicit parameters, respect local preferences, then browser language. Never add private data to a URL.

## Check the exact draft before sharing it

From a checkout of this repository, install the two parser dependencies once with `npm ci --prefix tools --ignore-scripts`. The same check runs before a public JaM Saves submission can be archived or queued. It reads source as data.

```sh
node tools/check.mjs /path/to/new-game/index.html
node tools/check.mjs --existing /path/to/new-draft
```

Use the directory for a multi-file game. Fix missing keys, inconsistent placeholders, untranslated Russian strings and missing controls before the player sees the draft. If the local checker is unavailable, inspect the pairs and run both modes in a browser. The publisher will run its own check. No static check proves translation quality or covers all dynamically assembled text.

Try both `?lang=ru&read=0` and `?lang=en&read=1`. Play the changed feature, inspect the HUD, canvas and accessible names, switch during a round, check speech after a gesture, turn it off, restart and reopen. Check narrow touch layouts. Fix issues and retest. Tell the player about any limitation in the test.

Offer the private playtest and follow the project's consent instructions. Only export the exact version the player approved. For an update send the same slug, the newer version and the complete HTML or ZIP with index.html at its root. Keep a single HTML file for a root-only deployment. Neither the game nor the publisher translates after confirmation. If the publisher flags missing text, fix the draft, let the player try it again and get the usual confirmation for the changed files. Never ask a parent to translate labels or approve each update.
