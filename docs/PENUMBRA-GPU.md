# What the GPU did for Penumbra

> **Production archive · Penumbra · 2.1 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

Look at the dark rim of the child’s visor. Tilt the hand in sunlight. Take a seed into the ergosphere and watch a second flash race around the distant city. These are three different kinds of lighting. The first uses precomputed visibility, the second uses the live scene and the third uses light travel times solved in advance.

The game runs locally on WebGL 2. The optional WebGPU light path builder has a CPU fallback. The RTX generated inputs to the browser renderer and ran the renderer itself. A player needs neither a cloud account nor a server connection. For the distinction between measured orbits and artistic choices, see [Kerr](KERR.md).

## The production run

One Voyager RTX PRO 6000 Blackwell Server Edition reported 97,887 MiB, driver 620.70.10 and compute capability 12.0. These figures describe the final asset jobs. A target in a script can differ from the count the solver reached. Timings from overlapping jobs include contention.

| In the game | Production work | What ships |
| --- | --- | --- |
| Aster’s panels, crew and Alcyone | The [visibility solver](../tools/voyager/cavity.cpp) traced both hemispheres with 65,536 directions per vertex per side. The three meshes have 39,015, 28,868 and 61,537 vertices. | 129,420 bytes in three tables. Bones, cabin lights, visor expressions and the wave move independently at run time. |
| [Light under water](../tools/eclipse/swell.md) | 128 instants × 12 shutter samples × 8,192² photons through 2,048² moving surfaces. The 103,079,215,104 launches took 104.56 s. | A 3,371,834-byte texture. Wave height, local time and the rescue remain interactive. |
| [Accretion flow](../tools/eclipse/plasma.md) | A seeded magnetohydrodynamics calculation grew through 2,048², 4,096² and 6,144² to 8,192². 4,405 adaptive steps reached time 1.10. | A 2,048² three-channel field, 3,121,054 bytes. The shader advects and lenses the field. The browser does not run an 8K plasma solver. |
| [The Far Shore](../tools/eclipse/shore.md) | 275,000 triangles, 153,657 acceleration nodes. The time box ended at 14,840 samples per pixel, after 1,139.70 seconds of sampling. | The 8,192 × 1,024 skyline and half-size light channels total 1,032,766 bytes. This is a distant quarter-turn atlas. Local geometry supplies the foreground. |
| [Returning radiation](../tools/eclipse/returning.cpp) | 1,536 radii × 2,048 polar × 8,192 azimuth samples, 3,838,965,243,681 integration steps. Of 25,769,803,776 rays, 3,857,959,835 returned to the disk, 2,281,905,218 entered the hole and 19,629,938,723 escaped. Zero exceeded the solver budget. | The [reduction](../tools/eclipse/returning.py) integrates six diffuse returns, then packs 512 radii, four steady rows and 256 delay bins into 266,240 bytes. The helmet’s [acoustic pickup](../src/voyage/penumbra/acoustic.ts) reads the same pulse response. |
| [Arrival time at the city](../tools/eclipse/broadcast.cpp) | 11 source radii at 24,576² launches each, a total of 6,643,777,536 rays. Every bin received a solution. | An additional 337,920 bytes store 11 × 48 × 320 delays relative to a common offset. |

## Sensitivity checks

The surface and plasma validation jobs compare numerical solutions before texture quantisation. The small ocean reference had GPU/CPU relative RMS of 1.26 × 10⁻⁶ and periodic exposure RMS of 1.28 × 10⁻⁷. The plasma check found combined relative L2 error of 1.53 × 10⁻⁴. Eight numerical tests passed on CUDA. The finished water atlas’ seam-to-interior RMS ratios were 1.004, 0.970 and 1.024 along time, depth and width. These checks do not establish that a particular ocean or accretion disk would look like this one.

The disk cross-check repeated all 1,536 radial rows using a new scramble, one quarter the sample count and half the integration pitch. It propagated 6,442,450,944 rays and recorded no step-budget failures. The peak of the echo stayed at 23.0625 M. Relative L2 differences from the shipping half-precision tables were 0.000364 for the four steady rows, 0.000196 for the delay field and 0.0000520 for the delay field summed over time. They measure sensitivity to those numerical choices. They are not absolute error bounds.

The city comparison used a second 6,144² grid with wider coverage per launch. The [validation script](../tools/eclipse/broadcast.py) found a maximum difference of 0.001812 M before packing. Independent equatorial integration at 768 direct arrivals found maximum error 0.001036 M in the packed table. Map time uses 300/395 seconds per M. The film uses the shipping table without repaired cells.

