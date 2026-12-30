#!/usr/bin/env python3
"""Check an exported 60 Hz trailer against the edit, without holding the movie in RAM.

    python tools/eclipse/verify-film.py film.mp4 cuts.json --width 3840 --out integrity.json

Frame indices in the report are zero-based display order. A delta at frame i
compares it with frame i-1. Ranges include start and exclude end. Errors fail
the check. Warnings identify material for review and fail only with --strict.
Requires NumPy, ffprobe and FFmpeg with ebur128 and true peak support.
"""
import argparse
import hashlib
import json
import math
import os
import re
import subprocess as sp
import sys
import tempfile
from collections import Counter
from fractions import Fraction
from pathlib import Path

import numpy as np

FPS = 60
W, H = 256, 144
COLOR = dict(color_range='tv', color_space='bt709', color_transfer='bt709', color_primaries='bt709')
PROBE = ['ffprobe', '-v', 'error']


def edit(path):
    cuts = json.loads(path.read_text(encoding='utf-8'))
    if not isinstance(cuts, list) or not cuts:
        raise ValueError('Expected a nonempty JSON array of shots')
    offset, seen = 0, set()
    for index, c in enumerate(cuts, 1):
        if (not isinstance(c, dict)
                or any(type(c.get(k)) is not int for k in ('shot', 'start', 'end', 'still', 'offset'))
                or any(not isinstance(c.get(k), str) or not c[k].strip() for k in ('id', 'title'))
                or not 0 <= c['start'] <= c['still'] < c['end']
                or c['shot'] < 0 or c['shot'] in seen or c['offset'] != offset):
            raise ValueError(f'Invalid shot {index}, expected offset {offset} and start <= still < end')
        seen.add(c['shot'])
        offset += c['end'] - c['start']
    return cuts, offset


def issue(report, kind, level='error', **detail):
    report['flags'].append(dict(kind=kind, level=level, **detail))


def probe(movie, frames, options, report):
    command = PROBE + ['-show_streams', '-show_format', '-of', 'json', movie]
    result = sp.run(command, stdout=sp.PIPE, stderr=sp.PIPE, text=True)
    if result.returncode or result.stderr:
        raise ValueError('ffprobe ' + result.stderr[-600:])
    info = json.loads(result.stdout)
    streams = info.get('streams', [])
    main = {}
    for kind in ('video', 'audio'):
        candidates = [s for s in streams if s['codec_type'] == kind]
        if len(candidates) != 1:
            issue(report, 'stream_count', stream=kind, expected=1, got=len(candidates))
        if candidates:
            main[kind] = candidates[0]
    movie_info = info['format']
    report['container'] = {k: movie_info.get(k) for k in ('format_name', 'duration', 'bit_rate', 'size')}
    if 'mp4' not in movie_info['format_name'].split(','):
        issue(report, 'container', expected='mp4', got=movie_info['format_name'])
    expected = Fraction(frames, FPS)
    if abs(Fraction(movie_info.get('duration', '0')) - expected) > Fraction(1, FPS):
        issue(report, 'container_duration', got=movie_info.get('duration'), expectedSeconds=float(expected))
    for kind, stream in main.items():
        fields = ['codec_name', 'profile', 'time_base', 'start_pts', 'duration_ts', 'nb_frames', 'bit_rate']
        if kind == 'video':
            fields += ['width', 'height', 'pix_fmt', 'field_order', 'r_frame_rate', 'avg_frame_rate', *COLOR]
            dimensions = (stream['width'], stream['height'])
            allowed = [(1920, 1080), (3840, 2160)]
            if options.width:
                allowed = [(options.width, options.height or round(options.width * 9 / 16))]
            if dimensions not in allowed:
                issue(report, 'resolution', got=dimensions, expected=allowed)
            required = dict(**COLOR, avg_frame_rate='60/1', r_frame_rate='60/1', nb_frames=str(frames))
            aspect = stream.get('sample_aspect_ratio')
            if aspect not in (None, '0:1', '1:1', 'N/A'):
                issue(report, 'pixel_aspect', got=aspect)
            if any(d.get('rotation') for d in stream.get('side_data_list', [])):
                issue(report, 'rotation')
            if stream.get('field_order') not in (None, 'unknown', 'progressive'):
                issue(report, 'interlacing', got=stream['field_order'])
            if stream.get('pix_fmt') != 'yuv420p':
                issue(report, 'pixel_format', 'warning', got=stream.get('pix_fmt'))
        else:
            fields += ['channels', 'sample_rate', 'channel_layout']
            required = dict(codec_name='aac')
            if stream.get('channels') != 2 or stream.get('sample_rate') != '48000':
                issue(report, 'audio_format', 'warning', expected='48 kHz stereo')
        for field, value in required.items():
            if stream.get(field) != value:
                issue(report, kind + '_' + field, got=stream.get(field), expected=value)
        if stream.get('start_pts') != 0:
            issue(report, kind + '_start', got=stream.get('start_pts'), expected=0)
        duration = Fraction(stream['time_base']) * int(stream.get('duration_ts', 0))
        skew = abs(duration - expected)
        if (kind == 'video' and skew) or skew >= Fraction(1, FPS):
            issue(report, kind + '_duration', gotSeconds=float(duration), expectedSeconds=float(expected))
        elif skew > Fraction(1, 1000):
            issue(report, 'audio_end_offset', 'warning', ms=round(float(duration - expected) * 1000, 4))
        report[kind] = dict({k: stream.get(k) for k in fields}, seconds=float(duration))
    return main


