# The Ocean Above • moving sunlight

A twelve-second field of refracted light repeats in two horizontal
directions and in time. The baker traces photons from a finite stellar
disc through a moving surface. It needs no source images. The game
samples the result on the suspended water, living colony and architecture.

## Run the checks and a CPU proof

Use Python 3.10 or later, NumPy, Pillow with WebP support and a C++14
compiler. The example writes outside the source tree. Start in
`tools/eclipse` and keep `swell.py`, `swell.h` and `swell_check.py` together.

```sh
mkdir -p work
python3 swell_check.py --report work/check-cpu.json
python3 -u swell.py --checkpoint work/proof.npz \
  --out work/proof.webp --report work/proof.json
```

The default proof uses a 512² wave grid, one incoming photon per cell
at each of four shutter times, and 128 frames. The C++ routine runs
on one CPU thread. The same routine compiles as a CUDA kernel. The GPU
path also needs CuPy with matching CUDA libraries and a working NVRTC
compiler. Its independent checks include a short CPU comparison.

## Scale the run

```sh
python3 swell_check.py --cuda --report work/check-cuda.json

python3 -u swell.py --cuda --grid 2048 --subdiv 4 --shutter 12 \
  --checkpoint work/sea.npz --stop-after 3

python3 -u swell.py --cuda --grid 2048 --subdiv 4 --shutter 12 \
  --checkpoint work/sea.npz --resume \
  --out work/swell.webp --report work/swell.json
```

The three-frame timing run includes compilation and initial FFT planning.
The full example launches 103,079,215,104 photons. Each shutter sample
uses a new 2048² surface and an 8192² stratified launch plane. To
estimate remaining compute time, divide the remaining photon count by
the measured throughput. Reserve time for encoding, validation and
checkpoint I/O. For one quarter of the photons, choose `--subdiv 2` with
a new checkpoint. A smaller `--chunk` bounds individual kernel launches.
It defaults to 4,194,304 photons.

A checkpoint contains completed frames in linear irradiance units. The
first frame, every `--progress` interval and the last frame are saved by
atomic replacement. `--stop-after` counts total frames, including any
loaded at startup. Resume with identical source files, model, sampling
settings and backend. A full checkpoint takes about 32 MiB. Keep room
for a second copy during writes. Compare two compatible runs or re-encode
without invoking the photon tracer using

```sh
python3 swell.py --checkpoint work/sea.npz --pack-only \
  --compare work/proof.npz --out work/swell.webp \
  --report work/comparison.json
```

Comparison uses all overlapping raw frames. The reported relative RMS
difference divides the norm of the difference by the norm of the main
checkpoint. On CUDA, parallel updates of floating-point sums can vary
slightly across runs. The asset checksum identifies a particular encoding.

## The moving surface

The 64 m square uses gravity 8.24 m/s² from the [vault tide](../../src/voyage/ocean/tide.ts)
and water depth 8.30 m. Two directional JONSWAP spectra have peak periods
3.25 s and 2.61 s, enhancement factors 3.3 and 2.2, and relative powers
0.74 and 0.26 before short-wave damping. The headings are −0.42 and
−2.26 radians from +X toward +Z. The forward cosine raised to the
eighth and fifth powers, respectively, spreads the two trains.

For wavenumber magnitude $k$, use
$\omega^2=gk\tanh(kh)$ at depth $h$. The spectral density in
the Cartesian wave plane includes the Jacobian
$(d\omega/dk)/k$. A smooth cutoff multiplies the energy by
$\exp[-(k/2.64)^6]$. The same seeded complex amplitudes and physical
bandwidth apply at every grid size. Density is scaled so the RMS slope
averaged over a complete loop and patch is 0.139.

Each mode's angular frequency snaps to the nearest multiple of $2\pi/12$.
Conjugate pairing and three real inverse FFTs give elevation and both
horizontal derivatives at every shutter sample. The snap changes wave
speeds. It makes all three fields periodic across the join without
crossfading unrelated wave states.

## Transport to the receiver

A photon starts at a stratified horizontal position. The stellar disc
has angular radius 0.00465 rad. Its directions are uniform in solid angle
and centred on the chapter's sun. A projected-area weight accounts for
which slopes face the light. The air-facing unit normal $N$ comes from
the two interpolated slopes. For direction $S$ toward the sun, define
$\eta=1/1.333$, $c_i=N\cdot S$ and
$c_t=\sqrt{1-\eta^2(1-c_i^2)}$. The transmitted direction is

