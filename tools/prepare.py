"""Make a fresh directory for private playtesting from a published game.

Run before editing. The tested directory is the one to export unchanged.
This tool has no network access and never runs the source it reads.
"""
import base64
import hashlib
from pathlib import Path
import shutil
import sys

THREE = "b54705636e2190fa8b8ccaa7212407340b5b4248a86fda2709a5a15798880b3e"
AUDIO = "24248172414b56970f8debc7147688b8f081a2ab3ec0ee8ac5eedf53ae649edf"


def prepare(source, output):
    if (source / "dist/index.html").is_file():
        source = source / "dist"
    if not (source / "index.html").is_file() or source.resolve() in output.resolve().parents:
        raise ValueError("Choose a game directory and a separate, new output directory")
    output.mkdir()
    game = source / "game.js"
    cues = ("approach", "caught", "snap", "gulp", "burp")
    embed = game.exists() and hashlib.sha256(game.read_bytes()).hexdigest() == AUDIO
    for path in source.rglob("*"):
        rel = path.relative_to(source)
        if any(s.startswith(".") for s in rel.parts) or rel.name == "jam-deploy.json":
            continue
        if path.is_symlink():
            raise ValueError("Use regular files only")
        if not path.is_file() or rel.name in ("netlify.toml", "README.md"):
            continue
        if embed and str(rel) in {cue + ".wav" for cue in cues}:
            continue
        dest = output / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, dest)

    # Disable unused remote loaders in the original bundled Three.js release.
    # Preserve the MIT notice and all local rendering code.
    core = output / "three.core.min.js"
    if core.exists() and hashlib.sha256(core.read_bytes()).hexdigest() == THREE:
        js = core.read_text(encoding="utf-8")
        for call in ["fetch(n)", "fetch(t,o)"]:
            js = js.replace(call, 'Promise.reject(Error("Offline game"))')
        js = js.replace('"http://www.w3.org/1999/xhtml"', "document.documentElement.namespaceURI")
        start = js.index("static resolveURL(t,e){")
        end = js.index("}}class", start)
        js = js[:start] + 'static resolveURL(t,e){return /^(data:|blob:)/.test(t)?t:e+t' + js[end:]
        core.write_text(js.replace("fetch() not supported", "Remote loading disabled"), encoding="utf-8")

    # Store the existing five sound effects in the script for local decoding.
    game = output / "game.js"
    if embed:
        js = game.read_text(encoding="utf-8")
        start = js.index("  function fetchClip(name)")
        end = js.index("  function paint()", start)
        lines = []
        for cue in cues:
            data = (source / (cue + ".wav")).read_bytes()
            clip = base64.b64encode(data).decode("ascii")
            lines.append(f'  files.{cue}=Promise.resolve(Uint8Array.from(atob("data:audio/wav;base64,{clip}".split(",")[1]),c=>c.charCodeAt(0)).buffer);')
        game.write_text(js[:start] + "\n".join(lines) + "\n" + js[end:], encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("python3 tools/prepare.py GAME_FOLDER NEW_PLAYTEST_FOLDER")
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))
