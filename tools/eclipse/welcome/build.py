"""Build the local entry page after the ten final stills have been selected."""
from __future__ import annotations

import argparse
import base64
import html
import json
import os
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'tools/kit'))
import make as kit

PLAYER = 'NULL-DIVINITY-Penumbra.html'
PREVIEWS = [
    ('second', 'The Second Hand'),
    ('ocean', 'The Ocean Above'),
    ('archive', 'The Archive of Dead Gods'),
    ('eater', 'The Eater of Light'),
    ('morning', 'The First Morning'),
]
STILLS = [
    ('The Second Hand', 'Clockwork eyes glow behind two sealed visors aboard Aster. The child and the pilot wave to each other.'),
    ('The Ocean Above', 'A sea hangs above the city.'),
    ('The Archive of Dead Gods', 'Fragments of broken worlds fill the Archive.'),
    ('The Eater of Light', 'An enormous creature feeds on a star.'),
    ('Penumbra', 'Light from the disk bends around a black hole.'),
    ('The sail', 'Copper sails surround the receiver that holds Alcyone.'),
    ('The Penrose split', 'Two fragments of a seed hang in stasis near the black hole.'),
    ('The Last Orbit', 'Two curved mirrors show the same flight at different moments.'),
    ('A bird of light', 'A luminous paper bird rises in front of the pilot.'),
    ('The First Morning', 'Daylight reaches the water at the end of the flight.'),
]


def picture(path: Path | bytes, width: int, quality: int) -> str:
    # The page works even when copied by itself. Use the entire frame and
    # keep the JPEG untouched for the full-resolution link in the viewer.
    source = path if isinstance(path, bytes) else None
    data = subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-threads', '1', '-filter_threads', '1',
        '-i', 'pipe:0' if source is not None else str(path), '-map', '0:v:0', '-frames:v', '1',
        '-vf', f"scale='min(iw,{width})':-2:flags=lanczos", '-c:v', 'libwebp',
        '-threads', '1', '-quality', str(quality), '-compression_level', '5', '-f', 'image2pipe', 'pipe:1'
    ], input=source)
    if data[:4] != b'RIFF' or data[8:12] != b'WEBP':
        raise ValueError('Unable to prepare WebP preview')
    return 'data:image/webp;base64,' + base64.b64encode(data).decode('ascii')


def revisions(folder: Path, template: str) -> tuple[str, dict]:
    # Reuse the actual paired captures. No movie frames or artwork are
    # fetched on opening the page, even if it is moved out of the edition.
    def omit(name):
        return re.sub(r'<!-- ' + name + r' -->.*?<!-- /' + name + ' -->', '', template, flags=re.S)

    changes = folder / 'Changes.html'
    if not changes.is_file():
        return omit('changes'), {}
    match = re.search(r'id="take">([^<]+)</script>', changes.read_text(encoding='utf-8'))
    if not match:
        raise ValueError('Missing comparison frames in Changes.html')
    take = json.loads(match[1])
    if take['draft']:
        raise ValueError('Expected a finished comparison in Changes.html')
    shots = {shot['key']: shot for shot in take['shots']}

    def thumb(key, layer):
        raw = shots[key][layer]['src']
        if not raw.startswith('data:image/jpeg;base64,'):
            raise ValueError('Expected a local JPEG capture')
        return picture(base64.b64decode(raw.split(',', 1)[1], validate=True), 540, 86)

    # A paired release is prepared while the short film is rendering.
    # The verifier separately requires the completed MP4 before delivery.
    film = (folder / 'Light-Age.mp4').is_file() or 'href="Light-Age.mp4"' in match.string
    values = dict(BEFORE=thumb('split', 'before'), AFTER=thumb('split', 'after'),
                  AGE=thumb('transit', 'after'))
    return (template if film else omit('sweep')), values


def preview(n: int, key: str, title: str) -> str:
    return (f'<li><a class="flight" href="{PLAYER}?preview={key}" target="_blank" rel="noopener" aria-describedby="newtab">'
            f'<span class="number">{n}</span><span>{html.escape(title)}</span>{kit.icons["UPRIGHT"]}</a></li>')


def page(folder: Path, lead: tuple[int, int], others: tuple[int, int]) -> bytes:
    def read(name):
        return (HERE / name).read_text(encoding='utf-8')

    photos, originals = [], []
    for i, (title, alt) in enumerate(STILLS, 1):
        file = f'Stills/{i:02d}.jpg'
        src = picture(folder / file, *(lead if i == 1 else others))
        photos.append(dict(title=title, alt=alt, file=file, src=src))
        originals.append(f'<li><a href="{file}">{html.escape(title)}</a></li>')
    first = photos[0].pop('src')
    passage = ''
    if (folder / 'Passage.mp4').is_file():
        passage = f'<a href="Passage.mp4">Passage {kit.icons["UPRIGHT"]}</a>'
    template, additions = revisions(folder, read('welcome.html'))
    values = dict(
        LEAD=first, ALT=html.escape(photos[0]['alt'], quote=True), PLAYER=PLAYER,
        PHOTOS=json.dumps(photos, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c'),
        ORIGINALS=''.join(originals), PASSAGE=passage, **additions,
        PREVIEWS=''.join(preview(i, *p) for i, p in enumerate(PREVIEWS, 16)),
    )
    content = kit.fill(template, values)
    return kit.page('NULL//DIVINITY · Penumbra', read('welcome.css'), content, read('welcome.js')).encode('utf-8')


def build(folder: Path, web: Path) -> None:
    kit.dist = web
    for hero, gallery in [((2048, 90), (1440, 82)), ((1920, 85), (1152, 74)), ((1600, 83), (960, 68))]:
        data = page(folder, hero, gallery)
        if len(data) <= 3_000_000:
            break
    destination = folder / 'START-HERE.html'
    destination.write_bytes(data)
    print(f'{destination} ({len(data):,} bytes)')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, help='Edition folder with Stills/01.jpg through Stills/10.jpg')
    parser.add_argument('--web', type=Path, default=Path(os.getenv('WEB_OUTPUT', ROOT / 'dist')))
    args = parser.parse_args()
    build(args.folder, args.web)
