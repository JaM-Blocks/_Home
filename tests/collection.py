"""Launch each bilingual game through the portal with both language settings."""
import os
import re
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
home = "https://jam-blocks.netlify.app/"
live = os.environ.get("LIVE") == "1"
speech = """
window.testUtterances = [];
Object.defineProperty(window, 'speechSynthesis', {value:{
  speak(u){window.testUtterances.push([u.lang,u.text]);queueMicrotask(()=>u.onend?.())},
  cancel(){}, getVoices(){return []}
}});
Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}});
"""


def run(browser, lang, read):
    ctx = browser.new_context(viewport={"width": 768, "height": 1024}, has_touch=True,
                              locale="ru-RU" if lang == "en" else "en-GB")
    ctx.add_init_script(speech)
    sites = {urlparse(home).hostname: root / "_Home" / "dist"}

    def serve(route):
        url = urlparse(route.request.url)
        folder = sites.get(url.hostname)
        if not folder:
            return route.abort()
        file = (folder / (url.path.lstrip("/") or "index.html")).resolve()
        if not file.is_relative_to(folder) or not file.is_file():
            return route.abort()
        route.fulfill(path=file)

    if not live:
        ctx.route("**/*", serve)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    query = f"?lang={lang}&read={read}"
    page.goto(home + query)
    games = page.evaluate("games.filter(g => g.languages?.includes('en'))")
    assert games
    for game in games:
        slug = game["id"]
        assert re.fullmatch("[a-z0-9-]+", slug)
        url = game["url"]
        if not live:
            sites[urlparse(url).hostname] = root / slug / ("" if slug == "star-raid-arcade" else "dist")
        link = url + "/" + query
        page.locator(f'article a[href="{link}"]').tap(timeout=5000)
        page.wait_for_url(link, timeout=15000)
        page.wait_for_selector("[data-read]", state="attached", timeout=5000)
        assert page.evaluate("document.documentElement.lang") == lang, slug
        assert page.evaluate("Jam.reading") == bool(read), slug
        assert not page.evaluate("window.testUtterances"), f"{slug} spoke before interaction"
        if lang == "en":
            assert not re.search("[А-Яа-яЁё]", page.locator("body").inner_text()), slug
        if page.locator("#jam-open").count():
            page.locator("#jam-open").tap()
        scope = page.locator("dialog[open]") if page.locator("dialog[open]").count() else page
        scope.locator(f"[data-lang={lang}]").first.tap(timeout=5000)
        lines = page.evaluate("window.testUtterances")
        if read:
            assert lines and lines[-1][0].startswith(lang) and lines[-1][1], slug
        else:
            assert not lines, slug
        assert not errors, (slug, errors)
        page.goto(home + query)
    ctx.close()
    print(browser.browser_type.name, lang, "read", read, len(games), "games passed", flush=True)


with sync_playwright() as pw:
    browser = getattr(pw, os.getenv("BROWSER", "webkit")).launch()
    for lang, read in [("en", 1), ("ru", 0)]:
        run(browser, lang, read)
    browser.close()
