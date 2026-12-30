# The Second Hand · production plan

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)
29 December 2026 · expansion/the-second-hand · based on 3368693

## The question

A machine can hold a single instant open forever. Can it give that instant to somebody else? The window of Aster is the first and last image. A child begins a gesture, and the player has to decide what kind of time they will give the child to finish it.

## What is already here

The plan started with 388 tracked files, 105 standalone GLSL files and 261 tests. The [release comparison](../VERIFIED-STATISTICS.md) counts the original source and EXTENDED with one method, which excludes the alternate copy of the Pelagos renderer.

| Chapter | Existing causal state or technique to retain |
|---|---|
| 01 The Molt | The courier breaks just before the scripted stop. Absorbing the seed unlocks three ages. Substeps are at most 10 ms. |
| 02 Vesper | The Past generator changes the later seal and lights five shelters. The train, window rooms, intact contacts and moving-roof frame stay intact. |
| 03 The Tidal Refuge | Use the three ages to sever, dock, spin and focus. Retain the engineer's optional knock response, angular floor acceleration and docking tolerances. |
| 04 The Armada | An 85-point Present seal accepts lances or a thrown mass. Keep hull and destructible bay tests separate from visibility. |
| 05 The Hollow Saint | The sound front, moving string, returning waves and narrow-pupil crossing give tactile feedback even on a bad pull. |
| 06 The Iris | Future clearance depends on world-clock phase. Switching ages alone cannot pass a solid rim. |
| 07 The Exodus | 2,048 persistent agents at 30 Hz with per-craft motion, heat and route. Preserve the 1,434 minimum, Aster repair, shared wake, 180-frame rewind, optional folded bird and exact family count. |
| 08 The Wardens | Three attack shapes, predictive aim and age-specific projectiles reward parry or evasion. |
| 09 A World in a Drop | Keep velocity Verlet, entry burn and second burn at high point, eclipse, atlas and spherical transport. |
| 10 The Orrery | The choir changes lance strength and restores integrity. Its refractive galaxy and travelling grains keep world time. |
| 11 The Palimpsest | Position, hand and weight traces can be rewound and aligned before reaching through a mirror. Its 4D stacks are a visual ancestor of the Archive. |
| 12 The Recursion | Preserve the Custodian's three age gates, interruptible palms, reflecting shell, banked volley rules and memory of the last firing positions. |
| 13 The Photon Sea | The wrist carries a temporary third hand for the skiff's proper time. Separate relativistic clock, curved light and delayed target produce a real offset. |
| 14 The Last Surface | Preserve precomputed Schwarzschild paths, the near-hole handover, limited pull and the horizon reset. |
| 15 The Interval | Restraint for 6.6 seconds, the witnesses, their beads, mirrored water, 23 figures, occupied windows and the launch with its returning bird lead to the harbour. Let this ending breathe before any intervention. |

## Architecture and route

Retain the type-safe mission, scenery and real-input pilot contracts. Keep the nine-stage and original 15-chapter manifests independently reproducible. Add an extended manifest as the normal route. A fold moves directly between late chapters. Each change clears stale rounds, effects, focus assists, local history, grips and temporal ownership. The final world remains flyable. The old Interval remains a free harbour until the player chooses to look further.

Import the old route's validated entrance bookmarks into a separate versioned ledger. Rebuild each entrance from prerequisites. Never carry a flying projectile, random transform, or GPU resource through storage. Store family count, bird, Aster, nursery, archive echo and brood at chapter boundaries. Preview can start any new chapter, offers a complete example history and keeps its own log away from campaign saves. Preserve existing restart, launch and resume behaviour on touch, keyboard, controller and headset.

Give each eligible body its own clock. While stopped, E passes one moving interval to a nearby mechanism, creature or vessel. It retains continuity when the world restarts. Ordinary motion obeys signed local time. Commit solved causes only once. Tests must cover exhaustion, release, handoff, wrong era and reversal. Moving machinery can return an impulse after resumption. The wrist and conducted ticks expose the active clock. Existing visor language and input aliases carry instructions.

## Five connected spaces

