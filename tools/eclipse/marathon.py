"""One uninterrupted campaign in a private browser, without DevTools.

Run marathon-stage.mjs before use. The default soak requests one draw per
animation frame. The queue mode measures throughput without a display
cadence. Only film copies pixels and invokes an encoder. Audit is a faster
input, event and persistence test with no campaign draws.
"""
import argparse
import csv
import gzip
import hashlib
import json
import math
import os
import re
import shutil
import subprocess as sp
import tempfile
import threading
import time
from fractions import Fraction
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


def require(ok, why):
    if not ok:
        raise RuntimeError(str(why))


def arguments():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('plan', choices=['soak', 'audit', 'film'])
    p.add_argument('--stage', type=Path, default=Path(__file__).resolve().parent)
    p.add_argument('--out', type=Path, required=True)
    p.add_argument('--pace', choices=['raf', 'queue'], default='raf')
    p.add_argument('--limit', type=int, default=0, help='Test only the first N frames')
    p.add_argument('--width', type=int, default=1920)
    p.add_argument('--height', type=int)
    p.add_argument('--quality', choices=['cinematic', 'auto', 'performance'], default='cinematic')
    p.add_argument('--require-timer', action='store_true')
    p.add_argument('--browser')
    p.add_argument('--angle', default=os.getenv('ANGLE', 'gl-egl'))
    p.add_argument('--software', action='store_true', help='Explicit SwiftShader test')
    p.add_argument('--no-sandbox', action='store_true')
    p.add_argument('--threads', type=int, default=6, help='FFmpeg encoder threads')
    p.add_argument('--nvenc', action='store_true', help='H.264 NVENC in place of libx264')
    p.add_argument('--crf', type=int, default=15, help='CRF for x264 or CQ for NVENC')
    p.add_argument('--preset', help='Default veryfast for x264 or p5 for NVENC')
    p.add_argument('--rate', type=float, default=13, help='Max video Mbit/s, 0 for uncapped quality')
    p.add_argument('--audio', type=Path, help='Optional full-length stereo AAC .m4a to copy alongside video')
    a = p.parse_args()
    if not a.height:
        a.height = 2 * round(a.width * 9 / 32)
    require(a.width > 0 and a.height > 0 and a.width * a.height <= 8294400, 'Invalid canvas size')
    if a.plan != 'soak':
        a.pace = 'queue'
        require(not a.require_timer, 'Only soak measures GPU time')
    if a.quality == 'auto':
        require(a.pace == 'raf', 'Auto quality needs display pacing')
    if a.plan == 'film':
        require(a.quality == 'cinematic' and not (a.width % 2 or a.height % 2),
                'Film uses fixed cinematic quality and even dimensions')
        require(a.threads > 0 and a.rate >= 0, 'Invalid encoder settings')
    if a.audio:
        require(a.plan == 'film', 'Audio is an option for the film pass')
    a.out.mkdir(parents=True, exist_ok=True)
    return a


def flags(a, profile):
    cache = Path(os.getenv('PLAYWRIGHT_BROWSERS_PATH', 'browser-cache'))
    shell = next(cache.glob('chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell'), None)
    exe = a.browser or shutil.which('chromium') or shutil.which('google-chrome') or shell
    require(exe, 'Pass --browser PATH to Chromium')
    cmd = [str(exe), '--headless', '--user-data-dir=' + profile, '--no-first-run',
           '--no-default-browser-check', '--disable-sync', '--disable-extensions',
           '--disable-background-networking', '--disable-component-update', '--no-proxy-server',
           '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
           '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
           '--disable-renderer-backgrounding', '--enable-precise-memory-info',
           '--force-device-scale-factor=1', '--mute-audio', '--hide-scrollbars',
           '--disable-dev-shm-usage', '--disable-gpu-watchdog', '--ignore-gpu-blocklist',
           '--enable-webgl', '--enable-gpu', f'--window-size={a.width},{a.height+128}']
    env = dict(os.environ, XDG_CONFIG_HOME=profile, XDG_CACHE_HOME=profile)
    if a.no_sandbox:
        cmd += ['--no-sandbox']
    if a.pace == 'queue' and not a.software:
        cmd += ['--disable-frame-rate-limit', '--disable-gpu-vsync']
    if a.software:
        env.update(LIBGL_ALWAYS_SOFTWARE='1', EGL_PLATFORM='surfaceless')
        cmd += ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    else:
        env.pop('LIBGL_ALWAYS_SOFTWARE', None)
        cmd += ['--disable-software-rasterizer']
        if a.angle != 'default':
            cmd += ['--use-gl=angle', '--use-angle=' + a.angle]
            if a.angle != 'gl':
                env['EGL_PLATFORM'] = 'surfaceless'
        if a.angle == 'vulkan':
            cmd += ['--enable-features=Vulkan', '--use-vulkan=native', '--disable-vulkan-surface']
    return cmd, env