## What the timing runs established

These figures apply to the **2.1.0 filmed checkpoint** on the rented RTX PRO 6000. Chrome 161 used ANGLE over OpenGL ES with the NVIDIA device. The [campaign harness](../tools/eclipse/marathon.md) advances a deterministic pilot. One draw on each animation-frame callback makes wall intervals observable. It is an instrumented test under a specific driver and browser.

- **Full campaign.** 66,913 drawn frames, 126 phase transitions, 20 chapters and 20 restored entrances. The 1080p run averaged 59.229 frames per wall second. Median interval 16.665 ms, p95 17.4 ms, p99 17.7 ms. Among 66,912 intervals, 131 exceeded 33.5 ms and 78 exceeded 50 ms. The longest interval was 1,059.505 ms. Ocean and Pelagos had 34 and 30 of the intervals over 33.5 ms. The worst hitch was plainly visible in the timing data.
- **Memory.** The largest sampled JavaScript heap was 215,810,596 bytes and the final sample was 125,443,592 bytes. Maximum visible triangle count was 1,022,780. The heap figures exclude GPU memory, native code and driver allocations.
- **Short loops.** Fourteen locations per mode, 90 warm-up draws followed by 240 measured frames per location. Cold draws are reported separately. Performance mode renders internally at 1231 × 692 on the 1920 target.

| Mode | Observed wall fps across locations | Highest p95 interval | Slowest cold draw |
| --- | ---: | ---: | ---: |
| 1080p cinematic | 59.52–60.03 | 17.5 ms | 388.2 ms |
| 1080p performance | 59.99–60.02 | 17.6 ms | 372.2 ms |
| 2160p cinematic | 59.78–60.03 | 17.5 ms | 410.3 ms |

The separate throughput test lets the driver queue work. Its rate measures submission capacity and cannot predict player frame rate. GPU queries may include scheduling delays. Frame-by-frame films encode 60 images each second regardless of the time required to make them. No consumer GPU or physical headset was benchmarked.

The 2.1.1 pass was verified locally with software WebGL. Nine paired shots with the scan on and off held at 29 draws and 280,182 triangles. This controls for geometry and camera pose. Extra fragment work, dynamic shadows on the dial and the new window reflections have no new hardware timing. The [timing records](measurements/penumbra-2.1.0/) belong to the filmed 2.1.0 build. See [release measurements](../PERFORMANCE.md) for EXTENDED.

## Reproduce the assets

For ordinary play, use the [normal build](../README.md#build-and-run). All assets are in the source tree. The following is for a separate CUDA working directory with a compatible NVIDIA driver, CUDA C++ compiler, Python 3, NumPy, Pillow, SciPy and CuPy. Review the selected package versions in [foundry.sh](../tools/eclipse/foundry.sh). A local production run consumes considerable compute. The source files also describe smaller CPU proofs.

```sh
set -e
: "${WORK:?Choose an empty working directory}"
mkdir -p "$WORK"/hull "$WORK"/crew "$WORK"/lifeboat
node --import tsx tools/bake-aster.ts export "$WORK/hull"
node --import tsx tools/bake-aster.ts export "$WORK/crew" crew
node --import tsx tools/bake-alcyone.ts export "$WORK/lifeboat"
cp tools/voyager/cavity.cpp tools/eclipse/*.{cpp,h,py,sh} "$WORK/"
(
  cd "$WORK" || exit
  bash foundry.sh setup && bash foundry.sh math
  bash foundry.sh hull 65536
  bash foundry.sh ocean
  bash foundry.sh disk
  bash foundry.sh far 14840 0
  bash foundry.sh return
  bash foundry.sh city
  # Optional independent disk repeat
  source ./env.sh
  ./returning check-disk.raw 1536 1024 4096 .0065 16 311729
  python3 returning.py comparison.mesh check-disk.raw
)
node --import tsx tools/bake-aster.ts pack "$WORK/hull"
node --import tsx tools/bake-aster.ts pack "$WORK/crew" crew
node --import tsx tools/bake-alcyone.ts pack "$WORK/lifeboat"
cp "$WORK"/{plasma,swell,shore,shore-lights}.webp "$WORK"/{broadcast,returning}.mesh assets/
```

Use a fresh work directory and stop on error. The source assets stay sufficient without rebuilding the simulations. Parallel sums, CUDA versions and WebP encoders can change file hashes. For release verification, compare a clean browser build from the checked-in assets against `release.sha256`.