```math
d=-\eta S+(\eta c_i-c_t)N .
```

The path to a plane at mean depth $h$ is $(h+\mathrm{elevation})/(-d_y)$.
Unpolarized Fresnel transmission and exponential attenuation with
coefficient 0.022 m⁻¹ weight the photon. Each footprint deposits energy
in four adjacent receiver cells, wrapping at the edges. The reference
unit is the transmitted irradiance of a flat surface under the central
ray. There is no frame-by-frame gain adjustment.

The physical exposure spans one frame centred on the sample time.
Reusing the same spatial and angular jitter across frames suppresses
temporal sampling noise. A cyclic three-tap filter with weights
0.19, 0.62 and 0.19 reduces flicker before storage.

## Runtime and format

The atlas is a lossless grayscale WebP with eight 256² tiles across.
Frames run left to right, then top to bottom. The first row in each
tile is the lowest local Z. The production shape is 2048 × 4096.
The encoder rounds $\sqrt{\min(I/9,1)}$ to a byte lattice, starting
with a spacing of four codes and increasing it only to meet the
3,950,000-byte limit. It checks every decoded channel. Quantization
and highlight clipping occur before the lossless compression.

The [loader](../../src/voyage/ocean/swell.ts) reads strips through a
small canvas and extracts one channel. The chapter uploads an R8 3D
texture with repeat wrapping and mipmaps. Time is the third axis.
The first frame is centred at zero. Sampling uses
$\operatorname{fract}(t/12)+0.5/N$ for $N$ frames, with $t$
taken from the [local water clock](../../src/voyage/ocean/sim.ts).
This clock includes the simulation's substep remainder and signed
history. Stereo, reflection and alternate-age draws all read it without
advancing it. The texture is released when the chapter ends. If a
browser blocks canvas readback the original tide light remains available.

The [shader](../../src/voyage/ocean/water.glsl) projects along the central
refracted direction. One optical metre covers two map metres. One
filtered sample supplies direct light on the architecture, colony and
vault. To preserve the local exposure, the original materials receive
7.28 times the squared sample. The creature's thin mantle scatters a
bounded fraction of that light on both faces. The haze integrates a broad, moving cloud
mask and uses filtered sunlight near the extinction-weighted centre of
the path. Reduced quality uses the spatial mean for that haze term.
The original tide raster still supplies wave normals and foam.

## Local numerical checks

The CPU checks below use the default seed. They constrain the
implementation at representative points. They do not give global
error bounds for the rendered image.

| Check | Result |
| --- | --- |
| Sampled height and slope against direct sums of travelling modes | Largest absolute component difference 4.13 × 10⁻⁷ or less |
| Full-loop measured RMS slope | 0.139000 |
| RMS surface height | 0.17049 m |
| Energy-weighted RMS shift from snapping angular frequencies | 0.1651 rad/s |
| Central ray through a perfectly flat sea | Mean 1.000000, standard deviation 1.37 × 10⁻⁶ |
| Tilted normals and interpolated heights against a separate double-precision vector refraction calculation | Relative RMS difference 5.38 × 10⁻⁶ |
| Repeated exposure twelve seconds apart, including a negative frame index | Identical on CPU |

For a single fixed wave state at 0.78125 s, increasing the incoming
photon grid from 256² through 512², 1024² and 2048² reduced relative
RMS difference from a 4096² evaluation to 26.61%, 8.80%, 2.92% and
1.21% respectively. This check holds the 512² surface grid fixed.

The complete CPU proof used 134,217,728 rays. Its first frame differed
by 4.45% relative RMS from a separate CPU frame at the full 2048² wave
grid, 8192² launch plane and twelve shutter times. This comparison
precedes cyclic filtering and quantization. The proof's encoded energy
averaged 0.99389 after decoding, with 0.093% of samples clipped. The
RMS change across the temporal seam was 1.004 times the average
frame-to-frame change. The X and Z boundary ratios were 1.026 and
0.971. An interrupted and resumed run produced identical WebP bytes.

## Scope

This is a periodic local model of light under short gravity waves.
The spectrum uses linear waves and an empirical short-wave cutoff.
Refraction includes one crossing, one effective wavelength and a
single receiving depth. It omits wave breaking, self-shadowing,
diffraction, multiple scattering and spectral dispersion. The game
projects this light field over its much larger curved habitat.
Its optical geometry does not solve a new photon path from the actual
moving ceiling to each object. The interactively driven breaker and
the finite-volume tide remain separate simulations.
