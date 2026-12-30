# Chapter 19 · The Eater of Light

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

*29 December 2026 · The Second Hand*

The Eater is a filter feeder. The gill is large enough to catch suns, but the youngest animals inside it are small enough to swim between the player's hands. The animal has no health bar. The way through begins with a gravitational assist and ends with surgery.

## Flight

Open the expansion's preview at `?preview=eater`. The route also follows the Archive in the continuous campaign. Movement, Grip, Fire, stasis, time transfer and age controls all use the existing suit controls. Hold G to track a point of interest and fly toward it. Strafe, climb and boost remain available while tracking.

| Approximate elapsed time | What to look for | What to do |
| --- | --- | --- |
| 0–16 s | A ringed planet and a molten one frame the feeding fans. A dark moon hangs just below the sun. | Cross the combs toward the blue shard. |
| 16–19 s | The line in the left hand draws the proposed trajectory. Blue becomes gold in a viable launch window and red when the trajectory strikes the moon. | Hold Grip and let go on gold. On a miss, hold R to draw the shard back and try again. |
| 19–26 s | The projectile curves around the moon. A shock front expands while a magnetic arc runs to the gill. | Track the flare. F stops it and R draws the front back until the gill has latched. |
| 26–46 s | Twenty-three folds retract, revealing a channel through the animal. | Fly through the opening. |
| 46–63 s | Two fields pull in opposite directions. Dust, light and the wall behind each well curve around it. | Take the outside line. Fire at the center of a well to weaken it for seven local seconds. |
| 63–69 s | The first sac contains a clutch of gold eggs. | F followed by E gives the clutch time to hatch. Fire leaves it behind. The rescue is optional. |
| 69–79 s | Behind the clutch is a smaller heart. | In the Past, stop time and lend the heart a beat. Look at the frozen animals around it. |
| 79–85 s | A moving light travels down a braided vessel to the return valve. | Resume time, switch to the Future, allow the artery to fill and hold R until the returning pulse crosses the branch. |
| 85–95 s | The root of the tether shines through its hooks. | Return to the Present and fire at the exposed root. The tendons pull apart. Any rescued young swim out into the light. |

Times describe one 60 Hz, unboosted run using the ordinary-input pilot. It took 94.67 seconds with the rescue and 93.23 without it. The boosted rescue at 30 Hz took 56.57 seconds. These are elapsed gameplay times. They exclude the transition to The First Morning.

## The throw

The suit operates in a compressed local frame. Distances, masses and time spans are scaled for flight. The two distant planets are rendered landmarks. Only the shard, moon and star participate in the orbital calculation.

The charged shard is a test mass. While it is held, the moon stays in its filter. Releasing the shard also releases the moon onto a prescribed circular path. The acceleration on the shard is the sum of the stellar attraction and the attraction of the moving moon. The moon term uses a five-unit softening length. The simulation measures the specific work done by that moving potential. A hit needs both contact with the stellar photosphere and more than 600 units of transferred specific energy.

`assist.ts` integrates five seconds at 180 Hz with velocity Verlet. The 901 samples occupy one reusable 36,040-byte array. Aim prediction, flight and playback in reverse read the same samples. The controls change the initial speed, so the three outcomes come from integration. At launch speed 125 the closest passage is about 32.21 units from the moon's center, outside its 24-unit radius. The shard gains about 2,135.67 units of specific energy. Removing the moon's attraction makes the same launch miss the 99-unit star by over 100 units. Tests compare the measured work against the change in kinetic plus potential energy at five successful launch speeds.

## Anatomy and time

The swept crossing test samples the flight segment at the gill plane. The leaf tips retract with the same opening fraction as the gate. The collision test keeps a small clearance margin. A successful opening latches before passage so that reversal inside cannot close the gill on the player. The ridge, curved lumen and organ envelopes constrain flight. The individual fine fibres, capillary branches and swimming animals are visual details.

Both wells add softened, oscillating acceleration to suit velocity, capped at 180 local units per second squared. Stasis holds the fields at a fixed phase. The player can still fly through them. A strike shrinks the organ, weakens the field and its light deflection, and drains the visible whirl. Reversing across a strike erases the suppression.

