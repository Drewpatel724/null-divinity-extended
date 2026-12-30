# Penumbra • Local plasma and GPU bake

`plasma.py` generates the three correlated data channels sampled by `uRing`.
Keep the Python files and `plasma.h` together. The simulation starts from
periodic shear layers, reversing current sheets and smooth seeded velocity,
flux and gas perturbations. There are no input images or random kicks during
evolution. The shader supplies orbital motion, retarded time and light
transport. The bake supplies a single snapshot of the local turbulence.

## Running the checks

Use a writable working directory for the output files. Commands below
start in `tools/eclipse`. Both backends use NumPy and Pillow with WebP
support. CPU operation also needs a Linux C++14 compiler with OpenMP and
benefits from SciPy for single-precision FFTs. The CUDA path needs CuPy
matching the installed CUDA driver and runtime, including NVRTC and cuFFT.
CuPy compiles the header on the device's host. No separate build is needed.

```sh
python3 test-plasma.py -v
python3 plasma_check.py --report check-cpu.json
```

Run these on the target machine before the long bake. The first command
includes a short CPU versus GPU comparison and needs the CPU compiler too.

```sh
python3 test-plasma.py --cuda -v
python3 plasma_check.py --cuda --report check-cuda.json
python3 plasma.py --cuda --grid 6144 --steps 32 --progress 1 --report timing.json
```

## Production

The middle preset is a starting point for a 96 GB RTX PRO 6000. It evolves
6144² samples at the finest level, then band-limits the three physical fields
to 2048². The final time of 1.10 selects rolled-up Kelvin–Helmholtz layers
while much of the original azimuthal structure survives.

```sh
python3 plasma.py --cuda --warmup 1536:.22,3072:.48,4096:.72 \
  --grid 6144 --until 1.10 --size 2048 --checkpoint plasma.npz \
  --save-every 75 --out disk.webp --preview diagnostic.png --report plasma.json
```

Choose the grid using actual stage timing. For a first estimate, multiply
the last column by the measured milliseconds per step for each level and
sum the products. The estimates assume a characteristic speed of 2.5 and
the default Courant factor. Allow for first-run compilation, FFT planning,
checkpoint writes and WebP compression. The final stage usually costs most.
No wall-time guarantee follows from the card model alone.

| Final grid | `--warmup` | Estimated steps in order |
|---:|---|---:|
| 4096 | `1024:.20,2048:.43` | 161, 370, 2157 |
| 6144 | `1536:.22,3072:.48,4096:.72` | 266, 628, 773, 1835 |
| 8192 | `2048:.20,4096:.50,6144:.82` | 322, 966, 1546, 1803 |

Each warm-up pair gives a grid and an **absolute** end time. Refinement
zero-pads the current spectrum, retaining phase and amplitude. Omitting
`--warmup` evolves the entire interval at the final resolution. Progress
reports include the current step cost and estimated seconds left in the
current stage. `--steps` caps additional steps. For a timing run, omit the
export flags. A 6144 checkpoint takes about 256 MiB and an 8192 checkpoint
about 455 MiB. Allow space for two during the atomic replacement.

To continue, repeat the bake command with `--resume plasma.npz`. The file
preserves the fields, time, step count, physical parameters and Courant
factor. Earlier stages are skipped. Lower `--cfl` if needed. To re-export
a completed checkpoint, use the same final grid and end time. A small
CPU-only example uses `python3 plasma.py --grid 384 --threads 2 --size 256
--out test.webp --preview test.png`.

Inspect `plasma.json`. Kinetic plus fluctuating magnetic energy plus mean
heat (`total`) and tracer variance should decrease over developed stages.
The uniform guide's constant energy is omitted. The `tail` fraction measures
the share of vorticity and current power above 80% of the retained cutoff.
A persistent buildup there or a sustained increase of total energy warrants
checking a smaller Courant factor or a finer grid before shipping. The
report also gives the source hash, stage coefficients and timings, maximum
sampled wave speed, encoded SHA-256 and per-channel quantization error.

## Equations and scope

