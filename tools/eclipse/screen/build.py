"""Assemble a local player. Read exact film frames, two clocks and game inputs."""
from __future__ import annotations

import argparse
import base64
import json
import os
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(GAME / 'tools/kit'))
import make as kit

HZ = 60
TRANSIT_FRAMES = 134 * HZ
MIRRORS_FRAMES = 185 * HZ
TRACKS = ['world', 'mode', 'timeline', 'loan', 'speed', 'dial', 'dialSeconds', 'heldMask', 'mortal']
HOLDS = ['focus', 'boost', 'coast', 'grab', 'fire', 'absorb', 'inspect', 'rewind', 'fast']
MOVIES = {
    'reveal': ['Penumbra-1080p60.mp4', 'Penumbra-4K60.mp4'],
    'cuts': ['All-Chapters.mp4'],
    'alcyone': ['Alcyone.mp4'],
}
CHAPTERS = [
    ('home-0', 'The Molt'), ('home-1', 'Vesper'), ('pelagos', 'The Tidal Refuge'),
    ('home-2', 'The Armada'), ('pellicle', 'The Hollow Saint'), ('home-3', 'The Iris'),
    ('shoal', 'The Exodus'), ('home-4', 'The Wardens'), ('vespers', 'A World in a Drop'),
    ('home-5', 'The Orrery'), ('parallax', 'The Palimpsest'), ('home-6', 'The Recursion'),
    ('umbra', 'The Photon Sea'), ('home-7', 'The Last Surface'), ('home-8', 'The Interval'),
    ('second', 'The Second Hand'), ('ocean', 'The Ocean Above'), ('archive', 'The Archive of Dead Gods'),
    ('eater', 'The Eater of Light'), ('morning', 'The First Morning'),
]
CHAPTER_MAP = {key: [n, title] for n, (key, title) in enumerate(CHAPTERS, 1)}
CHAPTER_MAP['penumbra'] = [None, 'Penumbra']


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def parse_vtt(path, frames, chapters=False):
    """The two supplied tracks use plain English cues and millisecond times."""
    def ms(text):
        h, m, s, f = map(int, re.split(r'[:.]', text))
        return ((h * 60 + m) * 60 + s) * 1000 + f

    header, *blocks = re.split(r'\n\s*\n', path.read_text(encoding='utf-8-sig').strip())
    require(header == 'WEBVTT' and blocks, f'{path} has no cues')
    result = []
    last = 0
    for block in blocks:
        times, text = block.split('\n', 1)
        a, b = map(ms, times.split(' --> '))
        require(last <= a < b <= frames * 1000 / HZ and text.strip(), f'{path} invalid cue {times}')
        if chapters:
            require(a == last, f'{path} gap before {times}')
            require(abs(round(a * HZ / 1000) - a * HZ / 1000) < .031, f'{path} off frame')
        result.append([a, b, text])
        last = b
    if chapters:
        require(last * HZ == frames * 1000, f'{path} incomplete chapters')
    return result


def metadata(path, frames, proxies):
    if not path.is_file():
        raise FileNotFoundError(f'Missing finished film {path}')
    v, = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', str(path)
    ]))['streams']
    w, h = v['width'], v['height']
    require(w * 9 == h * 16 and v['codec_name'] == 'h264', f'{path} expected 16:9 H.264')
    require(int(v['nb_frames']) == frames and v['avg_frame_rate'] == v['r_frame_rate'] == '60/1'
            and int(v['start_pts']) == 0, f'{path} picture count or frame rate differs from flight')
    if not proxies and path.name in MOVIES['reveal']:
        require(w == (3840 if '4K' in path.name else 1920), f'{path} wrong width')
    return dict(file=path.name, width=w, height=h)


def image(path, frame, width, quality):
    # Seek to a presentation timestamp. An input seek lets ffmpeg start at the
    # preceding keyframe and discard pictures up to the selected film frame.
    data = subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-filter_threads', '1', '-threads', '1',
        '-ss', f'{frame / HZ:.6f}', '-i', str(path), '-map', '0:v:0', '-frames:v', '1',
        '-vf', f'scale={width}:-2:flags=lanczos', '-threads', '1', '-c:v', 'libwebp',
        '-quality', str(quality), '-compression_level', '5', '-f', 'image2pipe', 'pipe:1'
    ])
    require(data[:4] == b'RIFF' and data[8:12] == b'WEBP', f'No still {path} frame {frame}')
    return 'data:image/webp;base64,' + base64.b64encode(data).decode('ascii')