def timestamps(stamps, clock, frames, source, report):
    # No rounding or "best effort" timestamps. The comparison is exact even
    # with 1/60000 MP4 tracks and presentation order differing from DTS order.
    errors = []
    worst = Fraction(0)
    for i, stamp in enumerate(stamps):
        if stamp is None:
            errors.append(dict(frame=i, pts=None))
            continue
        diff = stamp * clock - Fraction(i, FPS)
        if diff:
            errors.append(dict(frame=i, pts=stamp, errorMs=round(float(diff) * 1000, 6)))
            worst = max(worst, abs(diff))
    result = dict(count=len(stamps), timeBase=str(clock), first=stamps[0] if stamps else None,
                  last=stamps[-1] if stamps else None, errors=len(errors), worstMs=float(worst) * 1000)
    report['video'][source] = result
    if len(stamps) != frames:
        issue(report, source + '_count', expected=frames, got=len(stamps))
    if errors:
        issue(report, source + '_timing', count=len(errors), examples=errors[:10])


def packet_clock(movie, stream, frames, report):
    command = PROBE + ['-select_streams', 'v:0', '-show_entries', 'packet=pts,dts,duration',
                       '-of', 'compact=p=0:nk=0', movie]
    clock = Fraction(stream['time_base'])
    pts, bad_duration, bad_dts = [], [], []
    last, no_duration = None, 0
    with tempfile.TemporaryFile() as log, sp.Popen(command, stdout=sp.PIPE, stderr=log, text=True) as p:
        for line in p.stdout:
            record = dict(part.split('=', 1) for part in line.strip().split('|') if '=' in part)
            if 'pts' not in record:
                continue
            dts = record.get('dts', 'N/A')
            if dts == 'N/A' or (last is not None and int(dts) <= last):
                bad_dts.append(len(pts))
            if dts != 'N/A':
                last = int(dts)
            duration = record.get('duration', 'N/A')
            if duration == 'N/A':
                no_duration += 1
            elif int(duration) * clock * FPS != 1:
                bad_duration.append(len(pts))
            pts.append(int(record['pts']) if record['pts'] != 'N/A' else None)
        status = p.wait()
        log.seek(0)
        message = log.read().decode(errors='replace')
        if status or message:
            raise ValueError('ffprobe packet scan ' + message[-600:])
    for name, bad in [('dts_order', bad_dts), ('packet_duration', bad_duration)]:
        if bad:
            issue(report, name, count=len(bad), packetIndices=bad[:10])
    report['video']['packetsWithoutDuration'] = no_duration
    timestamps(sorted(pts, key=lambda t: (t is None, t)), clock, frames, 'packetPTS', report)