This is 2D incompressible resistive magnetohydrodynamics on a periodic
square of side 2π, in dimensionless Alfvén units. With ∇⊥ = (∂y, −∂x),
velocity u = ∇⊥ψ and magnetic field B = ∇⊥A + (B₀, 0) are solenoidal by
construction. Vorticity ω = −Δψ, current j = −ΔA, rate of strain
S = (∇u + ∇uᵀ)/2, and heating P = ηj² + 2ν S:S. The resolved equations are

```text
∂t ω = −∇·(uω − Bj) + νΔω
∂t A = ux By − uy Bx + ηΔA
∂t q = −u·∇q + κΔq
∂t H = −u·∇H + χΔH + P − λH
```

Here q traces gas loading and H stores heat while advecting and cooling.
The model omits compressibility, vertical structure, radiation feedback and
relativistic fluid forces. Neither the loading tracer nor H changes the
fluid momentum. These fields are visual inputs to the photosphere model.

The solver forms quadratic terms in physical space, retaining |k| < K = N/3
after each stage to prevent quadratic aliasing. Each right-hand side uses
one batch of 12 inverse and one batch of five forward real transforms.
Third-order Kutta integration treats diffusion and cooling by integrating
factors. The adaptive step is at most 1.06 / (K max |u ± B|), below the
linear imaginary-axis RK3 stability limit √3 / (K max |u ± B|).
This local timestep criterion alone cannot prove nonlinear stability.

Defaults are B₀ = 0.093, ν = 0.27 K⁻¹·¹, η = ν/1.21, κ = 0.67ν,
χ = 1.33ν and λ = 3.9. A spectral viscosity of 10ν (|k|/K)¹² supplements
all four diffusivities near the cutoff. It dissipates unresolved structure
without supplying artificial heat. Refinement changes the dissipative
scale, so different grid presets need not agree pointwise.

## Independent numerical check

`plasma_check.py` compares the production vorticity and magnetic potential
solver with a separate double-precision NumPy implementation. The reference
advances u, B, q and H by classical RK4 with explicit diffusion, projects
momentum perpendicular to each wavevector to remove pressure and evaluates
products on a 96² mesh. Both retain the same 48² calculation's disk |k| < 16.
A fresh random field occupies modes 3 ≤ |k| ≤ 9, with guide field 0.24.
The comparison uses physical fields at t = 0.24. The combined error is
the Euclidean norm of the difference divided by the reference norm.

| CPU production steps | Combined relative error | Observed order |
|---:|---:|---:|
| 7 fixed | 1.112 × 10⁻⁴ | — |
| 14 fixed | 1.601 × 10⁻⁵ | 2.80 |
| 28 fixed | 2.429 × 10⁻⁶ | 2.72 |
| 7 adaptive | 1.533 × 10⁻⁴ | — |

Doubling reference steps from 48 to 96 changed the solution by 1.72 × 10⁻⁹.
The adaptive energy fraction was 0.713993 versus 0.713999 for 28 fixed steps.
Single-precision rounding limits further temporal convergence. These local
CPU measurements check the discretization. CUDA accuracy and throughput
must be measured on the target hardware.

`test-plasma.py` also checks a traveling Alfvén wave, viscous and resistive
heat balance, ideal nonlinear invariants, divergence, spectral support,
a longer shear instability, periodic reduction, checkpoint continuation,
grid refinement and WebP decoding.

## Texture contract

Sample as linear data with repeat wrapping on both axes, linear filtering
and mipmaps. X follows the initial jets and Y crosses them. Sampling at a
different longitude simply moves the periodic cut. The RGB planes contain
positive, area-filtered signals normalized independently by their means.
The tone curves below use those normalized values s.

| Plane | Physical signal | Stored value |
|---|---|---|
| R | exp(clamp(0.804 q, −6, 6)) | 1 − exp(−0.642 s) |
| G | λH + 0.244 P | 1 − exp(−0.884 √s) |
| B | squared magnetic strength | 1 − exp(−0.991 s⁰·⁶⁵⁵) |

The default budget is 3,750,000 bytes. If needed, a scalar quantizer reduces
the levels before **lossless RGB WebP** coding. The encoder checks decoded
bytes exactly to avoid chroma mixing. `--max-bytes 0` keeps all 256 levels.
Only `disk.webp` goes to the shader. The optional PNG visualizes unquantized
fields in false color.
