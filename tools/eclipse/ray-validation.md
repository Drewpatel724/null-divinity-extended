# Penumbra • Kerr sky validation

## Reproduce the measurements

Run from the repository root after installing the project dependencies.

```sh
node_modules/.bin/tsx --test tests/kerr-reference.test.ts tests/coast-audit.test.ts
node_modules/.bin/tsx tools/eclipse/ray-test.ts > kerr-standard.json
node_modules/.bin/tsx tools/eclipse/ray-test.ts --high-latitude > kerr-high-latitude.json
```

The first command runs entirely on the CPU. The two sweeps use the repository's
local Chromium launcher and a software WebGL 2 context. Set `CHROME` to a
Chromium executable if it lives outside `/usr/bin/chromium`. The browser
context is offline. It needs `EXT_color_buffer_float` and four draw buffers.
No game build, server, sampled images or external assets are required.

The diagnostic reads `src/voyage/penumbra/kerr.frag` from disk. Pass one or
more fragment-shader paths as positional arguments to compare compatible
variants. In memory it substitutes probe directions for the camera and
records the launch constants, trajectory outcome, first photosphere contact,
number of crossings and residuals. It disables radiance and absorption to
follow the underlying trajectory to the horizon or infinity. Changing the
shader's structure may require updating the diagnostic hooks. A missing
hook stops the run.

## Geometry and conventions

The black hole has spin 0.998 about +Y. Longitude increases from +Z toward
+X. Radii use GM/c² and coordinate times use GM/c³. Angles use radians
except where the report explicitly specifies milliradians.

The CPU reference starts with a past-directed null vector measured by a
locally nonrotating observer. It lowers the vector's indices with the
Boyer–Lindquist metric. Here E = p_t and j = p_φ, so incoming photons
have physical angular momentum −j. The orbital emitter measures a photon
energy proportional to E + Ωj. Inside the ergosphere E can vanish or turn
negative. Both integrators avoid dividing by E while tracing these rays.

The CPU integrates radius, polar angle, their Mino-time velocities,
longitude and elapsed coordinate time using adaptive fourth-order
Runge–Kutta. It measures the radial first-integral defect before enforcing
that integral away from turns. Near turns it follows the smooth second-order
equation. The reference stops within 0.00001 GM/c² of the horizon. On the
outward branch it completes the last small angle at infinity using the
asymptotic tangent. It bisects photosphere crossings on the original curved
path. At zero axial angular momentum the polar coordinate can pass straight
through a pole. The reference adds π to the contact longitude wherever
sin θ is negative so it reports the physical meridian.

The shader advances reciprocal radius and a unit direction on the sphere
using a three-stage fourth-order Nyström step. It integrates frame dragging
and elapsed time by Simpson quadrature. Cubic Hermite interpolation locates
contacts and escape between steps. The CPU tests also check the perspective
mapping against Three.js unprojection, including asymmetric frusta and
temporal jitter.

## Test set and measured results

The deterministic field contains 1,251 rays at nine observer positions
from 1.15 to 26.5 GM/c². Each position samples 89 directions across the
sky, 25 nearly horizontal rays and 25 rays aimed across the disk. Another
16 equatorial rays straddle both analytic photon-orbit impact parameters
at fractional offsets of ±0.01, ±0.001, ±0.0001 and ±0.00001. The samples
deliberately emphasize the inner disk and grazing trajectories. Their
frequencies do not represent pixel coverage in a particular view.

On software Chromium with Mesa llvmpipe, 632 field rays escaped and 690
intersected the emitting range. All three presets agreed with the reference
on escape versus capture for every field ray. Halving the reference step
from 0.004 to 0.002 on 82 rays, including all 16 critical cases, changed
escape directions by at most 1.6 × 10⁻⁹ rad. Maximum normalized radial
and polar defects were below 8 × 10⁻¹². The shader's maximum launch
constant error, scaled by 1 + absolute reference value for j and Q,
was below 8 × 10⁻⁷.

| Preset | Steps, median / 95th | Escape error, 95th (mrad) | First radius error, 95th | First longitude error, 95th (rad) | Delay error, 95th (GM/c³) |
|---|---:|---:|---:|---:|---:|
| Coarse | 6 / 18 | 0.292 | 0.0209% | 0.00124 | 0.00681 |
| Regular | 8 / 25 | 0.111 | 0.0060% | 0.000447 | 0.00442 |
| Deep | 11 / 33 | 0.0546 | 0.0034% | 0.000210 | 0.00262 |

The JSON arrays give the median, nearest-rank 95th percentile and maximum.
Escape errors use rays which both solvers classify as escaped. Radius,
longitude and time errors compare matched first contacts. Time comparisons
respect the renderer's 240 GM/c³ lookback cap. Step counts measure numerical
work. Frame rates also depend on hardware, shader divergence, screen
coverage and the rest of the scene.

## High-latitude sweep and free flight

The second field uses 1,390 rays from ten positions with |cos θ| between
0.55 and the flight limit of 0.68. The radial span is 1.15 to 20.999 GM/c².
The same 16 equatorial critical probes are reported separately in both runs.
All three quality settings agreed with the reference on the 658 escapes and
567 first photosphere contacts in the high-latitude field. Halving the
reference step for 90 probes changed escape directions by at most
1.6 × 10⁻⁹ rad.

| Preset | Steps, median / 95th | Escape error, 95th (mrad) | First radius error, 95th | First longitude error, 95th (rad) | Delay error, 95th (GM/c³) |
|---|---:|---:|---:|---:|---:|
| Coarse | 6 / 17 | 0.2204 | 0.01248% | 0.001007 | 0.007316 |
| Regular | 8 / 23 | 0.08999 | 0.002964% | 0.0004427 | 0.003943 |
| Deep | 11 / 31 | 0.04815 | 0.001034% | 0.0002042 | 0.001922 |

The coast tests independently evolve the pilot's canonical momenta from
numerical derivatives of the metric. They compare position, the velocity
used to re-engage the dampers and proper time through radial and polar
turns. The closest case has negative Killing energy and stays above the
inner flight limit. A separate check reconstructs the pilot's future
momentum from weighted opposing past-directed sky rays. The stasis test
checks continuity while the pilot's local velocity components are carried
with the observer's frame. Stasis and assisted flight are game mechanics.

## Limits and interpretation

- One grazing first contact was missed in coarse and regular quality.
  Deep quality matched all field first contacts. The shader normally
  shades one face per passage, including an exit when the camera starts
  inside the slab. The reference counts both geometric faces.
  Consequently `fewer` includes deliberately suppressed second contacts.
- On the 16 critical rays the 52, 91 and 132 step limits respectively
  stopped 4, 1 and 1 rays. The report separates `exhausted` from
  `wrong`. In play an unresolved ray keeps accumulated disk and wind
  emission over the dark background. Very high winding orders remain
  sensitive to floating-point precision.
- The reference checks ray geometry. The disk thickness, local fades,
  color response, opacity, motion response and returning-light texture
  are rendering choices. These tests do not validate radiative transfer,
  fluid dynamics, exposure or physical frame rates.