def probe(path):
    return json.loads(sp.check_output(['ffprobe', '-v', 'error', '-show_streams',
                                      '-of', 'json', str(path)]))['streams']


def verify_audio(stream, n, prefix=False):
    require(stream['codec_name'] == 'aac' and int(stream['sample_rate']) == 48000
            and stream['channels'] == 2 and stream.get('start_pts') == 0, 'Expected stereo 48 kHz AAC')
    # A test prefix can end inside the last copied AAC packet.
    tolerance = .002 + (1024/48000 if prefix else 0)
    require(abs(Fraction(stream['time_base']) * stream['duration_ts'] - Fraction(n, 60)) < tolerance,
            'Incorrect sound duration')


def encode(a, n):
    # Stream bottom-up RGBA directly to FFmpeg. No intermediate frame files,
    # motion interpolation, supersampling, duplicate frames or shutter.
    audio = ['-an']
    if a.audio:
        streams = probe(a.audio)
        require(len(streams) == 1, 'Expected AAC-only file')
        verify_audio(streams[0], n)
        trim = ['-t', f'{a.limit/60:.9f}'] if a.limit else []
        audio = [*trim, '-i', str(a.audio), '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'copy']
    codec = (['-c:v', 'h264_nvenc', '-preset', a.preset or 'p5', '-rc', 'vbr', '-cq',
              str(a.crf), '-b:v', str(int(a.rate*800000))] if a.nvenc else
             ['-c:v', 'libx264', '-preset', a.preset or 'veryfast', '-crf', str(a.crf)])
    if a.rate:
        codec += ['-maxrate', str(int(a.rate*1e6)), '-bufsize', str(int(a.rate*2e6))]
    convert = ('vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:'
               'flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,'
               'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709')
    return sp.Popen(['ffmpeg', '-hide_banner', '-v', 'error', '-nostdin', '-y',
                     '-filter_threads', str(min(a.threads, 4)), '-f', 'rawvideo',
                     '-pix_fmt', 'rgba', '-video_size', f'{a.width}x{a.height}',
                     '-framerate', '60', '-i', 'pipe:0', *audio, '-vf', convert,
                     *codec, '-threads', str(a.threads), '-g', '120', '-color_range', 'tv',
                     '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
                     '-video_track_timescale', '60000', '-movie_timescale', '60000', '-movflags', '+faststart',
                     str(a.out / 'campaign.partial.mp4')], stdin=sp.PIPE)


def verify_video(a, n):
    path = a.out / 'campaign.partial.mp4'
    streams = probe(path)
    require(len(streams) == 1 + bool(a.audio), 'Incorrect stream count')
    if a.audio:
        verify_audio(streams[1], n, bool(a.limit))
    stream = streams[0]
    for k, v in dict(codec_name='h264', width=a.width, height=a.height, nb_frames=str(n),
                     avg_frame_rate='60/1', start_pts=0, r_frame_rate='60/1',
                     color_space='bt709', color_range='tv', color_transfer='bt709',
                     color_primaries='bt709', pix_fmt='yuv420p').items():
        require(stream.get(k) == v, (k, stream.get(k), v))
    require(Fraction(stream['time_base']) * stream['duration_ts'] == Fraction(n, 60),
            'Incorrect encoded duration')
    path.replace(a.out / ('campaign-prefix.mp4' if a.limit else 'campaign.mp4'))


def stats(values):
    s = sorted(values)
    if not s:
        return None
    return dict(n=len(s), mean=round(sum(s)/len(s), 3), worst=s[-1],
                **{'p'+str(q): s[math.ceil(q/100*len(s))-1] for q in (50, 95, 99)})


def report(a, result, reference, settings, hashes, raw):
    rows = result.pop('rows')
    n = a.limit or reference['cut']['end']
    require(result['settings'] == settings and n == len(rows) == result['frames'], 'Pass mismatch')
    require(result['readbacks'] == raw == (n if a.plan == 'film' else 0), 'Readback count')
    require(result['drawn'] == (0 if a.plan == 'audit' else n), 'Display count')
    require(result['proof']['complete'] == (n == reference['cut']['end']), 'Incomplete witness')
    result['sha256'] = hashes
    result['hardwareRun'] = not a.software and a.plan != 'audit'
    result['simulatedSeconds'] = n/60
    # Include the completion fence in throughput, but do not report its
    # drain time as an additional display interval in the distribution.
    result['throughputFps'] = round(n*1000/result['elapsedMs'], 3) if a.plan != 'audit' else None
    result['lastDrainMs'] = rows[-1][0]
    chapters = reference['chapters']

    def section(lo, hi):
        group = rows[lo:hi]
        wall = [r[0] for r in rows[lo:min(hi, n-1)]]
        longest = burst = 0
        for dt in wall:
            burst = burst+1 if dt > 20 else 0
            longest = max(longest, burst)
        return dict(start=lo, end=hi, interval=stats(wall), cpu=stats(r[1] for r in group),
                    renderSubmit=stats(r[2] for r in group), gpu=stats(r[3] for r in group if r[3] >= 0),
                    over20=sum(t > 20 for t in wall), over33=sum(t > 33.5 for t in wall),
                    over50=sum(t > 50 for t in wall), longestOver20=longest, maxDraws=max(r[4] for r in group),
                    maxTriangles=max(r[5] for r in group))
    if a.plan != 'audit':
        result['summary'] = section(0, n)
        if n > 120:
            result['afterFirstTwoSeconds'] = section(120, n)
        result['slowestIntervals'] = sorted(range(n-1), key=lambda i: -rows[i][0])[:25]
        result['chapters'] = {c['id']: section(c['frame'], min(n, chapters[i+1]['frame']
                              if i+1 < len(chapters) else n))
                              for i, c in enumerate(chapters) if c['frame'] < n}
        with gzip.open(a.out / 'frames.csv.gz', 'wt', encoding='ascii', newline='') as stream:
            writer = csv.writer(stream)
            writer.writerow(['frame', *result['headers']])
            for i, row in enumerate(rows):
                writer.writerow([i, *row])
    if a.plan == 'film':
        verify_video(a, n)
        result['encoding'] = dict(encoder='h264_nvenc' if a.nvenc else 'libx264',
                                  quality=a.crf, maxMbps=a.rate, audio=bool(a.audio))
    (a.out / 'report.json').write_text(json.dumps(result, indent=1)+'\n')
    print('FINISHED', a.plan, n, 'frames', len(result['proof']['through']), 'chapters',
          'throughput', result['throughputFps'], 'gpu', result.get('summary', {}).get('gpu'))


def run(a):
    settings = dict(plan=a.plan, pace=a.pace, width=a.width, height=a.height, quality=a.quality,
                    software=a.software, limit=a.limit, requireTimer=a.require_timer)
    names = ['index.html', 'main.css', 'movie.js', 'marathon.js', 'marathon-ref.json',
             'air.webp', 'firmament.webp', 'tide.webp', 'drops.webp', 'plasma.webp',
             'shore.webp', 'shore-lights.webp', 'swell.webp']
    files = {k: (a.stage/k).read_bytes() for k in names}
    hashes = {k: hashlib.sha256(b).hexdigest() for k, b in files.items()}
    reference = json.loads(files['marathon-ref.json'])
    require(0 <= a.limit < reference['cut']['end'], 'Use --limit for a strict prefix only')
    files['settings.json'] = json.dumps(settings).encode()
    files['index.html'] = files['index.html'].replace(
        b'</body>', b'<script defer src="./marathon.js"></script></body>')
    files['surface.html'] = (f'<!doctype html><style>*{{margin:0;border:0;overflow:hidden}}</style>'
        f'<iframe width="{a.width}" height="{a.height}" src="/?fixed&amp;take=campaign"></iframe>').encode()
    done = threading.Event()
    result, failures = [], []
    encoder = None
    raw, progress = 0, time.monotonic()

    class Server(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def respond(self, data=b'', suffix='txt'):
            mime = {'html': 'text/html; charset=utf-8', 'js': 'text/javascript; charset=utf-8',
                    'css': 'text/css', 'webp': 'image/webp', 'json': 'application/json', 'mp3': 'audio/mpeg'}
            self.send_response(200)
            self.send_header('Content-Type', mime.get(suffix, 'text/plain'))
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
            self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
            self.send_header('Content-Security-Policy', "default-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-eval'; connect-src 'self'")
            self.end_headers()
            if data:
                self.wfile.write(data)

        def do_GET(self):
            key = urlsplit(self.path).path[1:] or 'index.html'
            if key == 'favicon.ico' or key.endswith('.mp3'):
                self.respond(suffix='mp3')
            elif key in files:
                self.respond(files[key], key.rsplit('.', 1)[-1])
            else:
                self.send_error(404)

        def do_POST(self):
            nonlocal raw, progress
            try:
                require(self.headers.get('Origin') == origin, 'Non-local request')
                size = int(self.headers['Content-length'])
                require(0 < size <= 32*1024**2, 'Unexpected body size')
                body = self.rfile.read(size)
                require(len(body) == size, 'Short upload')
                if self.path in ('/fail', '/finish'):
                    result.append(json.loads(body))
                    self.respond()
                    done.set()
                    return
                if self.path in ('/device', '/progress'):
                    print(self.path, json.loads(body), flush=True)
                elif re.fullmatch(r'/raw/\d+', self.path):
                    require(encoder and self.path == '/raw/'+str(raw) and size == a.width*a.height*4,
                            ('Unexpected frame', self.path, size, raw))
                    require(encoder.stdin.write(body) == size, 'Short FFmpeg write')
                    raw += 1
                else:
                    raise ValueError('Unexpected request')
                progress = time.monotonic()
                self.respond()
            except Exception as error:
                failures.append(str(error))
                done.set()

    with ThreadingHTTPServer(('127.0.0.1', 0), Server) as server:
        origin = 'http://127.0.0.1:'+str(server.server_port)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            if a.plan == 'film':
                encoder = encode(a, reference['cut']['end'])
            with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile, (a.out/'browser.log').open('w') as log:
                cmd, env = flags(a, profile)
                chrome = sp.Popen([*cmd, origin+'/surface.html'], env=env, stdout=log, stderr=sp.STDOUT)
                try:
                    while not done.wait(.5):
                        require(chrome.poll() is None, 'Browser exited. See browser.log')
                        require(time.monotonic()-progress < 240, 'No browser progress in 240 seconds')
                        require(not encoder or encoder.poll() is None, 'Encoder exited early')
                    require(not failures, failures)
                    require(result and 'error' not in result[0], result[0] if result else 'Missing report')
                finally:
                    chrome.terminate()
                    try:
                        chrome.wait(timeout=10)
                    except sp.TimeoutExpired:
                        chrome.kill()
                        chrome.wait()
        finally:
            server.shutdown()
            if encoder:
                encoder.stdin.close()
                require(encoder.wait(timeout=180) == 0, 'Encoder failed')
    report(a, result[0], reference, settings, hashes, raw)


if __name__ == '__main__':
    run(arguments())