def validate(name, flight, telemetry):
    edit = read(HERE.parent / (name + '.json'))
    samples = telemetry['samples']
    require(telemetry['hz'] == HZ and telemetry['columns'] == TRACKS and telemetry['holds'] == HOLDS,
            f'{name} incompatible sample layout')
    require(len(samples) == flight['frames'] == flight['duration'] * HZ, f'{name} sample count')
    offset = 0
    for s, spec in zip(flight['shots'], edit, strict=True):
        require(all(s[k] == v for k, v in spec.items()) and offset == s['offset'],
                f'{name} take list differs at frame {offset}')
        require(s['keys'][0]['chapter'] in CHAPTER_MAP, f'Unknown chapter {s["id"]}')
        if s['id'] == 'transit':
            require(s['end'] <= TRANSIT_FRAMES, 'The trailer extends past the shared rescue')
        for f, k in zip((s['start'], s['still'], s['end'] - 1), s['keys'], strict=True):
            row = samples[offset + f - s['start']]
            require(abs(row[0] - k['world']) < .001 and row[1:4] == [k['mode'], k['age'], k['owner']],
                    f'{name} {s["id"]} flight and telemetry disagree at source frame {f}')
        offset += s['end'] - s['start']
    require(offset == len(samples), f'{name} duration')
    for n, (world, mode, age, owner, speed, dial, seconds, mask, mortal) in enumerate(samples):
        require(mode in (-1, 0, 1, 2) and age in range(3) and speed >= 0 and 0 <= mask < 1 << len(HOLDS)
                and bool(dial) == (seconds is not None) and (not owner or owner == dial) and mortal in (0, 1),
                f'{name} invalid sample {n}')


def readings(flight):
    """Read the suit camera during the exposure and both clocks during the return."""
    result = {}
    for frame, step, elapsed, blue, gold in flight['glass']:
        require(frame not in result and 0 <= frame < flight['frames'] and 1 <= step <= 6,
                f'Invalid Last Orbit sample at {frame}')
        require(0 <= elapsed <= 3 and all(t == -1 or 0 <= t <= 3.6 for t in (blue, gold)),
                f'Invalid exposure or mirror reading at {frame}')
        if step != 1:
            require(elapsed == 3 and (gold >= 0) == (step >= 3), f'Gold arrival at {frame}')
        if step >= 4:
            require(blue == gold, f'Mirrors lost alignment at {frame}')
        result[frame] = [step, elapsed, blue, gold]
    return result


def read_film(args, name, notes):
    folder = args.flights / name
    flight, telemetry = read(folder / 'flight.json'), read(folder / 'telemetry.json')
    validate(name, flight, telemetry)
    samples = telemetry['samples']
    files = [metadata(args.folder / file, len(samples), args.proxies) for file in MOVIES[name]]
    chapters = parse_vtt(args.tracks / (name + '.chapters.vtt'), len(samples), True)
    captions = parse_vtt(args.tracks / (name + '.en.vtt'), len(samples))
    sections = [[round(a * HZ / 1000), text] for a, _, text in chapters]
    # A single uninterrupted rescue has no cuts. Reuse its publishing markers
    # as navigation stops while preserving the original source frame numbers.
    if name == 'alcyone':
        shot, = flight['shots']
        require(shot['id'] == 'mirrors' and shot['start'] == 0 and shot['end'] == MIRRORS_FRAMES,
                'Alcyone must contain the uninterrupted flight through The Last Orbit')
        rows = []
        for (a, b, title), (still, note) in zip(chapters, notes['rescue'], strict=True):
            start, end = round(a * HZ / 1000), round(b * HZ / 1000)
            require(start <= still < end, f'Review the still for {title}')
            rows.append(dict(source=shot['id'], chapter='penumbra', offset=start, start=start,
                             end=end, still=still, title=title, note=note))
    else:
        rows = [dict(source=s['id'], chapter=s['keys'][0]['chapter'], offset=s['offset'], start=s['start'],
                     end=s['end'], still=s['still'], title=s['title'], note=notes['shots'][s['title']])
                for s in flight['shots']]
        require(set(a for a, _ in sections) <= set(s['offset'] for s in rows), f'{name} chapter off cut')
    # The extended take uses the original pilot through frame 8039. Its
    # later frames have no counterpart in either cut. Keep both source IDs.
    for row in rows:
        row['match'] = 'mirrors' if row['source'] == 'transit' else row['source']
    moments = {}
    for event in flight['radio']:
        if not (r := event['reading']):
            continue
        f = round(event['time'] * HZ)
        require(0 <= f < len(samples) and r['mode'] == samples[f][1], f'{name} radio alignment {f}')
        signal = next((label for tap, label in (('call', 1), ('answer', 2), ('reply', 3)) if r[tap] > .08), 0)
        moments[f] = [round(r['proper'], 4), signal]
    return dict(files=files, chapters=sections, captions=captions, rows=rows, samples=samples, moments=moments,
                glass=readings(flight))