def check_sound(ff, movie, report):
    # Measure the delivered waveform after AAC priming. Decoded AAC can end
    # with up to one padded block. Its presentation duration is checked above.
    filt = 'ashowinfo,silencedetect=n=-65dB:d=0.42,ebur128=peak=sample+true:framelog=verbose'
    command = ff + ['-i', movie, '-map', '0:a:0', '-af', filt, '-f', 'null', '-']
    out = report['audio']
    hz = int(out['sample_rate'])
    samples, breaks, quiet, summary, tail = 0, [], [], '', ''
    pattern = re.compile(r'\bpts:\s*(-?\d+).*?\brate:(\d+)\s+nb_samples:(\d+)')
    with sp.Popen(command, stderr=sp.PIPE, stdout=sp.DEVNULL, text=True, errors='replace') as p:
        for line in p.stderr:
            tail = (tail + line)[-1200:]
            if 'Parsed_ashowinfo' in line:
                match = pattern.search(line)
                if match:
                    pts, rate, size = map(int, match.groups())
                    if pts != samples or hz != rate:
                        breaks.append(dict(at=samples, pts=pts, hz=rate))
                    samples += size
            if 'silence_start:' in line:
                quiet.append({'start': float(line.split('silence_start:')[1].split()[0])})
            if quiet and 'silence_end:' in line:
                quiet[-1]['end'] = float(line.split('silence_end:')[1].split()[0])
            if 'Summary:' in line:
                summary = line
            elif summary:
                summary += line
        if p.wait():
            raise ValueError('FFmpeg audio decode ' + tail)
    if not samples:
        raise ValueError('No decoded audio timestamps')
    if breaks:
        issue(report, 'audio_pts', count=len(breaks), examples=breaks[:5])
    padding = samples - round(out['seconds'] * hz)
    if padding < -1 or padding > 1024:
        issue(report, 'audio_samples', decoded=samples, padding=padding)

    def measure(label):
        match = re.search(label + r'\s*([-+\d.inf]+)', summary, flags=re.I)
        if not match:
            raise ValueError('Missing EBU R128 data ' + summary[-550:])
        value = float(match.group(1))
        return value if math.isfinite(value) else None

    integrated, lra = measure(r'\bI:'), measure(r'\bLRA:')
    sample, peak = measure(r'Sample peak:\s*Peak:'), measure(r'True peak:\s*Peak:')
    out.update(decodedSamples=samples, paddingSamples=padding, integratedLUFS=integrated,
               loudnessRangeLU=lra, samplePeakDBFS=sample, truePeakDBTP=peak, silence=quiet)
    if peak is None or integrated is None:
        issue(report, 'silent_audio')
    else:
        if peak >= 0:
            issue(report, 'audio_peak', truePeakDBTP=peak)
        elif peak > -1:
            issue(report, 'peak_headroom', 'warning', truePeakDBTP=peak)
        if not -19 <= integrated <= -13:
            issue(report, 'loudness', 'warning', integratedLUFS=integrated)
    for interval in quiet:
        if interval['start'] > .1 and interval.get('end', out['seconds']) < out['seconds'] - .1:
            issue(report, 'audio_gap', 'warning', seconds=interval)


