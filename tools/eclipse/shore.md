# The Far Shore

One WebP pair holds one quarter turn of the city. The CPU and CUDA paths share the geometry, ray traversal, materials, sampler and transport code in `shore.cpp`. The game only needs the two textures.

## Build and inspect

The baker uses Python 3 with NumPy and a WebP-enabled Pillow. Use g++ with C++17 and OpenMP for a local proof, or nvcc with C++17 on a CUDA host. The first argument is an output directory. Use a different directory per build or continue from its checkpoint.

```sh
python3 tools/eclipse/shore.py work/proof --width 2048 --samples 4
python3 tools/eclipse/shore.py work/city --gpu --width 8192 --samples 16384 --batch 8 --seconds 1080
```

The second command aims for 18 minutes of sampling. It stops at the earlier of the sample target or estimated time budget. This is a soft limit. It always finishes a whole batch, even the first one. Allow extra time for compilation, tree construction, checkpoint writes and encoding. Throughput depends on the device. `--arch native` is the default. Shorten `--chunk` from 262144 pixels if individual kernel launches are too long. Reduce `--batch` for finer time checks. CPU mode caps OpenMP at two threads.

Each sampling checkpoint is written to a temporary file and renamed to `shore.raw`. The default interval is 120 seconds. A final checkpoint is always written. Use `--checkpoint 0` for just the final file. Use `--resume` to extend a trace with the same source, sampler seed, size and backend. The target is cumulative and the timer restarts. The example below starts with a short pilot and continues from it.

```sh
python3 tools/eclipse/shore.py work/probe --gpu --width 8192 --samples 32 --batch 4 --trace-only
python3 tools/eclipse/shore.py work/probe --gpu --width 8192 --samples 16384 --batch 8 --seconds 940 --resume
python3 tools/eclipse/shore.py work/probe --pack-only --quality 95
```

The last command re-encodes an existing trace without launching the renderer. The quality parameter applies to base RGB. Alpha and the three light channels use lossless WebP coding. A width of 6144 with height 768 is also supported. The final packed size is in `shore-report.json`.

The raw checkpoint contains five little-endian 32-bit unsigned integers followed by scanline-ordered binary32 values. Its header holds version, width, height, seed and accumulated samples per pixel. Each pixel holds sums of RGB radiance, the three light bases, and the number of covered primary rays. An 8192 × 1024 checkpoint takes 224 MiB plus its header. Allow space for a second copy during an atomic save. Header checks detect incompatible dimensions, seed and format. Rebuild after changing the scene. The file has no source fingerprint.

## Coordinates and transfer

The view covers π/2 in azimuth, increasing to the right, and 0.19 radians in latitude. Zero latitude is at image centre. **North is the top row**. The vertical extent is ±0.095 radians. Longitude is periodic across four quadrants with clear space at both ends. Outside the latitude range, use zero or clamp to the transparent edge. The atlas stores no stars, sky or background glow.

Use linear data textures with `THREE.NoColorSpace` and `flipY = true` for a conventional HTML image source. Use mipmaps. The encoded base RGBA uses straight alpha. Set `premultiplyAlpha = true` on the base texture before upload so coverage-weighted colours filter together. Leave the RGB light map unmodified. When loading with ImageBitmap, request the corresponding orientation and premultiplication on the bitmap itself.

| Map | Format | Sampling |
| --- | --- | --- |
| `shore.webp` | Straight RGBA, linear | Multiply RGB by 1.4. A is geometric coverage. |
| `shore-lights.webp` | Linear RGB at half width and height | R warm cabins, G cool work lights, B receiver flares and strips. Includes coverage and indirect light. |

One possible blend for premultiplied upload follows. The time-dependent gains may differ by channel, district and azimuth. The base alone shows the dormant city with its essential running lights. Integrate the response as an additive source, preserving its coverage.

```glsl
vec2 uv = vec2(fract(phi * (2.0 / 3.14159265)), 0.5 + latitude / 0.19);
vec4 factory = texture(shore, uv);
vec3 emit = texture(shoreLights, uv).rgb * response;
vec3 lights = emit.r * vec3(2.4, 1.0, .29)
            + emit.g * vec3(.18, 1.0, 1.91)
            + emit.b * vec3(2.7, 1.84, .85);
vec3 incoming = (1.0 - factory.a) * background + 1.4 * factory.rgb + lights;
```

If using a straight-alpha GPU texture, multiply the base RGB term by factory.a in the shader. Keep the light term unchanged. An explicit ray footprint or gradients computed before wrapping prevent the seam from inflating the mip level. The projected location of the main receiver is near u = 0.414. The needle under the factory is near 0.54 and the drydock is near 0.84.

## Geometry and transport

The construction grid bends around a cylinder with radius 8192 / (π/2) units. At an orbital radius of 25.6 M with M = 300 metres this places a grid unit at about 1.47 metres. The long shields are subdivided to track the orbital arc. Tilted radiator blades, stepped pressure hulls, suspended towers, split induction rings, trussed spans and service vessels are triangle meshes. Layered coatings carry the individual cabin cells. A surface-area heuristic tree accelerates both primary and shadow rays. No silhouettes are painted into the output.

Every primary sample uses a digital shift of a progressive 2-D Sobol net. Direct illumination includes finite amber and cold disks with shadow tests. Additional transport follows diffuse or rough GGX reflections for up to four surface interactions, with Fresnel weighting and probabilistic termination. The environment reflects a luminous ribbon on the inner faces. The shadowed hulls collect bounced light from the actual emissive geometry. The three response channels accumulate through the same geometry using mean RGB throughput, which lets the game colour the returning pulse.

This is a radiance atlas for distant scenery. Depth, occlusion and reflections are baked from one central perspective. The gameplay shader supplies lensing and delayed illumination. It cannot recover parallax within the city or motion of individual ships. Key placement, ribbon brightness, contribution clamps and the indirect response tint are artistic approximations. The transport ignores diffraction, general relativity within the city and orbital mechanics of its craft.

## Checks

`shore-progress.jsonl` logs triangle and tree counts, timings, coverage and changes between progressive estimates. The change metrics compare premultiplied linear radiance, light channels and coverage on pixels occupied by the current estimate. The estimates share samples. Their differences measure convergence trends. Independent error bounds would require separate samples. Compare passes with similar sample ratios. GPU and CPU results can differ at grazing edges and in floating-point rounding.

Encoding checks finite sums, the coverage interval, spire bounds, empty borders, mask presence and exact round-trip preservation of alpha and light channels. `shore-report.json` includes texture sizes, SHA-256 values, and the RMS RGB coding error weighted by coverage. Inspect the delivered pair at gameplay scale to assess small windows and thin booms. Lossy WebP uses chroma subsampling, so a one-pixel static point can lose saturation even if its shape remains clear.
