"""Compile the portable flight log. No movie or network needed at build time."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(GAME / 'tools/kit'))
import make as kit


def require(ok, issue):
    if not ok:
        raise ValueError(issue)


def read(path):
    return path.read_text(encoding='utf-8')


def assemble(trace, folder, web):
    data = json.loads(trace)
    edit, = json.loads(read(HERE.parent / 'campaign.json'))
    n, hz = data['frames'], data['hz']
    require(edit['start'] == 0 and edit['end'] == n and edit['id'] == 'campaign', 'Wrong edit')
    require(data['stride'] == 38 and hz == 60, 'Rebuild the trace decoder')
    notes = json.loads(read(HERE / 'notes.json'))
    chapters = data['chapters']
    require([c['id'] for c in chapters] == list(notes), 'Unexpected route')
    flight = json.loads(read(folder / 'flight.json'))
    cues = {(int(e['time'] * hz + 1e-6), e['kind']) for e in flight['events']}
    cues.update((p['frame'], 'phase') for p in data.pop('phases'))
    cues.update((i, 'jump') for i in data['jumps'])
    cues.update((f, k) for f, k in data.pop('choices'))
    vtt = read(folder / 'campaign.chapters.vtt').strip()
    header, *blocks = vtt.split('\n\n')
    require(header == 'WEBVTT' and len(blocks) == 20, 'Missing chapter cues')
    data['track'] = vtt + '\n'
    def stamp(f):
        ms = round(f * 1000 / hz)
        return f'00:{ms//60000:02}:{ms//1000%60:02}.{ms%1000:03}'
    for i, c in enumerate(chapters):
        first = c['frame']
        end = chapters[i+1]['frame'] if i+1 < len(chapters) else n
        expected = f'{stamp(first)} --> {stamp(end)}\n{i+1:02} · {c["title"]}'
        require(blocks[i] == expected, f'Different chapter times for {c["title"]}')
        cues.add((end-1, 'exit'))
        marks = notes[c['id']]['marks']
        previous = first-1
        for frame, kind, label in marks:
            require(previous < frame < end and (frame, kind) in cues, f'Review {label} at frame {frame}')
            previous = frame
        c.update(end=end, **notes[c['id']])
    loans = [f for c in chapters for f, kind, _ in c['marks'] if kind == 'loan']
    require(loans == [t['start'] for t in data['timers']], 'Missing time loan')
    kit.dist = web
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False).replace('<', r'\u003c')
    markup = kit.fill(read(HERE / 'logbook.html'), {'DATA': text})
    script = "'use strict'\n;(()=>{\n" + read(HERE / 'chart.js') + '\n' + read(HERE / 'logbook.js') + '\n})()'
    page = kit.page('Passage  //  NULL DIVINITY  ·  Flight log', read(HERE / 'logbook.css'), markup, script)
    payload = page.encode('utf-8')
    require(len(payload) < 4_000_000, 'Flight log exceeds 4 MB')
    print(f'{n:,} frames · {len(chapters)} chapters · {sum(len(c["marks"]) for c in chapters)} stops')
    return payload


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('destination', type=Path, help='Edition folder')
    cli.add_argument('--web', type=Path, default=Path(os.getenv('WEB_OUTPUT', GAME / 'dist')))
    cli.add_argument('--flights', type=Path, default=Path(os.getenv('OUT', GAME / 'artifacts/eclipse')))
    args = cli.parse_args()
    folder = args.flights.resolve() / 'campaign'
    raw = subprocess.check_output(['node', '--import', 'tsx', str(HERE / 'plot.ts'), str(folder)], cwd=GAME)
    payload = assemble(raw, folder, args.web)
    args.destination.mkdir(exist_ok=True, parents=True)
    out = args.destination / 'Logbook.html'
    out.write_bytes(payload)
    print(f'{out} ({len(payload):,} bytes)')