Separate `brood` and `heart` dials run on the common clock service. A loan in stasis advances one recipient while the surrounding anatomy remains frozen. The heart only accepts time in the Past. Changing age recalls its loan. Hatching takes 1.73 local seconds. The bypass takes 2.73. A saved clutch sets the campaign's `legacy.brood` flag. The 32 young use the clutch clock, then swim after the suit. Reversing their pursuit reads a bounded two-array history of 1,664 time and distance pairs. A change to the player's present location cannot rewrite the route they previously followed.

The return valve can only catch a receding pulse in the Future after it has filled. Firing at the concealed root or firing in a different age cannot cut the tether. The opened gill, brood decision, completed bypass, routed flow and final cut are committed causes. Time controls can still interrupt the flare, the pulse and the visible release.

## Rendering and verification

The chapter creates 21 distinct buffer geometries and 22 shader materials. The two gravity organs share geometry. A sum of chapter-owned attribute and index array byte lengths measured 20,284,748 bytes, about 19.35 MiB. This excludes shared textures, framebuffers, temporary construction buffers and driver allocations. Every chapter-owned geometry and material receives a disposal event on retirement.

The exterior has 31 articulated fans, translucent membrane patches and 7,168 independently seeded combs. The interior has 4,864 moving polyps, 37 moving cross-ribs, 200 branching corals, five kinds of vascular organ and 139 instanced swimmers including the brood. Vertex shaders deform the surfaces in signed local time. A thin-lens approximation bends the background wall around the gravity nodes. The sky pass samples bent sightlines near the moving moon. These optical effects are approximations. The sky and corona use separate passes so a real foreground moon can occult the photosphere and the luminous disc can sit in front of the mantle.

On the coarse tier, the same indexed surfaces select a shorter triangle list. The comb and polyp draws retain 2,240 and 2,048 instances, and 78 swimmers include all 32 hatchlings. A stable prefix of each seeded population survives a quality change. The collision model remains identical on both tiers.

| Sample from the player route | Detail triangles | Coarse triangles |
| --- | ---: | ---: |
| First exterior frame | 456,738 | 184,892 |
| Arc at the open gill | 930,610 | 458,784 |
| Heart transfer | 494,340 | 274,988 |
| Released sun | 467,852 | 248,500 |

These are Three.js frame counters from a development pass in Chromium with SwiftShader, using 960 × 540 landscape and 390 × 844 portrait captures. The later integrated compositor added four triangles to the sampled detail frames. Multisampled cinematic captures also ran in Chromium on Mesa llvmpipe. Software rasterization verified shader compatibility, visibility, controls, HUD layout and image quality. It provides no evidence of sustained 60 FPS on consumer hardware.

Run the focused suite with `node_modules/.bin/tsx --test tests/eater*.test.ts`. It exercises ordinary inputs at 12, 30, 60 and 120 Hz, assisted controls, manual deviations, both outcomes of the rescue, underdraw and overdraw recovery, reversal, loan interruption, age gates, field strength, gate sweep, procedural populations, eye offsets, quality changes and resource retirement. A separate browser pass caught multisampling artifacts on subpixel strands. Clamped interpolants and equal-intensity endpoints on very short particle trails eliminated the artifacts in the follow-up captures.

### First use of the interior shaders

The scenery factory queues the hidden interior programs when the player enters the chapter, using the same linear output variant as the world pass. It restores the previous render target immediately and skips this step during an immersive XR session. This reduces the work that first occurs during the eruption.

A local comparison used six separate Chromium launches at 640 × 360 with the cinematic setting and Mesa llvmpipe. At 24.45 seconds, the first sampled frame showing the inner chamber, three baseline submissions took 966–1,544 ms, with a median of 1,231 ms. Three precompiled submissions took 778–835 ms, with a median of 814 ms. Those CPU measurements exclude readback and JPEG encoding. A full offscreen warm-up draw lowered the transition cost further in one trial but added over two seconds to first display, so it was omitted. First-use compilation and buffer upload can still stall a software renderer.
