"""Build, trace, validate and encode The Far Shore. See shore.md for usage."""
import argparse
import hashlib
import io
import json
import os
import pathlib
import struct
import subprocess
import time

import numpy as np
from PIL import Image, features

VERSION = 0x53485201
SOURCE = pathlib.Path(__file__).resolve().with_suffix('.cpp')
RANGE = 1.40
FILE_NAMES = ('shore.webp', 'shore-lights.webp')


def compile_and_run(a, work):
    binary = work / ('shore-gpu' if a.gpu else 'shore-cpu')
    flags = ['-std=c++17', '-O3']
    if a.gpu:
        command = ['nvcc', *flags, '-x', 'cu', '-DGPU', '-arch=' + a.arch]
    else:
        command = ['g++', *flags, '-fopenmp', '-march=native']
    command += [str(SOURCE), '-o', str(binary)]
    print(' '.join(command), flush=True)
    subprocess.run(command, check=True)
    command = [str(binary), str(work / 'shore.raw'), str(a.width), str(a.samples), str(a.batch),
               str(a.seconds), str(a.seed), str(int(a.resume)), str(a.chunk), str(a.checkpoint)]
    print(' '.join(command), flush=True)
    environment = dict(os.environ, OMP_NUM_THREADS=str(a.threads))
    with (work / 'shore-progress.jsonl').open('a' if a.resume else 'w') as log:
        record = dict(backend='cuda' if a.gpu else 'cpu', seed=a.seed, width=a.width,
                      samples=a.samples, seconds=a.seconds, resume=a.resume, epoch=time.time())
        log.write(json.dumps(record) + '\n')
        with subprocess.Popen(command, stdout=subprocess.PIPE, text=True, env=environment) as process:
            for line in process.stdout:
                print(line, end='', flush=True)
                log.write(line)
                log.flush()
            if process.wait():
                raise RuntimeError('Shore tracer failed')


def u8(v):
    return np.rint(np.clip(v, 0., 1.) * 255.).astype(np.uint8)


