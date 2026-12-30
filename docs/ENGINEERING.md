# NULL//DIVINITY · Engineering report

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

**The Second Hand · 29 December 2026 · version 2.0.0**

The expansion adds five chapters to the existing Three.js game. An ordinary browser renders the whole campaign with WebGL 2, including the Archive portals, the flood and the last sunrise. The build carries the precomputed data and audio. There is no GPU lease, server simulation, network inference or sign-in at runtime.

[Player guide](SECOND-HAND.md) · [Plan](SECOND-HAND-PLAN.md) · [Measurements](#measurements) · [Tests](#verification) · [Rebuild](../BUILD-PROVENANCE.md) · [Film](REVEAL.md)

## Time and change

The [suit](../src/flight.ts) takes bounded substeps up to 10 ms. The world can advance, stop, accelerate or reverse. A [loan](../src/voyage/loan.ts) holds a separate elapsed time and delta for each eligible recipient. During a stop the chosen recipient still gets the positive suit step. Every other recipient gets the world step, except for Aster during the discovery. Changing the recipient preserves its clock. Returning to ordinary time releases the loan. A new chapter clears old recipients. The pilot remains free to fly throughout.

The unit of control is a vessel, mechanism or other coherent system. The pump’s blades share the pump clock, for example. Particles use signed local time or a replayable path. They do not each need a JavaScript clock or a private copy of the world. Reverse restores continuous state within the available window. Completed causes such as a shelter that has received its pulse stay completed. [Crossing](../src/voyage/crossing.ts) owns the discontinuity between regions, and [the chapter log](../src/chapters.ts) stores only validated entrances and outcomes.

| Place | Physical or causal rule | Real-time approximation |
| --- | --- | --- |
| [16 · Harbour](../src/voyage/second/sim.ts) | Aster keeps moving while the watches diverge. A spring accumulates 1.78 seconds of local motion in stasis. A collision transfers angular momentum to a mass on a rail. | Moving hulls and the family window share launch poses with contact queries. The rail is a one-dimensional constraint with restitution 0.82. |
| [17 · Ocean](ocean.md) | A 65 × 37 finite-volume shallow-water grid advances depth and horizontal discharge at 30 Hz. The 180 snapshots permit exact field reads during rewind. | A ballistic 1,240 m crest can overturn where a height field cannot. Tracked jets, signed depth and a moving spray cache supply the close interaction. Only the threatened district runs the fluid solver. |
| [18 · Archive](archive.md) | A coprime step of 987 visits all 7,429 addresses. Transformed position, velocity and orientation cross an aperture together. Two failed outcomes are playable on the four-address story route. | Seeds define the other ruins. Six descriptions stay cached. Each visible opening draws a clipped live destination. Deeper windows terminate in a procedural spiral. |
| [19 · Eater](eater.md) | A moving moon exchanges energy with a released shard. A 180 Hz velocity Verlet trajectory drives the aim line, throw and reversal. The brood and bypass heart have separate clocks. | 31 fans, 7,168 combs and 4,864 polyps use shader deformation and instancing at high detail. Simplified organs and the gill plane carry contact. Only coarse tissue deflects the suit. |
| [20 · Morning](../src/voyage/morning/sim.ts) | The escape count, bird, Aster, reply, nursery, echo and brood control the harbour. A release guard and 2.24-second hold choose the last clock. | Atmospheric lookup, terrain silhouettes, cloud advection, a reflected view and glints render a continuous dawn. The mortal path disables the powers at the gameplay layer. |

### Shared flight and combat

[Directional acceleration](RESPONSE.md) damps transverse drift while retaining cruise speed. The full-boost release test went from 14.21 to 9.51 local units of travel after the stick returned to neutral. Coasting allows recoil. Surface marks and sparks move with the struck part and respect reversal. A scar changes a surface, while destructible bays, moving bodies, threats and bonds have their own gameplay state. Tiny background fibres are visual detail. A coarse mesh never changes the win condition.

A PBR-inspired metal response uses local incident light, normal differentials, longitudinal brushing, fine wear and roughness. The [hand shader](../src/shaders/gauntlet.frag) follows up to ten expanding steps through resolved screen depth, then blends with the sky and local sources near screen edges. Off-screen objects cannot appear in this trace. The watch and hands remain separate from world motion blur. The harbour, water, stellar disc and feeding membranes each have their own light and occlusion terms. The original filtered shadow crops still cover nearby moving geometry. There is no universal ray-traced shadow or reflection pass.

### Rendering sequence

1. **Select the room.** [Scene factories](../src/voyage/map.ts) allocate the active voyage. Chapter 16 overlays the shared harbour. Later voyages retire their scene resources on departure. The home scene remains available. Signed animation, instanced particles, adaptive geometry and close contact volumes are separate concerns.
2. **Render the world.** The age transition draws an earlier view at 81% linear scale and joins it at a moving seam. The lower tier can reuse the outgoing frame. Portal clipping, the ocean transmission pass and the morning reflection are local to their chapter. Analytic paths handle distant scale, such as the ocean’s 5,100 km radius. The player flies a bounded local volume.
3. **Reconstruct motion.** [Temporal history](../src/temporal.ts) uses eight jitter offsets and the previous view-projection transform. Reprojected depth, neighbourhood colour bounds and velocity rejection prevent stale samples across exposed edges. Motion vectors come from camera movement and scene depth. The renderer does not write per-bone velocities for every deforming part. The six-tap shutter is depth weighted and bounded to a 12-pixel path. Large time gaps, jumps, flashes, fractures, folds, scene changes, pause and near-portal crossings invalidate history. Stereo views bypass it.
4. **Draw the suit and finish.** [Optics](../src/optics.ts) combines the suit, filtered highlights and display conversion. A 16 × 10 weighted log-luminance reading drives a small exposure history on supported devices. Reduced motion suppresses adaptive exposure and shutter blur. If floating-point colour is unavailable the compositor uses RGBA8, without the temporal or metering passes. WebGL 2 remains required.
5. **Choose detail.** Auto uses windows of 32 samples, discards the longest when computing their mean, lowers resolution under sustained load and uses a longer cooldown after failed recoveries. Performance selects smaller geometry and targets about 852,000 pixels on hardware. Software devices get stricter targets. Cinematic allows up to 4,194,304 internal pixels and multisampling where supported up to 2.6 megapixels. Its resolution does not automatically back off. High-DPI sampling is capped at 1.65× in the release.
6. **Optional compute.** `?webgpu` attempts one [WGSL light-path computation](../src/light-paths.ts) with a 450 ms deadline. The rest of the engine stays in WebGL 2. The CPU path handles unavailable, slow, rejected or invalid adapters. A SwiftShader test compared 2,359,296 entries, found none outside tolerance, and matched all 13,824 critical entries exactly. The maximum absolute difference was 0.00390625. The software adapter confirms numerical agreement. Its speed cannot predict performance on a discrete GPU.

### Audio

Each new chapter has a separate 48 kHz stereo score. [The mixer](../src/audio.ts) overlaps at most two chapter scores across a change. [Propagation](../src/propagation.ts) samples the same surfaces as the suit. Water and gill transitions change absorption and return strength. Four asymmetric delay taps at 41, 73, 129 and 221 ms give transient sounds a location. The clock, distant contact, Doppler response, pressure and occasional rear filtering survive camera movement. The ship, hands and creatures supply cues from gameplay. The [audio test](AUDIO-TEST.md) measures Web Audio playback independently of graphics speed.

## Measurements

### Live WebGL on Voyager

One NVIDIA L4, 23,034 MiB reported, driver 620.70.10. Headless Chromium 161 ran WebGL 2 through NVIDIA ANGLE on Linux. Each row is one fresh chapter preview and a selected stretch of actual play. The pilot uses the same actions as the film. A cold synchronized draw is timed after seeking. Then 35 warm-up frames precede 240 measured animation callbacks, with one 1/60-second game tick per callback. The test synchronizes the GPU queue at the boundaries. Render samples stayed at 1920 × 1080 with high geometry and temporal reconstruction. The Auto runs kept adaptation on. HUD, synthesis, video transfer and encoding were excluded.

**Read the columns.** The frame number is the chapter-relative starting point. FPS is 240 divided by the measured wall interval. Interval and worst are callback spacings. The final interval includes the end synchronization. Submit covers simulation, dispatch and drawing on the CPU. GPU uses disjoint timer queries. Cold includes the first render for this view and its synchronization, excluding the initial page load. Times are in milliseconds. CPU, GPU and callback measurements overlap.

| Mode | Scene | Frame | FPS | Interval p95 | Worst | Submit p95 | GPU p95 | Cold |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Auto | The wave | 76 | 59.97 | 17.50 | 17.60 | 6.80 | 4.83 | 238.50 |
| Auto | The wheel | 546 | 60.03 | 17.40 | 17.80 | 6.60 | 6.16 | 149.20 |
| Auto | Breaking crest | 3720 | 60.02 | 17.40 | 17.90 | 1.80 | 6.30 | 208.40 |
| Auto | Archive gears | 4950 | 60.01 | 17.40 | 36.40 | 2.10 | 5.87 | 452.70 |
| Auto | Into the gill | 1586 | 60.06 | 17.40 | 17.90 | 3.80 | 5.70 | 620.60 |
| Auto | Aster returns | 953 | 60.03 | 17.50 | 18.00 | 1.90 | 6.21 | 410.60 |
| Auto | First light | 2535 | 60.00 | 17.40 | 17.70 | 1.80 | 6.04 | 378.20 |
| Cinematic | The wave | 76 | 59.98 | 17.40 | 18.10 | 7.10 | 5.12 | 289.80 |
| Cinematic | The wheel | 546 | 60.01 | 17.50 | 17.70 | 6.50 | 6.26 | 181.60 |
| Cinematic | Breaking crest | 3720 | 60.02 | 17.30 | 17.80 | 1.80 | 6.43 | 234.20 |
| Cinematic | Archive gears | 4950 | 60.02 | 17.50 | 18.10 | 2.10 | 5.96 | 508.60 |
| Cinematic | Into the gill | 1586 | 60.05 | 17.40 | 17.80 | 3.80 | 6.08 | 658.40 |
| Cinematic | Aster returns | 953 | 60.02 | 17.40 | 17.80 | 2.00 | 6.04 | 445.10 |
| Cinematic | First light | 2535 | 60.01 | 17.30 | 17.80 | 1.70 | 6.16 | 436.80 |

These are 3,360 timed frames over fourteen short runs. A 60 Hz browser clock limited the measurements. One Auto interval in the Archive reached 36.4 ms. All other recorded intervals were under 20 ms. A cold first draw could still take 658.4 ms, particularly in the gill. These measurements cannot establish a consumer GPU minimum, a frame lock across the full campaign, or the performance of a phone or headset.

In the first 180-frame Auto harbour pass the wrist appeared for the first time and a CPU submission took 308.4 ms. The run averaged 54.77 FPS. Moving construction and linking of the 28,200-triangle instrument into warm-up brought the largest submission down to 16.4 ms in the 240-frame follow-up. The clockwork uses the same linked program when the pilot looks down. A dedicated wrist test confirmed program reuse on all three browser engines.

The film used the capture bundle whose SHA-256 begins `b7be9ced`. The fourteen timings above used `51a71a75`, with the wrist warm-up fix in place. Both were WebGL 2 versions of the same flight. The recorded shots each rendered their lead-in before capture, including any slower frames. Subsequent fixes addressed the original harbour handoff, touch HUD recovery, final-choice input and the wrist and visor objectives between Chapter 4 and Chapter 5. The selected flight, poses and event manifest were regenerated from the final source and matched the recorded manifest byte for byte. All 156 in-flight images, 11 title frames and six additional wrist captures matched the preceding build on the same profiles. The hardware measurements have not been repeated on a consumer device.

### Try the same scenes

Open **GPU-Benchmark.html** from the private edition. For the closest comparison keep the defaults of 1920 × 1080, Auto and Full. Choose Cinematic for a second pass. Keep the tab visible. The game simulates and draws each scene through the same [driver](../tools/reveal/record.ts) as the recorded test. On completion you can toggle between your readings and the reference for the same scenes. Save the JSON before changing a setting. It includes actual scene dimensions, software-reported device names, timing distributions, GPU sample counts and sampled geometry loads.

The benchmark uses an isolated, scaled frame with the final diagnostic renderer, the real pilot and the same textures. Its audio sources are empty, and it cannot read campaign storage. A still of the last frame is read only after measurement. The tab will stop a running test if it becomes hidden. A browser can cap the callback rate or omit GPU queries. The device string may hide software rendering. Compare the resolution, quality, browser and sample count along with the timings. A short setup run cannot establish sustained performance. See [the build and test recipe](../tools/kit/README.md#local-flight-benchmark).

### What Voyager contributed

| Work | Method | Artifact |
| --- | --- | --- |
| Nautilus counterweight | Blender 4.3 authored scene exported in Blender 5.2.4 LTS. CUDA sampled 2,048 visibility rays per vertex across 35,400 near and 5,912 far vertices. | 84,606,976 rays. 51,688 and 8,512 triangles. `nautilus.mesh` is 774,340 bytes. [Blender](../art/Nautilus.blend) and [GLB](../art/Nautilus.glb) are editable references. |
| Surface light | CuPy propagated 301,989,888 refracted samples through a 6,144² field, then filtered the result. | `tide.webp`, 768². Incident light, slopes and foam. The decoded energy check measured 0.999475. |
| Spray | CUDA integrated 4,096 droplet paths over 12,189,696 steps with no clipped components. | `drops.webp`, 1024 × 128. Thirty-two nodes per trajectory, sampled by the live vertex shader. |
| Morning air | CUDA integrated 3,538,944 sky directions over 48 sun positions with 320 view and 164 light steps. | `air.webp`, 3072 × 1152. The sky interpolates the table by the current sun angle. |
| Profiling and capture | Real ANGLE WebGL 2, separate uncaptured timing passes and fixed-step film runs. | [24 shots, 5,370 frames and 89.5 seconds](REVEAL.md). |

The runtime assets total 2,479,802 bytes across the three textures and the packed model. The original 5120 × 2560 firmament remains a separate file. Rebuilding the game uses the bundled bakes. To inspect them locally use `python3 tools/voyager/certify.py assets` with NumPy and Pillow. The tool checks shapes, clipping, slope, energy, vertex ranges, triangle counts and checksums. Version or hardware changes can alter a new bake.

The L4 handled the bakes, capture and timing runs for The Second Hand. No Voyager service runs on the player’s machine. For the subsequent RTX PRO 6000 work see [the Penumbra record](PENUMBRA-GPU.md).

## Verification

| Check | Result |
| --- | --- |
| Baseline | Rebuilt both original targets, matched all 26 file hashes and passed 261 tests. The pre-expansion Git bundle, production tree and original reveal remain separate. |
| Automated suite | 348 tests in 49 test files, zero failures, skips or cancellations. Both TypeScript projects and both production targets passed. |
| [Through flight](FLIGHT-TEST.md) | Ordinary controls from the title through all 20 chapters. At 30, 60 and 120 simulation steps per second the pilot saved 2,048 families, returned the paper bird, completed every optional expansion rescue, reached the mortal ending and restored all 20 entrances. Minimum health 52. Zero deaths. |
| [Irregular steps](FLIGHT-TEST.md#uneven-simulation-timing) | Four complete routes, including a trial with 46 control intervals of 480 ms. The suit, local and world clocks remained consistent through 36 pause checks. |
| Chromium route | 66,914 fixed ticks, 28 sampled WebGL images, 20 unlocked entrances and an actual Continue after reloading Chapter 20. An independent original flight migrated to Chapter 16 without changing its v1 record. No warnings or errors in that run. Audio measured separately. |
| [Every draw](FLIGHT-TEST.md#continuous-rendering) | 66,914 draws in 66,914 ticks. No WebGL errors, context loss, warnings or deaths. All 2,048 families and the bird reached the pier. Continue worked after reload. Chromium with llvmpipe at 320 × 180 in Performance took 6,371.506 seconds. This checks correctness under software rendering. |
| [Packaged campaign](FLIGHT-TEST.md#title-to-sunrise) | Keyboard flights using only visible directions reached all 20 chapters in the unpacked web ZIP on Chromium, Firefox and WebKit. They saved 2,047, 2,047 and 2,048 families respectively. Each took the light to the pier, surrendered time, reloaded and continued at Chapter 20. Firefox logged seven warnings. None of the three reported an error or an outside request. |
| [Unplugged campaign](FLIGHT-TEST.md#unplugged-campaign) | With networking disabled, WebKit opened the extracted player kit, followed Full campaign through all 20 chapters, reloaded from disk and resumed at The First Morning. Zero HTTP requests. |
| [Production flights](FLIGHT-TEST.md#playing-the-packaged-game) | Two keyboard runs, one emulated multitouch run and one virtual controller run from Chapter 16 through 20. Each checked the effect of the final choice on stasis. All four left campaign storage untouched and made no requests outside the game server. |
| [Companion](../tools/kit/README.md) | Chromium over loopback and WebKit from disk. Ten viewport sizes per engine for each of the launcher, guide and studio notes. All six game entries opened on both. Film seeking, captions, the ten pictures, benchmark chart and flight image browser passed. The separate screening room passed 11 sizes and all 24 shot jumps per engine. |
| Live arrival | [640 approaches](FLIGHT-TEST.md#seeing-the-family) from Chapter 15 at 30, 45, 60, 90 and 120 Hz. The last of the 640 window encounters began 6.74 seconds after chapter entry, rounded up. All 640 pilots returned the wave. All 128 at 60 Hz also completed the rescue. |
| Original release | An isolated 42,764-tick flight in the previous version created its own Chapter 15 save. The production expansion read all 15 entrances. The new log resumed at Chapter 16. The original game still resumed at Chapter 15 and the original record retained its hash. Both builds used the same local origin. |
| Saves and recovery | 720 restores across 90 v1 histories, 450 isolated preview checks, eight runs covering both choices and variant outcomes, 45 hint-following trials. The paused or interrupted Aster test preserved 71.04% progress at 0.96 borrowed seconds in both cases. |
| [Story combinations](FLIGHT-TEST.md#the-last-seven-decisions) | All 128 combinations of seven binary choices matched on the straight and reloaded routes, for 256 ending checks. Population varied across pairs. |
| [Matched mornings](FLIGHT-TEST.md#what-came-home) | 330 Cinematic captures at 960 × 540. The repeated reference matched all 33 images byte for byte. All eight variations changed the picture. Seven maintained the same camera path throughout. Losing Aster changes the approach. |
| [Stereo rendering](COMPAT.md#two-eyes-and-the-watch) | 22 pairs from the original opening and five expansion chapters. The game rendered the frames. WebXR sessions, head poses and controllers were emulated. |
| [Browser checks](COMPAT.md) | 11 software-rendered profiles across Chromium 156, WebKit 27.2 and Firefox 162. All passed with 167 images including titles and no GL or page errors. Seven expected extension warnings. Separate no-WebGL and context-loss tests passed. |
| [Retention](MEMORY.md) | 135 scene loads, 65 repeat comparisons and zero drift in observed resource counts. Largest measured JS heap increase 0.88 MiB. Driver allocations and full-session peaks are outside this measure. |
| [Web Audio](AUDIO-TEST.md) | 22,089 ticks and 8,615 analyser windows through the expansion. No sampled silent or over-range windows. Largest observed PCM cache 199,302,580 bytes. This warrants caution with low-memory phones. |
| Production | HTTP and portable Chromium checks reached Pelagos from a fresh start. All five previews rendered through the release controls in both builds. WebKit also ran all five directly from the local HTML file while offline. Zero HTTP requests in both offline checks. |
| Inputs | 24 UI checks covered desktop, emulated touch and pad controls, guide layout, disconnect, preview return, choice protection and graphics recovery. Hardware controllers, native phones, VR headsets and speaker latency have not been measured. |

### Campaign timing

The times below describe a reproducible automated route. The 60 Hz pilot finished at 1,115.2167 simulated seconds. It entered Chapter 16 at 742.3333 seconds and stopped the harbour 2.40 seconds later. Exploration, misses, optional routes and player reaction time change those numbers.

| Chapter | Entrance | Pilot time | Simulation frame |
| ---: | --- | ---: | ---: |
| 01 | The Molt | 00:00.00 | 0 |
| 02 | Vesper | 00:13.97 | 838 |
| 03 | The Tidal Refuge | 00:24.82 | 1489 |
| 04 | The Armada | 02:10.20 | 7812 |
| 05 | The Hollow Saint | 02:19.82 | 8389 |
| 06 | The Iris | 04:25.05 | 15903 |
| 07 | The Exodus | 04:33.52 | 16411 |
| 08 | The Wardens | 05:53.52 | 21211 |
| 09 | A World in a Drop | 06:06.08 | 21965 |
| 10 | The Orrery | 07:52.28 | 28337 |
| 11 | The Palimpsest | 07:59.13 | 28748 |
| 12 | The Recursion | 09:17.65 | 33459 |
| 13 | The Photon Sea | 09:40.63 | 34838 |
| 14 | The Last Surface | 11:46.18 | 42371 |
| 15 | The Interval | 11:52.72 | 42763 |
| 16 | The Second Hand | 12:22.33 | 44540 |
| 17 | The Ocean Above | 12:54.13 | 46448 |
| 18 | The Archive of Dead Gods | 14:30.25 | 52215 |
| 19 | The Eater of Light | 15:53.80 | 57228 |
| 20 | The First Morning | 17:31.88 | 63113 |

### Reproduce

Use the [build instructions](../BUILD-PROVENANCE.md) first. Run the simulation scripts from the repository root. The fixed-step browser tests use a local diagnostic bundle with named hooks. The [production tests](FLIGHT-TEST.md#playing-the-packaged-game) run against the regular releases, with those hooks absent.

```sh
npm run check
npm test
npm run test:flight
npm run test:choices
npm run test:rendezvous
npm run test:reveal
node --import tsx tools/expedition.ts 30
node --import tsx tools/expedition.ts 120
node --import tsx tools/cadence.ts
MATRIX=1 node --import tsx tools/endings.ts
npm run test:ui
```

With `npm run dev` serving the test bundle in another terminal, run `node tools/full-flight.mjs` and `node tools/audio-check.mjs`. Use the dedicated test notes for options, browser installation and isolation. For a production check, serve `dist` on localhost and run `RETAIL_URL=http://127.0.0.1:3000/ node tools/retail-preview.mjs`. Use `npm run test:retail-flight` to play through the new chapters from the production title. With Playwright WebKit installed, `WEBKIT_FILE=1 node tools/retail-preview.mjs` checks the portable game directly on disk.

[Original technical audit](../AUDIT-RENDERING.md) · [Gameplay rules](../AUDIT-GAMEPLAY.md) · [Development story](../HOW_IT_WAS_BUILT.md)
