"""Package the existing uninterrupted Web Audio mix for marathon.py film."""
import argparse
import json
import math
import re
import subprocess as sp
from fractions import Fraction
from pathlib import Path


def inspect(path, codec):
    streams = json.loads(sp.check_output(['ffprobe', '-v', 'error', '-show_streams',
                                          '-of', 'json', str(path)]))['streams']
    track, = streams
    if track['codec_name'] != codec or track['sample_rate'] != '48000' or track['channels'] != 2:
        raise ValueError('Expected stereo 48 kHz '+codec)
    return Fraction(track['time_base']) * track['duration_ts'] * 48000


def measure(path):
    proc = sp.run(['ffmpeg', '-hide_banner', '-nostats', '-nostdin', '-threads', '1',
                   '-filter_threads', '1', '-i', str(path),
                   '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'],
                  stderr=sp.PIPE, text=True, check=True)
    summary = proc.stderr.rsplit('Summary:', 1)[-1]
    def field(key):
        m = re.search(r'\b'+key+r':\s+(-?[\d.]+)', summary)
        if not m:
            raise ValueError('Cannot measure '+key)
        return float(m[1])
    return dict(LUFS=field('I'), dBTP=field('Peak'), LRA=field('LRA'))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('wave', type=Path)
    p.add_argument('output', type=Path)
    p.add_argument('--fade', type=float, default=0, help='Optional fade in final seconds')
    a = p.parse_args()
    cut, = json.loads(Path(__file__).with_name('campaign.json').read_text())
    samples = 800 * (cut['end'] - cut['start'])
    if inspect(a.wave, 'pcm_f32le') != samples:
        raise ValueError('Campaign duration mismatch')
    if not 0 <= a.fade < samples/48000 or a.output.suffix != '.m4a':
        raise ValueError('Expected .m4a and valid end fade')
    a.output.parent.mkdir(parents=True, exist_ok=True)
    temp = a.output.with_suffix('.partial.m4a')
    levels = measure(a.wave)
    print('Game mix', levels, flush=True)
    # Only reduce gain if necessary, always by a constant across the full
    # recording. No dynamics processing or changes to scene transitions.
    gain = min(0, -1.5-levels['dBTP'])
    fade = round(48000*a.fade)
    for _ in range(3):
        chain = f'volume={gain:.2f}dB'
        if fade:
            chain += f',afade=t=out:ss={samples-fade}:ns={fade}'
        sp.run(['ffmpeg', '-v', 'error', '-nostdin', '-threads', '1', '-filter_threads', '1',
                '-y', '-i', str(a.wave), '-af', chain, '-c:a', 'aac', '-b:a', '256k',
                '-ar', '48000', '-threads', '1', '-movie_timescale', '48000',
                '-movflags', '+faststart', str(temp)], check=True)
        if abs(inspect(temp, 'aac') - samples) > 1:
            raise ValueError('AAC sample count mismatch')
        rendered = measure(temp)
        if rendered['dBTP'] <= -1:
            break
        gain -= rendered['dBTP'] + 1.35
    else:
        raise ValueError('AAC true peak remains high')
    if not math.isfinite(rendered['LUFS']) or rendered['LUFS'] <= -65:
        raise ValueError('Silent mix')
    temp.replace(a.output)
    report = dict(samples=samples, source=levels, gainDB=round(gain, 2), fadeSamples=fade, encoded=rendered)
    a.output.with_suffix('.audio.json').write_text(json.dumps(report, indent=1)+'\n')
    print('Packaged', a.output, report)


if __name__ == '__main__':
    main()
