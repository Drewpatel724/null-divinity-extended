"""Build & verify the private player kit and the separate static browser files."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo
from make import game, here, stem

width = 1024 * 1024

def digest(src):
    h = hashlib.sha256()
    with src.open("rb") as f:
        for b in iter(lambda: f.read(width), b""):
            h.update(b)
    return h.hexdigest()

def write_zip(destination, files):
    """Write a reproducible, flat or single-root, non-executable archive."""
    with ZipFile(destination, "w") as z:
        for name, file in sorted(files.items()):
            assert not file.is_symlink() and file.is_file()
            assert not name.startswith("/") and ".." not in Path(name).parts
            info = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            if file.suffix.lower() in (".mp4", ".jpg", ".png", ".webp", ".mp3", ".woff2"):
                info.compress_type = ZIP_STORED
            else:
                info.compress_type = ZIP_DEFLATED
            with file.open("rb") as src, z.open(info, "w") as dst:
                for block in iter(lambda: src.read(width), b""):
                    dst.write(block)
    with ZipFile(destination) as z:
        assert z.namelist() == sorted(files)
        for name, file in files.items():
            h = hashlib.sha256()
            with z.open(name) as src:
                for block in iter(lambda: src.read(width), b""):
                    h.update(block)
            assert h.hexdigest() == digest(file), name
    print(f"{destination.name}  {len(files)} files  {destination.stat().st_size:,} bytes  {digest(destination)}")

def web_zip(target):
    published = {}
    for line in (game / "release.sha256").read_text().splitlines():
        expected, name = line.split("  ")
        path = game / name
        assert digest(path) == expected, name
        if name.startswith('dist/'):
            assert path.parent == game / "dist"
            published[path.name] = path
        else:
            assert name == "NULL-DIVINITY.html"
    assert {"index.html", "main.js", "main.css"} <= published.keys()
    assert len(published) == 33 and set(published.values()) == set((game / "dist").iterdir())
    write_zip(target / "NULL-DIVINITY-Web.zip", published)

def player_zip(target):
    # The private source and production evidence never enter this manifest.
    shots = json.loads((here / "stills.json").read_text())
    stills = {"Stills/" + s["file"]: s["sha256"] for s in shots}
    assert len(stills) == 10
    for name, h in stills.items():
        assert digest(target / name) == h, name
    assert digest(target / (stem + ".html")) == digest(game / "NULL-DIVINITY.html")
    for source, name in [("second-hand", "en"), ("chapters", "chapters")]:
        assert digest(target / (stem + "." + name + ".vtt")) == digest(here.parent / "reveal" / (source + ".vtt"))
    assert digest(target / "Reveal-720p60.mp4") == "e0e070a58f4650dc54769bf6813bd475ed0a5ce0e22a2a049fdc8cd9bd4dd87d"
    names = [
        "START-HERE.html", "Flight-Guide.html", "Notices.txt", "Still-Index.jpg",
        stem + ".html", "Reveal-720p60.mp4", stem + ".en.vtt", stem + ".chapters.vtt",
        *stills,
    ]
    files = {n: target / n for n in names}
    files["Read-me.txt"] = here / "Read-me.txt"
    checks = "".join(f"{digest(p)}  {n}\n" for n, p in sorted(files.items()))
    (target / "Player.sha256").write_text(checks)
    files["SHA256SUMS"] = target / "Player.sha256"
    write_zip(target / "NULL-DIVINITY-Player-Kit.zip", {"NULL-DIVINITY/" + n: p for n,p in files.items()})

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--web-only", action="store_true")
    args = parser.parse_args()
    target = args.folder.resolve()
    target.mkdir(exist_ok=True, parents=True)
    web_zip(target)
    if not args.web_only:
        player_zip(target)
