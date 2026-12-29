# JaM Blocks

A small, touch-friendly launcher for games by Johnnie and Millie. Browse the covers, search in English or Russian, save favourites, and reopen games from Recent. Each game runs on its own production site. Use the browser Back button to return.

## Start in Codex

Open this repository at its root and read [AGENTS.md](AGENTS.md). To work on a game, open its own repository and bring the shared guidance into that session. A sibling checkout does not load this file automatically.

Run from the root with Python 3:

```sh
python3 -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000). No build, package installation, backend or account is required. Favourites and recently opened links are stored in this browser on this origin. They do not sync across devices or represent saved game progress.

## Where to make changes

- [dist/index.html](dist/index.html) contains the responsive layout and styles.
- [dist/games.js](dist/games.js) holds the curated catalogue. Check the original repository and its Netlify production deployment before adding a game. Use a unique stable ID, verified HTTPS URL, English and Russian names, and a genre.
- [dist/covers.js](dist/covers.js) draws the original pixel art. Add a matching case for each new ID.
- [dist/app.js](dist/app.js) handles search, launch history and favourites.

Keep private projects out of the catalogue. The public site must serve only dist/. Do not include tokens, credentials or private documentation there.

## Checks

Run `node --check` on each JavaScript file. [tests/dashboard.py](tests/dashboard.py) uses Python Playwright. Install it in a development environment with `python3 -m pip install playwright` and `python3 -m playwright install chromium webkit`. Run `python3 tests/dashboard.py` or `BROWSER=webkit python3 tests/dashboard.py`. Set BROWSER_PATH to override the selected browser executable.

Before releasing, check small phones, landscape phones, tablets and laptops. Test keyboard navigation, touch, search, favourites, recent links and returning from a game. Include physical iOS Safari and Android Chrome when available.

## Hosting

[netlify.toml](netlify.toml) sets the publish directory to dist. Connect the repository to the Kathelix team on Netlify using main and no build command. Verify the published SHA after each release. The GitHub repository name and Netlify site name are independent.

## Languages and read aloud

The language switch and the Read aloud button are independent preferences. The defaults are the browser language (Russian or English, with English as fallback) and silent narration. Links to bilingual games carry `lang=en|ru` and `read=0|1`. Every site remembers these on its own origin. Player names, search terms and favourites stay out of URLs. In English, bilingual games appear first. The English games tab filters the list without changing stored favourites.

Use `languages: ["en", "ru"]` only after verifying both modes on the game's live site. Entries without this field keep their original URLs and are labelled Russian only. Keep the existing game IDs, English and Russian names, genre, aliases and version.

[dist/jam.js](dist/jam.js) and [dist/jam.css](dist/jam.css) are the reference controls. Each game ships identical copies and a messages.js file with English and Russian string pairs. Games with a compact EN/RU button also include game-ui.js and game-ui.css. Star Raid bundles all these pieces into its root index.html. This allows standalone play without loading remote code. Keep the files together in future game packages. Narration uses browser speech synthesis after a gesture and prefers an installed voice. Prompts remain visible without speech.

Follow [the bilingual authoring guide](BILINGUAL.md) for all new games and updates. Use the standalone [starter](templates/game.html) for a new game. The offline source checker in tools/languages.mjs matches the publisher's check. Keep its accepted runtime fingerprints in sync with the shared scripts.

Run `npm ci --prefix tools --ignore-scripts` for the local parsers and `python3 tests/starter.py` for a simulated update with a new label. With all the game repositories checked out next to this one, run `node tests/languages.cjs` to check translations and shared files, then `python3 tests/collection.py` for catalogue launches and `python3 tests/pilot.py` for detailed game checks in the three pilots. Set `LIVE=1` for production verification with either Python script. The tests use isolated profiles and a speech stub to check language, prompts, mid-round switching and game state. Test the actual voice and volume on a physical device separately.
