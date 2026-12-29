"""Simulate a later request in Russian on a small phone and tablet."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
template = (root / "templates/game.html").read_text()
control = '<button data-jam="chest" id="chest"></button>'
draft = template.replace('v1.0.0', 'v1.1.0').replace('</main>',control+'</main>')
fixed = draft.replace('Jam.define({', 'Jam.define({chest:["Open chest","Открыть сундук"],')
speech = """
window.testLines = [];
Object.defineProperty(window, 'speechSynthesis', {value:{
  speak(u){testLines.push([u.lang,u.text]);queueMicrotask(()=>u.onend?.())},
  cancel(){}, getVoices(){return []}
}});
Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}});
"""
with TemporaryDirectory() as work, sync_playwright() as pw:
    path = Path(work) / "index.html"
    for doc, expected in [(draft,1),(fixed,0)]:
        path.write_text(doc)
        result = run(["node","tools/check.mjs",str(path)],cwd=root,capture_output=True)
        assert result.returncode == expected, result.stderr
    for engine in (pw.chromium, pw.webkit):
        browser = engine.launch()
        for width, height in [(320,568), (768,1024), (1024,768)]:
            p = browser.new_page(viewport={"width":width,"height":height}, has_touch=True,locale="en-GB")
            p.add_init_script(speech)
            p.goto(path.as_uri()+"?lang=ru&read=0")
            assert p.inner_text("#chest") == "Открыть сундук"
            p.tap("#play")
            assert p.evaluate("testLines") == []
            p.tap("[data-read]")
            assert p.evaluate("testLines.at(-1)[0]") == "ru-RU"
            p.tap("[data-lang=en]")
            assert p.inner_text("#chest") == "Open chest"
            assert p.inner_text("#status") == "Drops of water: 1 of 3"
            p.tap("#play")
            p.tap("#play")
            assert p.evaluate("testLines.at(-1)") == ["en-GB","Your sunflower has bloomed!"]
            p.tap("[data-lang=ru]")
            assert p.inner_text("#status") == "Твой подсолнух расцвёл!"
            p.tap("#restart")
            assert p.inner_text("#status") == "Капли воды: 0 из 3"
            assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
            p.close()
        browser.close()
        print(engine.name, "new label, mid-round language change, speech and restart passed")
