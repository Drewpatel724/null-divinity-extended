"""Validate the six hand-written tracks against the 60 Hz edit decisions.

Run python3 tools/eclipse/captions/check.py [path/to/rushes] to check reading
speed, shot boundaries, chapter continuity and optionally the pilot records.
"""
import argparse
import json
from pathlib import Path
import re


HERE = Path(__file__).resolve().parent
STAMP = re.compile(r'(\d{2}):([0-5]\d):([0-5]\d)\.(\d{3})')


def frame(stamp):
    h, m, s, ms = map(int, STAMP.fullmatch(stamp).groups())
    t = ((h * 60 + m) * 60 + s) * 1000 + ms
    n = round(t * 60 / 1000)
    assert t == round(n * 1000 / 60), f'Off the frame grid at {stamp}'
    return n


def read(name):
    path = HERE / (name + '.vtt')
    header, *blocks = path.read_text(encoding='utf-8').strip().split('\n\n')
    assert header == 'WEBVTT' and blocks, path
    for block in blocks:
        times, *lines = block.splitlines()
        start, end = map(frame, times.split(' --> '))
        assert all(line and line == line.strip() and len(line) <= 38 for line in lines), block
        assert not re.search(r'[<>&\t]', ''.join(lines)), block
        assert 0 < len(lines) <= 2 and start < end, block
        yield start, end, lines


def verify(name, rushes):
    shots = json.loads((HERE.parent / (name + '.json')).read_text())
    boundaries = [0]
    frames = 0
    for shot in shots:
        assert shot['offset'] == frames
        frames += shot['end'] - shot['start']
        boundaries.append(frames)
    chapters = list(read(name + '.chapters'))
    cursor = 0
    for a, b, lines in chapters:
        assert a == cursor and len(lines) == 1, lines
        assert name == 'alcyone' or a in boundaries, lines
        cursor = b
    assert cursor == frames

    cues = list(read(name + '.en'))
    cursor = -2
    peak = 0
    for a, b, lines in cues:
        assert a - cursor >= 2 and b <= frames, lines
        assert not any(a < n < b for n in boundaries), lines
        duration, text = (b - a) / 60, ' '.join(lines)
        cps = len(text) / duration
        assert 1 <= duration <= 6 and cps <= 17, (cps, text)
        peak = max(peak, cps)
        cursor = b
    for a, b in zip(boundaries, boundaries[1:]):
        assert any(a <= x < b for x, _, _ in cues), f'No caption at shot {a}–{b}'

    if rushes:
        directory = rushes / name
        flight = json.loads((directory / 'flight.json').read_text())
        telemetry = json.loads((directory / 'telemetry.json').read_text())
        assert telemetry['hz'] == 60
        assert frames == flight['frames'] == len(telemetry['samples'])
        assert len(shots) == len(flight['shots'])
        for edit, take in zip(shots, flight['shots']):
            assert all(take[k] == edit[k] for k in edit), edit
        if name == 'alcyone':
            # Two calls, the answer and both returning images have individual
            # ticks. Keep the first exposure distinct from its two replays.
            assert len(shots) == 1 and shots[0]['id'] == 'mirrors' and frames == 11100
            times = [e['time'] for e in flight['events']
                     if e['kind'] == 'watch' and e.get('value') == 4]
            assert len(times) == 5
            for t in times:
                assert any(abs(a - 60*t) <= 1 for a, _, _ in cues), t
            def covers(f):
                return any(a <= f < b for a, b, _ in cues)
            tail = [(int(e['time']*60+.00001), e['kind']) for e in flight['events']
                    if e['time'] >= 134]
            for kind in ('spool', 'stasis', 'reverse', 'loan', 'heal', 'hinge', 'dawn'):
                assert any(k == kind and covers(f) for f, k in tail), kind
            shots_at = [f for f, k in tail if k == 'fire']
            assert len(shots_at) == 2 and all(map(covers, shots_at))
            samples = telemetry['samples']
            assert any(r[7] & 64 and covers(i) for i, r in enumerate(samples) if i >= 8040)
            assert any(r[3] == 'prograde' and r[1] == 1 and covers(i)
                       for i, r in enumerate(samples))
            assert [a for a, _, _ in chapters if a >= 8040] == [8040,8543,9310,9861,10483]
    print(f'{name}   {frames} frames   {len(chapters)} chapters   '
          f'{len(cues)} captions   {peak:.1f} characters/s peak')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('rushes', nargs='?', type=Path)
    args = parser.parse_args()
    for film in ('reveal', 'cuts', 'alcyone'):
        verify(film, args.rushes)
