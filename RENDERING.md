# How a frame reaches the visor

[NULL//DIVINITY — EXTENDED](README.md) · [Architecture](ARCHITECTURE.md) · [Physics](PHYSICS.md) · [Performance](PERFORMANCE.md)

Stop time beside Aster. The cabin instruments stop, the child moves, and light travels along the edge of your glove as you turn. To draw that moment, the renderer has to keep several things separate. The world has its clock, the crew can have another, the surfaces share illumination, and the hand needs a clean silhouette against a moving sky.

The game uses Three.js over **WebGL 2**. JavaScript supplies poses, state, collisions and selected trajectories. GLSL draws geometry, material detail and sky transport. Some expensive lighting integrals are supplied as small tables made during production. The [asset ledger](#what-the-offline-gpus-produced) explains exactly where those enter. A player needs only the browser.

## A frame in order

| Pass | Work | Important boundary |
| --- | --- | --- |
| 1 · Camera | [View.frame](src/view.ts) selects a scene and updates the eye, projection, clocks, era, camera axes, incident light and effect state. | A tracked eye brings its own projection, including its off-centre principal point. The two eyes share one simulation. |
| 2 · Old era when needed | Draw the previous age from the same moving camera, using a temporary observer. | Only the selected current age receives gameplay input. |
| 3 · Local views | Draw local depth, portals, transmitted scenery, reflected sea or a sky probe as the scene requires. | Each auxiliary render must restore the previous target. Sampling an attachment that is being drawn would create feedback. |
| 4 · World | Draw opaque geometry, distant sky and transparent surfaces. Composite the era seam while the suit is absent. | Atmosphere and lensing can skip distant fragments already covered by opaque geometry. |
| 5 · Reconstruct | On supported paths, [resolve history](src/temporal.ts) and apply a short shutter. | Retain world colour and depth for steel reflections. Keep the hands out of this history. |
| 6 · Suit | Update the hands, wrist and weapon pose. Draw the suit over the resolved world. | Penumbra can record this exact stage, including the fingers. |
| 7 · Finish | [Optics](src/optics.ts) meters, filters highlights and converts to display colour. The HUD or tracked visor supplies the instruments over the image. | A display transfer is applied once to scene colour. |

[Scene selection](src/voyage/map.ts) keeps one active voyage. The home sector and Interval use a common underlying scene. The Second Hand adds machinery and the shock front to the existing harbour. Other voyages detach the shared home objects and install their own root. When the mission changes, the departing scenery can retire its materials, geometry and local targets. Temporal history and the exposure sensor reset. [Context recovery](ARCHITECTURE.md#graphics-recovery)

### An era switch takes two views

An era change starts a 0.64-second fracture. During its first 87% the old view is eligible for a second render at **81% of each linear dimension**, around 66% of the pixels. It borrows current simulation state, overrides the era and hides active lances. The coarse flat-screen path can cache that outgoing frame for the fracture. Tracked eyes redraw their own views.

The [seam shader](src/shaders/fracture.frag) divides the expanding boundary into 71 angular sectors. A sector-dependent offset breaks its circular edge, then the shader separates colour channels in a narrow band. The new world already supplies collision and aim. Stopping beside a structure and switching age makes the timing easy to see. A region crossing uses a different [fold effect](src/shaders/composite.frag).

### Keeping a dark edge stable

[Temporal reconstruction](src/temporal.ts) uses two alternating half-float histories and a separate current colour and depth target. After a cut it starts from an unjittered image. Subsequent frames take eight repeating offsets from base-2 and base-3 radical inverses. [Projection math](src/reproject.ts) maps the current clip-space position to the prior frame.

```text
previous clip = previous view-projection × current camera-to-world
              × inverse current projection × current clip
```

[Near-field lighting](src/shaders/indirect.glsl) estimates a tangent plane from the nearer valid depth neighbours along each axis. A deterministic spiral samples six nearby positions, or twelve on Cinematic. This estimates local occlusion and, in Cinematic, a limited colour contribution from nearby visible surfaces. A surface outside the screen cannot contribute to that particular estimate.

The [resolve](src/shaders/temporal.frag) checks reprojected depth and screen bounds. It constrains the previous colour using a cross of five current samples in a luminance and chroma basis. Motion and brightness disagreement reduce reuse, which never exceeds 86%. A stationary image converges. A newly visible sharp edge receives much less old light. The motion estimate comes from camera transforms and scene depth. A deforming fin has no separate per-vertex motion vector.

History is rejected on a resize, an age or status change, near an active Archive gate, during a transfer or the main fracture, or after a strong flash. The ordinary continuity checks also require an interval over one microsecond and at most 79 ms, an absolute camera quaternion dot product above 0.965, and movement below 16.5 map units. These are thresholds for reuse, independent of the simulation’s time step.

The [shutter](src/shaders/shutter.frag) subtracts the projection jitter from the apparent path, bounds the path at twelve pixels, and samples six symmetric offsets plus the centre. Samples on a different depth layer lose weight. **Reduced motion** suppresses shutter blur and adaptive exposure. [Temporal tests](tests/temporal.test.ts)

### The hand as an instrument

The [gauntlet material](src/shaders/gauntlet.frag) derives tool marks and roughness in component space. Brushed highlights follow a finger while it curls. When world depth is available, a bounded screen-space trace starts at the actual plate. Lighting from the sky, nearby surfaces and articulated occluders fills the rest. Nine segments on the hand show available banked shots in the current age. The [watch](src/dial.ts) can display a third time source.

In Penumbra the [cuff](src/voyage/penumbra/cuff.ts) responds to tether extension and trajectory curvature. Four pads have separate return springs. The ring and little fingers take the load early, leaving the index finger available to aim. The kick at the split follows the seed’s clock, so reversing over the event removes the twist. [Cuff tests](tests/penumbra-cuff.test.ts)

The shared [exposure meter](src/shaders/iris.frag) samples a 16 × 10 grid in log luminance and alternates between two one-pixel results. On the fine path, five downsampled colour targets carry bloom. On coarse detail the three retained scales are ½, ⅛ and 1/32. The [composite](src/shaders/composite.frag) rolls highlights towards white, fits the result back into range and applies the piecewise sRGB display curve. A browser without floating-point colour targets uses RGBA8 and skips temporal history and metering.

## Light and scale in each setting

### From Vesper to the harbour

The home [sky](src/shaders/sky.frag) bends the [firmament](tools/firmament.cpp) through a radial light-path table. With `u = rₛ / r`, its Schwarzschild equation is `u″ = 1.5u² − u` in orbital angle. Impact samples concentrate around the unstable photon orbit. The original table had 1,024 rows by 768 angular samples. The [current builder](src/light-paths.ts) uses 1,024 × 1,152, RK4 integration and up to three crossings separated by half a turn. The RG16F texture contains 2,359,296 half-float components.

The default CPU path can build this table by itself. The optional `?webgpu` path requests a single WGSL dispatch of sixteen 64-thread workgroups. It checks eight rows at six angular samples plus their exit angles, then replaces rows 253 through 258 with double-precision CPU results where a tiny deviation can change a winding. Failure, an unavailable adapter or a 450 ms deadline selects the CPU path. All subsequent scene rendering remains WebGL 2. [Light-path tests](tests/light-paths.test.ts)

A separate [local depth pass](src/penumbra.ts) crops light to the pilot’s surroundings and gathers nearby instanced casters at 1,536² resolution when eligible. That file is the home shadow system. The independent **Penumbra** flight has its own [renderer](src/voyage/penumbra/view.ts).

Each of the six original voyages contributes a different sky source. Open [the tidal wheel](src/voyage/pelagos/orbit.frag), [the saint](src/voyage/pellicle/sky.frag), [the pulsar](src/voyage/shoal/pulsar.frag), [Ione](src/voyage/vespers/sky.frag), [the lens](src/voyage/parallax/syzygy.frag) and [the photon river](src/voyage/umbra/river.frag) to trace the original flight. The shared home sky, those six and the five replacement skies below give twelve distinct sky implementations. The harbour has separate playable geometry while retaining the home sky.

### Aster and the counterweight

Aster’s [airframe](src/aster-hull.ts) and [crew](src/aster-crew.ts) are built from procedural surfaces. The near range carries a detailed child, adult, suits and visors. The distant range can substitute simple cabin shapes. The [launch](src/launch.ts) writes baked occlusion into the same attribute as the joint tags. The [vertex shader](src/shaders/launch.vert) can move the child independently of the cabin. The [window](src/shaders/windscreen.frag) uses the angled pane, lamp channels, berth profiles and an approximate pilot silhouette. Separate reflections follow the lean of each helmet.

The wheel’s [Nautilus](src/voyage/nacre.ts) is a packed mesh with two actual triangle sets and encoded normals. Its detail switch uses apparent size and a 16% hysteresis band. The [aperture](src/voyage/second/aperture.frag) opens into the next world. [Hull tests](tests/aster-hull.test.ts) · [Crew tests](tests/aster-crew.test.ts) · [Model decoder](src/voyage/nacre-codec.ts)

### The Ocean Above

The [limb](src/voyage/ocean/sky.frag) and approach use ray intersections. At the meniscus the renderer can reveal the local shell, suspended buildings and [animal](src/voyage/ocean/animal.ts). The close [habitat](src/voyage/ocean/habitat.ts) uploads the reversible shallow-water samples to a 65 × 37 texture. Two independently movable centre edges allow the crest to open after the pump catches.

A reduced transmission pass draws the habitat without the water into a separate target, using at most half the linear resolution and a nominal budget of 273,000 pixels. The [water material](src/voyage/ocean/water.glsl) can read this view while shading the surface. The [spray](src/voyage/ocean/spray.vert) reads baked trajectory samples. Fine detail can use 21,800 spray and 7,100 plankton instances, falling to 4,500 and 1,670 in coarse mode.

The moving caustic [atlas](src/voyage/ocean/swell.ts) decodes one strip at a time. The resulting 256 × 256 × 128 scalar volume has a periodic time axis. The CPU samples survive departure, while the 3D GPU texture belongs to the active ocean. If the browser blocks canvas readback, static tide light is still available. [Water and optics tests](tests/ocean-optics.test.ts)

### The Archive of Dead Gods

A [24-sided bound](src/voyage/archive/projection.ts) encloses the projected aperture. A small border leaves room for refraction. An off-axis virtual camera uses the cropped projection and an oblique clipping plane at the exit, preventing geometry on the wrong side from bleeding through. The [gate](src/voyage/archive/frame.ts) allocates a target with a nominal 331,776-pixel budget, or 88,704 on coarse detail. The blue opening gets 31% of that budget. A distant gate can occupy just a small viewport within its target.

Both views draw the actual destination’s parameterised [nave](src/voyage/archive/nave.ts) and [extinct star](src/voyage/archive/ash.frag). At the next depth a procedural logarithmic fold ends recursion. That limit is what makes it practical to fly a circuit of thousands of addresses with two working openings. [Portal tests](tests/archive-geometry.test.ts)

### The Eater of Light

The [swallowed sun](src/voyage/eater/sky.frag) has separate sky and photosphere passes. The [body](src/voyage/eater/body.ts) joins a fluted mouth, 31 articulated branches, a translucent sail, vascular walls and smaller organs. A material index and bending leverage travel with each vertex. The [deformation shader](src/voyage/eater/biology.vert) moves adjacent surfaces in a shared field. The [mesh builder](src/voyage/eater/fabric.ts) keeps both detail levels in one index buffer.

The [ecology](src/voyage/eater/ecology.ts) adds 7,168 ciliary combs and 4,864 polyps at full detail. Each bends from a seeded foot. The young can follow the pilot’s [wake](src/voyage/eater/wake.ts). The gill plane, major organs and coarse tissue govern contact. The thin hairs are visual detail. [Body tests](tests/eater-view.test.ts)

### The First Morning

The [dawn](src/voyage/morning/dawn.frag) interpolates a precomputed atmospheric table as the sun rises. [Terrain](src/voyage/morning/coast.ts) shares a rotated grid with a conservative collision envelope covering both levels of detail. [The harbour](src/voyage/morning/view.ts) adds a reflected view, glints, boats, a returned gift and visitors determined by the rescue record. An earlier choice can leave an actual gap in the lights on the water.

### Penumbra

The [Kerr sky](src/voyage/penumbra/kerr.frag) integrates past-directed rays from a local observer. It evolves inverse radius and a direction vector to avoid a longitude singularity at the axis. Cubic Hermite interpolation locates crossings inside a step. The loop has a ceiling of **52 steps on coarse detail, 91 normally and 132 in Cinematic**. Rays can finish earlier. These budgets differ from the high-accuracy [CPU paths](PHYSICS.md) used by the watch, carrier and rescue.

A disk crossing evaluates moving gas at its emission time. An additional lookup estimates radiation that bent back onto the disk. A flash reaching the distant port samples another table by source radius and direction. The resulting light can be seen on nearby metal. On supported fine paths the [irradiance probe](src/voyage/penumbra/irradiance.ts) runs the sky shader in an octahedral projection at 128² or 256², then uses mip levels for rough surfaces. The probe skips coarse mode, unavailable float targets and active XR presentation.

[Embers](src/voyage/penumbra/embers.ts) draws a deterministic population of up to 55,808 grains, reduced to the first 8,768 at coarse detail. Their phases come from orbit parameters. This allows time reversal without reseeding particles. [Alcyone](src/voyage/penumbra/alcyone.ts) uses independent distance checks for its receiver and escaping boat. Its iris, glove, opening sail, reply and engine plume follow the live mission state.

### Recording three seconds of your own flight

After the rescue, [The Last Orbit](src/voyage/penumbra/circuit.ts) sends a view of the flight around the hole in two directions. Its [recorder](src/voyage/penumbra/memory.ts) takes the resolved image just after the hands and before bloom, display conversion and the visor. It uses only the game’s own render target. No device camera, microphone or screen-capture permission is involved.

1. Select up to 76 samples, covering three seconds at 25 Hz including endpoints. Duplicate callbacks cannot advance the exposure. In stereo, record only the left eye.
2. Average a 4 × 4 footprint in linear light. Compress each channel in the range 0–64 with `1.125 √x / (1 + √x)` for a filterable RGBA8 texture.
3. Pack the samples in an 8 × 10 atlas, transposed for portrait. Per-tile area targets are 320 × 180, 256 × 144 or 192 × 108 pixels depending on resolution and quality. Texture limits and the source dimensions can reduce them. Keep the size fixed through this exposure.
4. Store the **actual draw times**. Each [mirror](src/voyage/penumbra/speculum.ts) interpolates between available images on its own clock. Missing samples change the interpolation interval. The delay still comes from the two light paths.

The image lives in graphics memory. A context loss during an unfinished experiment can require recapture. The campaign log never contains film. [Recording tests](tests/memory.test.ts) · [Mirror flight](tests/mirrors-pilot.test.ts)

## Geometry at construction

These figures come from `models` in [the measurement script](tools/measure-release.ts). The script calls the game’s constructors or binary decoder and inspects the returned Three.js buffers without a browser. It checks finite coordinates, index bounds and triangle divisibility. For each row it counts position slots once per distinct geometry, including any stored alternatives. It intersects each draw range with the index or position count, divides by three, and multiplies by the number of copies. A plain mesh counts as one copy.

| Selected construction | Position slots | Copies | Triangle capacity |
| --- | ---: | ---: | ---: |
| [Vesper shared spires](src/cosmos.ts), retained in both editions | 460 | 5,026 | 95,548 |
| Nautilus near | 35,400 | 1 | 51,688 |
| Nautilus far | 5,912 | 1 | 8,512 |
| Aster airframe and panes | 39,023 | 2 | 38,824 |
| Aster family and visors | 31,598 | 2 | 45,674 |
| [Ocean city](src/voyage/ocean/architecture.ts) | 3,318 | 8,935 | 273,584 |
| Archive nave at address 7,429 | 218,034 | 957 | 315,904 |
| [Archive movement](src/voyage/archive/clockwork.ts) | 78,144 | 17 | 30,824 |
| Eater body with both wells, excluding loose rocks, follicles and young | 323,026 | 15 | 530,734 |
| Eater combs and polyps | 40 | 12,032 | 288,768 |
| Eater hatchlings | 332 | 139 | 69,500 |
| [First Morning pier](src/voyage/morning/pier.ts) | 1,270 | 2,234 | 37,852 |
| [Alcyone](src/voyage/penumbra/alcyone-form.ts) close assembly, including leaves, glass, glove and plume | 64,269 | 19 | 75,044 |
| Alcyone distant shells | 3,053 | 2 | 2,696 |

**Read the rows individually.** Aster’s two near components together give 84,498 triangles before optional props. They are built separately for this inspection. The runtime combines their buffers. Near and far Nautilus are alternatives. The Eater’s interior and exterior can be culled separately. A hidden shutter or plume still has capacity. An extra view through a portal can render geometry more than once. For actual frames, see [performance and hardware limits](PERFORMANCE.md).

## What the offline GPUs produced

The table separates two kinds of evidence. Dimensions and byte counts come from the distributed files. Launch counts, method and hardware are historical production records, cross-checked against the bake sources. A regular browser build uses the finished inputs. It runs none of these offline jobs.

| Asset | Historical production work on Voyager | Input to the browser |
| --- | --- | --- |
| [Nautilus](tools/voyager/nautilus.py) | NVIDIA L4. Visibility at 2,048 directions over 41,312 vertices across two detail levels, or 84,606,976 samples. | `nautilus.mesh` · 774,340 bytes of packed mesh data |
| [Static tide](tools/voyager/tide.py) | L4. 301,989,888 refracted samples through a 6,144² field. | `tide.webp` · 768² light, slope and foam |
| [Spray](tools/voyager/drops.cpp) | L4. 4,096 droplet paths over 12,189,696 integration steps. | `drops.webp` · 1,024 × 128, 32 nodes per path |
| [Morning air](tools/voyager/air.cpp) | L4. 3,538,944 sky samples across 48 sun positions. | `air.webp` · 3,072 × 1,152 |
| [Local visibility](tools/voyager/cavity.cpp) | Voyager RTX PRO 6000 Blackwell Server Edition. Two hemispheres at 65,536 directions each, over 39,015 airframe, 28,868 crew and 61,537 Alcyone positions. | `aster.mesh`, `aster-crew.mesh`, `alcyone.mesh` · 129,420 bytes of one-byte visibility values |
| [Moving caustics](tools/eclipse/swell.py) | RTX PRO 6000. 128 instants × 12 shutter samples × 8,192² photon launches = 103,079,215,104 launches. | `swell.webp` · 2,048 × 4,096, 3,371,834 bytes |
| [Plasma](tools/eclipse/plasma.py) | RTX PRO 6000. A staged magnetohydrodynamic field reaching 8,192², with 4,405 adaptive steps recorded. | `plasma.webp` · 2,048², 3,121,054 bytes |
| [Far Shore](tools/eclipse/shore.cpp) | RTX PRO 6000. A 275,000-triangle distant city sampled to 14,840 samples per pixel during the production run. | `shore.webp` · 8,192 × 1,024 and `shore-lights.webp` · 4,096 × 512, together 1,032,766 bytes |
| [Returning radiation](tools/eclipse/returning.cpp) | RTX PRO 6000. 1,536 × 2,048 × 8,192 = 25,769,803,776 rays. [Reduction](tools/eclipse/returning.py) integrates six diffuse returns. | `returning.mesh` · 512 radii × (4 steady rows + 256 delay bins) × 2 bytes = 266,240 bytes. The [helmet pickup](src/voyage/penumbra/acoustic.ts) reads this response too. |
| [City arrivals](tools/eclipse/broadcast.cpp) | RTX PRO 6000. 11 × 24,576² = 6,643,777,536 launch directions. | `broadcast.mesh` · 11 source radii × 48 latitude bins × 320 azimuth bins × 2 bytes = 337,920 bytes |

The six files ending in `.mesh` therefore comprise one conventional packed model, three scalar visibility tables and two half-float transport tables. The detailed families, instruments, city, gill and much of the remaining geometry are generated from source. The 275,000 triangles in the distant city were inputs to the offline atlas. They never enter the online triangle budget as that mesh.

The original [firmament](assets/firmament.webp) is retained at 5,120 × 2,560. The other inherited WebP files are cover art at three aspect ratios. See [asset permissions](MEDIA.md), [build provenance](BUILD-PROVENANCE.md) and [how to count shader sources](VERIFIED-STATISTICS.md#shader-inventory).

## Resolution and quality

These settings describe requested internal dimensions. Driver support, screen size, render scale, rounding and stereo change the result. They do not guarantee a particular frame rate.

| Mode | Ordinary flat-screen path |
| --- | --- |
| **Auto** | Starts from a pixel ratio capped at 1.65 and an area target up to 3,280,000 pixels on hardware. Adapts during flight. Full-detail temporal reconstruction requires scale ≥ 0.91, a float target, no touch points and a renderer outside the software path. |
| **Performance** | Coarse geometry, a target of 851,968 pixels on hardware, no temporal reconstruction. |
| **Cinematic** | Up to 8,294,400 pixels, enough for 3,840 × 2,160 at full scale. Keeps its requested detail without automatic reductions. Enables extra lighting samples. |

When the available renderer string identifies SwiftShader, llvmpipe or software, Auto starts with a 2,180,000-pixel ceiling and targets 256,000 during active flight. Performance targets 153,600 on that path. Both fixed-budget reductions have a 0.26 lower bound on linear scale. A hidden renderer string can affect detection.

The [Auto controller](src/resolution.ts) uses 32 samples capped at 52 ms and discards the largest for its mean. A mean above 19.4 ms with at least six samples above 19.5 ms triggers a reduction. The scale multiplier is bounded to 0.83–0.935. Below 0.54 the controller can switch to coarse detail. A recovery needs six windows averaging at most 17.5 ms with at most three slow samples per window, plus the cooldown. A failed recovery extends that cooldown.

The renderer queries supported multisample counts for the target format and accepts 4× or 2×. Normally the area threshold is 2.6 million pixels. Auto also needs high scale and a non-touch device. Cinematic can request larger multisampled targets with `?msaa`, at additional memory cost. The temporal path in Auto avoids allocating a second multisampled world buffer.

[WebXR](src/headset.ts) has separate per-eye sizing, no temporal history and no flat-screen motion effects. The view caps nominal per-eye areas at 510,000, 1,180,000 or 2,250,000 pixels for Performance, Auto or Cinematic. A simulated device can exercise projections and controls. Comfort, thermal behaviour and sustained speed require the corresponding physical hardware.

[Resolution tests](tests/resolution.test.ts) · [Test environments](TESTING.md) · [Original versus EXTENDED](WHATS-NEW.md)