1. **The Second Hand.** Within a few seconds of preview, the harbour catches mid-breath. The one launch still moving turns broadside. A small hand rises. The second dial recoils and a new needle appears. Use the original cabin and actual child rig. Learn to wind a stalled mechanism, route its stored impulse and choose whether to protect Aster. Arrival, timing and moving colliders derive from the same pose used to draw the ship. The route remains recoverable after a miss.
2. **The Ocean Above.** Fall from orbit through a continuous optical surface. Pass an incandescent ribbon animal, submerged masonry and an upside-down tidal ceiling. A bounded height and momentum grid drives a breaking wave over inhabited towers. Stasis suspends the spray. Fly into the collapsing volume, lend a pump time, redirect the lobes with Grip and choose whether to save a nursery. Match simulated currents to displaced geometry, green-blue extinction, refracted light, foam and caustics. Keep a rewind path.
3. **The Archive of Dead Gods.** Fly through a dead self's torn watch into a folded hall. Derive suns, broken planets, settlements, dead hands and the interior from 7,429 stable addresses. A coprime side route reaches the complete set with bounded memory. A portal maps residual displacement and velocity across a plane and previews the selected cell. Follow two failed histories, restore the watch, lend the escapement a beat and discover what was sealed. An optional echo follows the pilot home.
4. **The Eater of Light.** A filter feeder of nacre and vascular tissue eclipses a star. Moving ribs, membranous gills and thousands of cilia convey scale. A moving moon bends a released mass into a star. The eruption opens the gills. Fly the gravity wells inside the animal. Transfer a beat to the bypass in the Past, reverse a pulse in the Future, then break the exposed Present tether. A saved brood returns at the end. Require a real assist, allow a missed shot and make reversal useful.
5. **The First Morning.** Return to the people. Their windows, the launch, the bird and living traces of decisions carry the ledger without a score screen. Bring two clocks together. An explicit physical choice retains the power or gives up immortality. On the mortal route, no time or age control can interrupt the sunrise. Keep movement, hearing and looking. The last light is a warm star at believable apparent size with a lower limb darkened by the atmosphere, water glare and silhouettes, followed by a world that keeps going.

## Rendering and sound

The renderer already mixes Three.js, hand-written GLSL, instancing, two disk-ray tables, filtered shadow crops, separate hands and an HDR compositor. Preserve WebGL 2 and its 8-bit fallback. The principal risks are synchronous shader creation, temporal trails on hands, disoccluded portal edges, repeated draw calls, high fill cost and a retained home scene. Use active-room culling and LOD, shared geometry, disposal tests, real camera reprojection with depth rejection and bounded history where supported. Keep stereo independent. Evaluate screen reflections only where useful. Restrict lens blur to measured motion and respect reduced motion. Tune rough metals, joint wear, light transport and contrast against close reference captures. Preserve real-time cutaway gear motion. Add restrained positional Foley, spatial propagation, acoustic changes at water and membrane boundaries, and a separate release mix. No external video stands in for a world.

Use local CPU for development, numerical checks, build and test. Treat WebGPU as optional acceleration only if an isolated workload can avoid costly transfers and use the same data on WebGL 2. Prepare offline cache tools and a portable hardware probe before leasing one approved Voyager GPU. Measure time, credits, capabilities and real workload outputs. Keep the data local in the distribution. Never bill a running workstation to serve the game.

## Acceptance and production order

1. Validate the release, inspect sources, record a backup, record this plan. Keep the live release unchanged.
2. Integrate clocks, previews, migration and persistence. Test all five entrances with and without storage and verify the original campaign and optional outcomes.
3. Build the five simulations and environments together. Use swept tests at boost, signed time and bounded histories. Fly the 20 chapters with controls only, including a miss and recovery in targeted tests. Record button, phase, duration and completion evidence. Exercise survivor, bird and final-choice variations.
4. Inspect actual frames at low, high and portrait sizes. Verify compile logs, device fallback, resource retirement, held controls, resize and pause. Profile real frame and memory data separately from deterministic simulation speed. Aim for a 16.7 ms budget on capable hardware. Treat a software rasterizer as compatibility evidence.
5. Lock the build, storyboard a 60–90 second film with Aster's child waving during stopped time first, living ocean, recursive ruins, slingshot, internal pulse and first sunrise. Step the real game by 1/60 s. Cut on action or shape. Audit timing, unique frames, audio and visual continuity. Select ten clean in-engine images. Keep the original film separate.
6. Rebuild and verify both offline and HTTP distributions. Ship source, backup, test reports, hardware and credit accounting, mechanics and graphics notes, prompt history and development story. No push or deployment.
