"""Language, speech requests and game-state smoke tests. Uses a fresh browser context."""
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
live = os.environ.get("LIVE") == "1"
home = "https://jam-blocks.netlify.app/"
pilots = ("three-jugs", "snakes-and-ladders", "super-parkour-builder")
engines = os.environ.get("BROWSER", "chromium webkit").split()
sizes = [(320,568), (390,844), (768,1024), (1024,768), (1440,900)]
speech = """
window.lines = [];
Object.defineProperty(window, 'speechSynthesis', {value:{
  speak(u){lines.push([u.lang,u.text]);queueMicrotask(()=>u.onend?.())},
  cancel(){}, getVoices(){return []}
}});
Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}});
"""
def run(browser, w, h):
    ctx = browser.new_context(viewport={"width":w,"height":h}, has_touch=w<1300,
                              locale="ru-RU", reduced_motion="reduce")
    ctx.add_init_script(speech)
    p = ctx.new_page()
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda exc: errors.append(str(exc)))
    p.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    if not live:
        sites = {urlparse(home).hostname: "_Home"}
        def serve(route):
            url = urlparse(route.request.url)
            folder = sites.get(url.hostname)
            if not folder or url.path.count("/") != 1:
                return route.abort()
            route.fulfill(path=root / folder / "dist" / (url.path[1:] or "index.html"))
        ctx.route("**/*", serve)
    p.goto(home)
    if not live:
        for host, slug in p.evaluate("games.map(g=>[new URL(g.url).hostname,g.id])"):
            if slug in pilots:
                sites[host] = slug
    def press(css):
        locator = p.locator(css)
        if w<1300:
            locator.tap()
        else:
            locator.click()
    def choose(lang, prefix=""):
        press(prefix + ' [data-lang=' + lang + ']')
        assert p.locator("html").get_attribute("lang") == lang
    def spoken(code):
        lines = p.evaluate("lines")
        assert lines and lines[-1][0] == code, lines
        return lines[-1][1]
    def shot(name):
        if os.getenv("SHOTS"):
            p.screenshot(path=Path(os.environ["SHOTS"]) / (name+str(w)+".png"))
    assert p.locator("html").get_attribute("lang") == "ru"
    assert not p.evaluate("lines")
    choose("en")
    press("[data-read]")
    assert "English" in spoken("en-GB")
    p.goto(home)
    assert p.locator("html").get_attribute("lang") == "en"
    assert p.locator("[data-read]").get_attribute("aria-pressed") == "true"
    for slug in pilots:
        if p.url != home:
            p.goto(home)
        press("#english")
        url = p.evaluate("(id)=>games.find(g=>g.id===id).url", slug)
        link = 'article a[href^="'+url+'"]'
        assert p.locator(link).get_attribute("href") == url+"/?lang=en&read=1"
        press(link)
        p.wait_for_url(url+"/?lang=en&read=1")
        assert p.locator("html").get_attribute("lang") == "en"
        assert not p.evaluate("lines"), "Wait for a local gesture"
        if slug == "three-jugs":
            steps = p.evaluate("Jugs.solve(puzzle.cap,puzzle.start,puzzle.target)")
            for i, move in enumerate(steps):
                press('.jug[data-i="'+str(move["from"])+'"]')
                if i == 0:
                    assert "pour" in spoken("en-GB")
                    choose("ru")
                    assert p.locator(".jug.selected").count() == 1
                    spoken("ru-RU")
                    choose("en")
                press('.jug[data-i="'+str(move["to"])+'"]')
                assert p.inner_text("#moves")==str(i+1),(errors,steps,i,p.inner_text("#status"),p.evaluate("({state,puzzle,selected})"))
            p.locator("#victory").wait_for()
            assert "Perfect" in spoken("en-GB")
            shot("win")
            press("#victoryClose")
            choose("ru")
            assert "Идеальное" in p.inner_text("#winTitle")
            press("#undo")
            assert int(p.inner_text("#moves")) == len(steps)-1
            choose("en")
            press("[data-read]")
            before = p.evaluate("lines")
            press("#new")
            assert p.evaluate("lines") == before
        if slug == "snakes-and-ladders":
            press("#setupNext")
            p.locator("#profileName0").fill("Лиса")
            choose("ru","#setup")
            assert p.input_value("#profileName0") == "Лиса"
            choose("en","#setup")
            press("#setupNext")
            assert "Лиса, your turn" in spoken("en-GB")
            press("#roll")
            p.wait_for_function("document.querySelector('#player1').classList.contains('active')")
            assert p.locator(".dice-face.showing").is_visible()
            pos = p.inner_text("#pos0")
            assert pos != "#1"
            choose("ru","main")
            assert pos == p.inner_text("#pos0")
            assert "кубик" in p.inner_text("#roll")
            shot("board")
            choose("en","main")
            press("#soundToggle")
            before = p.evaluate("lines")
            press("#roll")
            p.wait_for_function("document.querySelector('#player0').classList.contains('active')")
            assert before == p.evaluate("lines")
        if slug == "super-parkour-builder":
            press("#demo")
            spoken("en-GB")
            press('[data-t="4"]')
            press("#cv")
            key = "super-parkour-builder-3d-v1"
            saved = p.evaluate("key=>localStorage.getItem(key)",key)
            assert saved
            choose("ru")
            assert "материал" in p.inner_text("#msg")
            press("#play")
            assert "флаг" in spoken("ru-RU")
            assert p.evaluate("document.querySelector('#stats').getBoundingClientRect().right<=innerWidth")
            assert p.evaluate("document.querySelector('#toolbar').getBoundingClientRect().bottom<=document.querySelector('#msg').getBoundingClientRect().top")
            shot("play")
            press("#options")
            choose("en")
            assert "flag" in p.inner_text("#msg")
            choose("ru")
            press("#options")
            press('[data-a="jump"]')
            press("#edit")
            choose("en")
            press("#play")
            assert "flag" in spoken("en-GB")
            assert p.evaluate("key=>localStorage.getItem(key)",key) == saved
            p.keyboard.press("Space")
            press("#retry")
            press("#edit")
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
    ctx.close()
    print(browser.browser_type.name,w,"passed",flush=True)

with sync_playwright() as pw:
    for name in engines:
        browser = getattr(pw,name).launch()
        for w,h in sizes:
            run(browser,w,h)
        browser.close()