def compare(data):
    # Only offer a match when source take, exact source frame and both
    # clocks agree. Includes the repeated use of a take in nonadjacent shots.
    glass = data['alcyone']['glass']
    start = min(glass)
    previous = 0
    for n in range(start, MIRRORS_FRAMES):
        step, elapsed, *_ = glass[n]
        require(previous <= step <= previous + 1, f'Invalid Last Orbit progression at {n}')
        if step == 1:
            require(abs(elapsed - (n - start + 1) / HZ) < .0001, f'Camera time at {n}')
        previous = step
    require(previous == 6, 'Incomplete Last Orbit')
    seen = {}
    for name, film in data.items():
        shared = 0
        for row in film['rows']:
            for n in range(row['start'], row['end']):
                frame = row['offset'] + n - row['start']
                source = (row['match'], n)
                expected = glass.get(n) if row['match'] == 'mirrors' else None
                require(film['glass'].get(frame) == expected, f'{name} mirror time at {frame}')
                readings = (film['samples'][frame], film['moments'].get(frame))
                if source in seen:
                    require(readings == seen[source], f'Unmatched readings at {source}')
                    shared += 1
                seen[source] = readings
        if name == 'reveal':
            require(shared == len(film['samples']), 'Every trailer frame should also occur in All Chapters')


def render(args, films, poster, thumb):
    for name, film in films.items():
        src = args.folder / film['files'][0]['file']
        # Use the frame marked by the director, rather than a guessed midpoint.
        index = {'reveal': 0, 'cuts': 16, 'alcyone': 6}[name]
        row = film['rows'][index]
        film['poster'] = image(src, row['offset'] + row['still'] - row['start'], *poster)
        for row in film['rows']:
            row['thumb'] = image(src, row['offset'] + row['still'] - row['start'], *thumb)
        print(f'{name}: {len(film["samples"])} frames, {len(film["rows"])} marks, {len(film["captions"])} cues',
              flush=True)
    kit.dist = args.web
    data = json.dumps(dict(hz=HZ, chapters=CHAPTER_MAP, films=films), ensure_ascii=False, separators=(',', ':'),
                      allow_nan=False).replace('<', r'\u003c')
    def local(name):
        return (HERE / name).read_text(encoding='utf-8')

    markup = kit.fill(local('screen.html'), dict(DATA=data))
    doc = kit.page('Screening room  //  NULL DIVINITY  ·  Penumbra', local('screen.css'), markup, local('screen.js'))
    return doc.encode('utf-8')


def assemble(args):
    notes = read(HERE / 'notes.json')
    films = {name: read_film(args, name, notes) for name in ('cuts', 'reveal', 'alcyone')}
    compare(films)
    # Keep every timestamp, transcription and reading even for very detailed
    # masters. If the budget is exceeded, retry only the stills at a lower size.
    for poster, thumb in [((1440, 82), (224, 72)), ((1120, 71), (160, 58)), ((768, 56), (128, 48))]:
        payload = render(args, films, poster, thumb)
        if len(payload) < 3_000_000:
            break
        print(f'Retrying stills ({len(payload):,} bytes)', flush=True)
    require(len(payload) < 3_000_000, f'Room too large ({len(payload)} bytes)')
    page = args.folder / 'Screening-Room.html'
    page.write_bytes(payload)
    print(f'{page} ({len(payload):,} bytes)')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('folder', type=Path, help='Edition directory with the four finished MP4s')
    cli.add_argument('--web', type=Path, default=Path(os.getenv('WEB_OUTPUT', GAME / 'dist')))
    cli.add_argument('--flights', type=Path, default=Path(os.getenv('OUT', GAME / 'artifacts/eclipse')))
    cli.add_argument('--tracks', type=Path, default=HERE.parent / 'captions')
    cli.add_argument('--proxies', action='store_true', help='Test with smaller H.264 surrogates')
    assemble(cli.parse_args())