def read(path):
    with path.open('rb') as f:
        version, width, height, seed, samples = struct.unpack('<5I', f.read(20))
    if (version != VERSION or width != 8*height or width % 16 or samples < 1
            or path.stat().st_size != 20 + 28*width*height):
        raise ValueError('Bad render header')
    data = np.memmap(path, dtype='<f4', mode='r', offset=20, shape=(height, width, 7))
    rgba = np.empty((height, width, 4), dtype=np.uint8)
    lights = np.empty((height//2, width//2, 3), dtype=np.uint8)
    energy = 0.
    for y in range(0, height, 48):
        tile = data[y:y+48]
        count = tile[:, :, 6]
        if np.any(tile < 0.) or not np.isfinite(tile).all() or count.max() > samples:
            raise ValueError('Invalid ray sums')
        # Divide RGB by the number of hits, not by the number of paths.
        # Coverage is stored separately. Black is a valid opaque surface.
        rgba[y:y+48, :, :3] = u8(tile[:, :, :3] / (RANGE*np.maximum(count, 1.)[:, :, None]))
        rgba[y:y+48, :, 3] = u8(count/samples)
        # Each emission basis is premultiplied by coverage. Average 2x2 in
        # linear units before quantization so isolated windows survive.
        q = tile[:, :, 3:6].reshape(-1, 2, width//2, 2, 3)
        lights[y//2:y//2+24] = u8(q.mean(axis=(1, 3))/samples)
        energy += count.sum(dtype=np.float64)
    meta = dict(width=width, height=height, samples=samples, seed=seed,
                coverage=energy/(samples*width*height), scale=RANGE,
                north='top', space='linear', base_alpha='straight', lights_alpha='integrated')
    return rgba, lights, meta


def encode(image, lossless, quality):
    f = io.BytesIO()
    Image.fromarray(image).save(f, 'WEBP', lossless=lossless, quality=quality, method=6,
                                exact=True)
    data = f.getvalue()
    decoded = np.asarray(Image.open(io.BytesIO(data)))
    if decoded.shape != image.shape:
        raise ValueError('Encoded texture shape mismatch')
    if lossless:
        if not np.array_equal(decoded, image):
            raise ValueError('WebP lost emission detail')
    elif not np.array_equal(decoded[:, :, 3], image[:, :, 3]):
        raise ValueError('Coverage changed')
    return data, decoded


def pack(work, quality):
    rgba, light, meta = read(work / 'shore.raw')
    if not .17 < meta['coverage'] < .24:
        raise ValueError('Unexpected architecture coverage')
    base, decoded = encode(rgba, False, quality)
    mask, checks = encode(light, True, 100)
    for a in (decoded[:, :, 3], checks):
        if np.any(a[:2]) or np.any(a[-2:]) or np.any(a[:, :2]) or np.any(a[:, -2:]):
            raise ValueError('Architecture touches tile seam')
    # A seam check alone would miss an empty or incorrectly oriented map.
    h, w = decoded.shape[:2]
    rows, cols = np.nonzero(decoded[:, :, 3])
    if int(rows.max()) < .919*h or int(rows.min()) > .112*h or np.any(checks.max(axis=(0, 1)) < 24):
        raise ValueError('Missing spires or incomplete emission layers')
    errors = 0.
    for y in range(0, h, 48):
        delta = decoded[y:y+48, :, :3].astype(np.float32)-rgba[y:y+48, :, :3]
        alpha = rgba[y:y+48, :, 3].astype(np.float32)/255.
        errors += np.square(delta*alpha[:, :, None]).sum(dtype=np.float64)
    meta.update(bounds=[int(cols.min()), int(rows.min()), int(cols.max()), int(rows.max())],
                rms_linear_rgb_error=RANGE/255.*np.sqrt(errors/(3*meta['coverage']*h*w)),
                mask_sums=(checks.sum(axis=(0, 1))/255.).tolist(),
                webp_quality=quality, total_bytes=len(base)+len(mask), files={})
    for name, data in zip(FILE_NAMES, [base, mask]):
        tmp = work / (name + '.tmp')
        tmp.write_bytes(data)
        tmp.replace(work / name)
        meta['files'][name] = dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
    (work / 'shore-report.json').write_text(json.dumps(meta, indent=2) + '\n')
    print(json.dumps(meta, indent=2))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('work', type=pathlib.Path, help='Directory for the renderer, checkpoint and textures')
    p.add_argument('--gpu', action='store_true', help='Use nvcc and the local NVIDIA GPU')
    p.add_argument('--arch', default='native', help='nvcc architecture')
    p.add_argument('--width', type=int, default=2048, help='Width divisible by 16, height is width/8')
    p.add_argument('--samples', type=int, default=4, help='Target samples per pixel including resumed work')
    p.add_argument('--seed', type=int, default=97531)
    p.add_argument('--batch', type=int, default=4, help='Samples per pixel between time checks')
    p.add_argument('--chunk', type=int, default=262144, help='Pixels per launch')
    p.add_argument('--seconds', type=float, default=0., help='Sampling time budget in seconds, 0 is unlimited')
    p.add_argument('--checkpoint', type=float, default=120., help='Seconds between atomic checkpoints')
    p.add_argument('--threads', type=int, choices=[1, 2], default=2)
    p.add_argument('--quality', type=int, default=95)
    p.add_argument('--resume', action='store_true', help='Continue from shore.raw in work')
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--trace-only', action='store_true', help='Write shore.raw without encoding')
    mode.add_argument('--pack-only', action='store_true', help='Encode an existing shore.raw')
    a = p.parse_args()
    if not 512 <= a.width <= 16384 or a.width % 16 or not 0 <= a.seed < 2**32 or not 1 <= a.quality <= 100:
        p.error('Unsupported width, seed or quality')
    if not a.trace_only and not features.check('webp'):
        p.error('Pillow with WebP support required')
    work = a.work.resolve()
    work.mkdir(parents=True, exist_ok=True)
    if not a.pack_only:
        compile_and_run(a, work)
    if not a.trace_only:
        pack(work, a.quality)


if __name__ == '__main__':
    main()