# Eight independent Hann-windowed tiles. Phase correlation estimates a
# displacement even when the scene gets brighter. Retain the median of
# reliable votes so an accelerating hand needn't imply a camera jolt.
TILE = (H // 2, W // 4)
WINDOW = np.outer(np.hanning(TILE[0]), np.hanning(TILE[1])).astype('f')
TILES = np.arange(8)


def flow(y, previous):
    h, w = TILE
    tiles = y.reshape(2, h, 4, w).transpose(0, 2, 1, 3).reshape(8, h, w)
    spectrum = np.fft.rfft2((tiles - tiles.mean(axis=(1, 2), keepdims=True)) * WINDOW)
    if previous is None:
        return spectrum, (0., 0., 0)
    phase = spectrum * previous.conj()
    phase /= np.maximum(np.abs(phase), 1.)
    surface = np.fft.irfft2(phase, s=TILE, axes=(-2, -1))
    j, i = np.unravel_index(surface.reshape(8, -1).argmax(axis=1), TILE)
    top = surface[TILES, j, i]

    def subpixel(k, n, left, right):
        correction = (right - left) / np.maximum(2 * (2 * top - left - right), 1.e-8)
        return (k + n // 2) % n - n // 2 + correction

    dx = subpixel(i, w, surface[TILES, j, i - 1], surface[TILES, j, (i + 1) % w])
    dy = subpixel(j, h, surface[TILES, j - 1, i], surface[TILES, (j + 1) % h, i])
    good = (top > .075) & (top > 7 * surface.std(axis=(1, 2)))
    if not good.any():
        return spectrum, (0., 0., 0)
    x, yy = float(np.median(dx[good])), float(np.median(dy[good]))
    votes = int((np.hypot(dx[good] - x, dy[good] - yy) < .9 + .22 * math.hypot(x, yy)).sum())
    return spectrum, (x, yy, votes)


def inspect_pixels(pipe):
    # Only the current and previous reduced planes, tile spectra and scalar
    # timeline statistics are live. Luma thresholds use display code 0..255.
    records = []
    previous = spectrum = None
    area = W * H
    while True:
        data = pipe.read(area * 3 // 2)
        if not data:
            return records
        if len(data) != area * 3 // 2:
            raise ValueError(f'Partial video frame {len(records)}')
        image = np.frombuffer(data, np.uint8)
        y = image[:area].astype('f').reshape(H, W)
        y = (y - 16) * (255 / 219)
        uv = image[area:].astype('f')
        histogram = np.bincount(image[:area], minlength=256)
        p95, p99 = np.searchsorted(histogram.cumsum(), [area * .95, area * .99])
        mean, std = float(y.mean()), float(y.std())
        spectrum, (dx, dy, votes) = flow(y, spectrum)
        delta = color = change = 0.
        correlation = 1.
        if previous is not None:
            old, chroma = previous
            delta_y = np.abs(y - old)
            delta = float(delta_y.mean())
            color = float(np.abs(uv - chroma).mean()) * 255 / 224
            change = float((delta_y > 10).mean())
            last = records[-1]
            correlation = float(((y - mean) * (old - last['mean'])).mean()) / max(.01, std * last['std'])
        records.append(dict(mean=mean, std=std, p95=(int(p95) - 16) * 255 / 219,
                            p99=(int(p99) - 16) * 255 / 219, delta=delta, color=color, changed=change,
                            corr=correlation, dx=dx, dy=dy, votes=votes, near=delta <= .16 and color <= .18,
                            thumbnail=hashlib.blake2s(data, digest_size=16).digest()))
        previous = y, uv


def check_picture(ff, movie, frames, report):
    # showinfo runs *before* scaling so each signature includes native Y,U,V
    # plane checksums. A second fingerprint includes every reduced YUV byte.
    # -copyts and passthrough sync prevent silent pacing repair by FFmpeg.
    filt = f'showinfo,scale={W}:{H}:flags=area:in_range=tv:out_range=tv,format=yuv420p'
    command = ff + ['-noautorotate', '-i', movie, '-map', '0:v:0', '-vf', filt, '-vsync', '0',
                    '-threads', '1', '-c:v', 'rawvideo', '-f', 'rawvideo', 'pipe:1']
    clock = None
    stamps, seen, colors = [], {}, Counter()
    regex = re.compile(r'\bn:\s*(\d+)\s+pts:\s*(\S+).*?\bplane_checksum:\s*\[([^\]]+)\]')
    # Drain the two streams independently. A temporary text log avoids
    # backpressure on stderr while Python reads each reduced frame.
    with tempfile.TemporaryFile() as log:
        with sp.Popen(command, stdout=sp.PIPE, stderr=log) as p:
            records = inspect_pixels(p.stdout)
            if p.wait():
                log.seek(max(0, log.tell() - 1100))
                raise ValueError('FFmpeg video decode ' + log.read().decode(errors='replace'))
        log.seek(0)
        for data in log:
            if b'Parsed_showinfo' not in data:
                continue
            line = data.decode(errors='replace')
            if 'config in time_base:' in line:
                clock = Fraction(line.split('config in time_base:')[1].split(',')[0].strip())
            if 'color_range:' in line:
                mode = re.findall(r'color_(?:range|space|primaries|trc):\S+', line)
                colors[' '.join(sorted(mode))] += 1
            match = regex.search(line)
            if not match:
                continue
            n, pts, planes = match.groups()
            if int(n) != len(stamps) or len(stamps) >= len(records):
                raise ValueError(f'Decoder sequence mismatch at frame {len(stamps)}')
            record = records[int(n)]
            key = (planes, record.pop('thumbnail'))
            record['repeat'] = seen.get(key)
            seen[key] = int(n)
            stamps.append(int(pts) if pts not in ('NOPTS', 'N/A') else None)
    if not clock or not records or len(stamps) != len(records):
        raise ValueError(f'Decoded {len(records)} pictures with {len(stamps)} native signatures')
    timestamps(stamps, clock, frames, 'decodedPTS', report)
    report['video'].update(uniqueSignatures=len(seen), repeatedFrames=len(stamps) - len(seen),
                           frameColorModes=dict(colors))
    if len(colors) > 1:
        issue(report, 'color_change', modes=dict(colors))
    elif colors:
        # Older FFmpeg versions only expose some frame color properties.
        expected = dict(COLOR, color_trc='bt709')
        tags = dict(t.split(':', 1) for t in next(iter(colors)).split())
        if any(tags[key] != expected[key] for key in tags):
            issue(report, 'frame_color', got=tags)
    return records


def sections(mask):
    """Contiguous ranges of true entries, using half-open indices."""
    edges = np.flatnonzero(np.diff(np.r_[False, mask, False].astype(np.int8)))
    return [(int(i), int(j)) for i, j in edges.reshape(-1, 2)]


def local_spikes(signal, floor, multiple, radius=15):
    """Compare with a robust local baseline, excluding the central burst."""
    n = len(signal)
    if n < 5:
        return signal > floor
    window = np.lib.stride_tricks.sliding_window_view(
        np.pad(signal, radius, mode='reflect'), radius * 2 + 1)
    neighbours = np.concatenate((window[:, :radius - 2], window[:, radius + 3:]), axis=1)
    center = np.median(neighbours, axis=1)
    spread = np.median(np.abs(neighbours - center[:, None]), axis=1)
    return (signal > floor) & (signal > center * multiple) & (signal > center + 7 * spread)


def stats(values):
    if not len(values):
        return None
    return {key: round(float(n), 4) for key, n in
            zip(('min', 'p05', 'median', 'p95', 'max'), np.percentile(values, [0, 5, 50, 95, 100]))}


def inspect_edit(cuts, records, report):
    report['shots'], report['transitions'] = [], []
    report['analysis'] = dict(width=W, height=H, luma='0..255', motion='thumbnail pixels per frame',
                              jerk='second difference of median tile displacement',
                              signature='native plane checksums and BLAKE2s-128 of reduced YUV420',
                              nearDuplicate='mean absolute Y <= 0.16 and UV <= 0.18')
    report['luma'] = stats([r['mean'] for r in records])
    report['contrast'] = stats([r['std'] for r in records])
    for index, c in enumerate(cuts):
        start = c['offset']
        rows = records[start:start + c['end'] - c['start']]
        if not rows:  # A short decode has already failed its frame count.
            break
        n = len(rows)

        def column(key):
            return np.array([r[key] for r in rows])

        mean, std, delta, color = map(column, ('mean', 'std', 'delta', 'color'))
        corr, changed = column('corr'), column('changed')
        motion = column('dx') + 1j * column('dy')
        votes = column('votes')
        exact = np.array([r['repeat'] == start + i - 1 for i, r in enumerate(rows)])
        near = column('near') & ~exact
        distance = delta + .42 * color
        if start:
            first, before = rows[0], cuts[index - 1]
            report['transitions'].append(dict(shot=c['shot'], frame=start, seconds=round(start / FPS, 5),
                previous=before['shot'], continuous=before['id'] == c['id'] and before['end'] == c['start'],
                deltaY=round(first['delta'], 4), deltaUV=round(first['color'], 4),
                correlation=round(first['corr'], 4), changed=round(first['changed'], 4),
                match='exact' if exact[0] else 'near' if near[0] else 'distinct'))
            if exact[0]:
                issue(report, 'duplicate_at_edit', 'warning', frame=start, shot=c['shot'], source=c['start'])
        # Never carry a velocity estimate or threshold across an edit.
        distance[0] = delta[0] = color[0] = votes[0] = motion[0] = 0
        near[0] = exact[0] = False
        dark = (mean < 12) & (column('p95') < 34)
        black = (mean < 2.5) & (column('p99') < 6)
        white = (mean > 248) & (std < 6)
        flat = (std < 3.) & ~(dark | white)
        exposure = black | white | (dark & (std < 3.))
        edge = exposure | np.r_[False, exposure[:-1]]
        jump = local_spikes(distance, 6.0, 2.4) & ~edge
        flash = jump & (np.abs(np.diff(mean, prepend=mean[0])) > 14) & (corr > .64)
        # A pan can replace the entire foreground. A matching displacement
        # in most tiles is evidence against a change of scene.
        moved = (votes >= 5) & (np.abs(motion) > .65)
        scene = (jump & ((corr < .78) | (color > 10))) | ((corr < .36) & (distance > 26) & (changed > .4))
        scene &= ~(flash | moved | edge)
        # A one-frame camera skip creates a pair of impulses in velocity.
        # Use both image change and curvature of the estimated motion.
        jerk = np.abs(np.diff(motion, n=2, prepend=[0, 0]))
        jerk[np.convolve((votes < 3).astype(int), np.ones(3), mode='full')[:n] != 0] = 0
        jitter = local_spikes(jerk, 1.45, 4) | (jump & (distance > 8))
        # Don't report the echoes of an already reported flash or jump again.
        guard = scene | flash | exact | near | edge
        jitter &= np.convolve(guard.astype(int), np.ones(6), mode='full')[2:n + 2] == 0
        repeats = [dict(frame=start + i, matches=r['repeat']) for i, r in enumerate(rows)
                   if r['repeat'] is not None and r['repeat'] != start + i - 1]

        def flag(kind, i, j, **detail):
            issue(report, kind, 'warning', shot=c['shot'], frame=start + i, end=start + j,
                  source=c['start'] + i, seconds=round((start + i) / FPS, 5), **detail)

        if repeats:
            flag('reused_frame', repeats[0]['frame'] - start, repeats[0]['frame'] - start + 1,
                 count=len(repeats), examples=repeats[:8])
        for kind, mask in [('exact_duplicate', exact), ('near_duplicate', near), ('black', black),
                           ('dark', dark & ~black), ('white', white), ('flat', flat),
                           ('hard_cut', scene), ('flash', flash), ('jerk', jitter)]:
            for i, j in sections(mask):
                score = jerk if kind == 'jerk' else distance
                k = i + int(score[i:j].argmax())
                flag(kind, i, j, peakFrame=start + k, deltaY=round(float(delta[k]), 4),
                     deltaUV=round(float(color[k]), 4), jerk=round(float(jerk[k]), 4),
                     correlation=round(float(corr[k]), 4), luma=round(float(mean[k]), 3))
        part = dict(c, outputEnd=start + n, outputStill=start + c['still'] - c['start'],
                    luma=stats(mean), contrast=stats(std), deltaY=stats(delta[1:]), deltaUV=stats(color[1:]),
                    darkestFrame=start + int(mean.argmin()), brightestFrame=start + int(mean.argmax()),
                    maxDeltaFrame=start + 1 + int(distance[1:].argmax()) if n > 1 else None,
                    exactDuplicates=int(exact.sum()), nearDuplicates=int(near.sum()), reused=len(repeats),
                    blackFrames=int(black.sum()), darkFrames=int(dark.sum()),
                    flowSpeed=stats(np.abs(motion[votes >= 3])), motionJerk=stats(jerk[3:]))
        report['shots'].append(part)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('movie', type=Path)
    parser.add_argument('cuts', type=Path)
    parser.add_argument('--width', type=int, help='expected pixel width, default 3840 or 1920')
    parser.add_argument('--height', type=int, help='override 16:9 when --width is given')
    parser.add_argument('--threads', type=int, default=4, help='video decoder threads, default 4')
    parser.add_argument('--out', type=Path, help='save full report here, print only summary to stdout')
    parser.add_argument('--strict', action='store_true', help='fail on review warnings too')
    args = parser.parse_args()
    if args.height and not args.width:
        parser.error('--height needs --width')
    if any(x is not None and x < 1 for x in (args.width, args.height, args.threads)):
        parser.error('dimensions and thread count must be positive')
    if args.out and args.out.resolve() in (args.movie.resolve(), args.cuts.resolve()):
        parser.error('report must not replace an input')

    movie = str(args.movie.resolve())
    report = dict(file=args.movie.name, fps=FPS, flags=[])
    ff = ['ffmpeg', '-nostdin', '-hide_banner', '-nostats', '-v', 'info', '-xerror', '-copyts',
          '-threads', str(args.threads), '-filter_threads', '2']
    # Keep picture diagnostics available even if the audio build has no
    # true-peak meter, or a damaged packet table upsets the timestamp probe.
    failures = (OSError, ValueError, KeyError, sp.SubprocessError, ZeroDivisionError)
    streams = {}
    try:
        cuts, frames = edit(args.cuts)
        report.update(expectedFrames=frames, expectedSeconds=frames / FPS)
        streams = probe(movie, frames, args, report)
    except failures as exc:
        issue(report, 'verification_failed', phase='input', message=str(exc))
    if 'audio' in streams:
        try:
            check_sound(ff, movie, report)
        except failures as exc:
            issue(report, 'verification_failed', phase='audio', message=str(exc))
    if 'video' in streams:
        try:
            packet_clock(movie, streams['video'], frames, report)
        except failures as exc:
            issue(report, 'verification_failed', phase='packets', message=str(exc))
        try:
            pictures = check_picture(ff, movie, frames, report)
            inspect_edit(cuts, pictures, report)
        except failures as exc:
            issue(report, 'verification_failed', phase='video', message=str(exc))
    flags = report['flags']
    flags.sort(key=lambda item: item.get('frame', -1))
    counts = dict(Counter(f['kind'] for f in flags))
    errors = [f for f in flags if f['level'] == 'error']
    failed = bool(errors or (args.strict and flags))
    report['status'] = 'fail' if failed else 'review' if flags else 'pass'
    report['counts'] = counts
    message = json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False)
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile('w', dir=args.out.parent, encoding='utf-8', delete=False) as target:
            target.write(message + '\n')
        os.replace(target.name, args.out)
        print(json.dumps(dict(file=args.movie.name, status=report['status'], counts=counts,
                              frames=report.get('video', {}).get('decodedPTS', {}).get('count'),
                              integratedLUFS=report.get('audio', {}).get('integratedLUFS'),
                              truePeakDBTP=report.get('audio', {}).get('truePeakDBTP'),
                              errors=errors, report=str(args.out))))
    else:
        print(message)
    return int(failed)


if __name__ == '__main__':
    sys.exit(main())
