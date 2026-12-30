# XVII · The Ocean Above

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

The first proof that the city is inhabited is the traffic. The ferries descend into sheltered streets as the sea falls. The windows begin to go dark. When you give a few seconds to the pump, its bright mechanical iris turns inside perfectly still water. You can follow that water all the way from the crest of a kilometre-wide breaker to the two sluices. The last thing through the gate is a glass kite with its young, if you saved them.

## Playing the chapter

Hold **G** to steer toward the bearing. **Boost** speeds up the dive. You can release either and fly freely. As in other chapters, the controller, touch and headset paths use the same flight actions.

| Beat | What to do | Visible consequence |
| --- | --- | --- |
| Dive | Cross the limb. Keep the near side of the great wheel in sight. | The planet’s surface clears and a translucent kite passes above eight submerged vaults. |
| Bell | Fire when the iris turns gold. | A pressure ring travels out through the masonry. Follow the new bearing into the hollow. |
| Surge | Wait until the wave curls down to the inhabited towers. Press **F**. | Motion stops in the crest, the spray, the kites, the traffic and the machinery. Your suit can still fly. |
| Pump | Move through the spray. Within 95 m, face the wheel and press **E**. Hold stasis for 1.94 seconds of pump time. | The pump spins on its own clock. The wrist retains the offset. Release stasis with **F** to open the two channels. |
| West | Hold **Grip** on the luminous current. Swing your aim to the gold basin. Release once the current reaches the catchment. | The water bends behind your hand. The west side lights up. |
| East | Shift to the **Past**. Direct the second current into the intact eastern basin. | The repaired basin stays open across ages. |
| Nursery | Approach the clutch. Use **F**, then **E** to lend it time, or **Fire** to leave. | Once it has had 2.32 seconds, the family is safe. Their rescue is carried into later chapters. |
| Return | Follow the clutch or ride the returning tide. Keep **G** held to track the passing adult. | The bell houses light up in the returning current and the city’s ferries climb back out. The next fold carries the pilot into the Archive. |

If you miss the stop or drop either stream, hold **R** until the wave is back in reach. You keep installed causes. A short freeze leaves partial winding in the pump. Releasing the clutch early lets you approach it again. A player can turn, strafe or leave focus at every point during the finale.

## Coordinate system and optics

The outer horizon uses a 5,100 km planetary radius and a near-root ray/sphere intersection evaluated in planet radii. A smooth flight fold compresses orbital distance outside the local chamber, fading to one metre per suit metre at 157 m altitude. The radial shell in flight coordinates is 1,700 m from the centre, around an air vault 2,480 m across. This keeps the pilot, impacts, hands and all near surfaces in a single coordinate frame. The large planetary surface is analytic. The physically simulated water covers the threatened district.

The same analytic limb forms a foreground meniscus as the player descends. Submerged structures become visible through it by degrees. Spectral extinction, a bounded light integral along the viewing ray and the periodic refractive map in `assets/tide.webp` give the water its colour. Its red channel measures incident light, green and blue encode slopes, and alpha carries crest foam. The water shaders combine two drifting samples and coherent smaller ripples. Total internal reflection, Fresnel weighting, foam, backlighting and caustic projection share the resulting normals and light.

Near the inner surface, the detailed path renders the city and animals behind the water into a separate target for the current eye. It caps the image near 273,000 pixels and omits subpixel deck detail and ferries from that pass. The visible city retains those features. The target never contains water, so the materials do not read their own output. An exception restores the previous render target, clear alpha and visibility. A browser without float render targets uses unsigned bytes. Performance mode omits the transmission pass, reduces volume samples and geometry, and preserves every mission trigger.

## Simulation

The free surface uses a 65 × 37 cell grid at 23 m spacing. Each cell stores depth and two horizontal discharges. The 30 Hz finite-volume step computes a Rusanov flux at every internal face. A single transfer is subtracted from one cell and added to the next. Wall pressure, dissipation, the gravity hand and open sluices affect momentum. The controlled regions draw water toward their channel or port. The drains recirculate the water within the globe.

The grid stores 180 states in a ring of 5,194,800 bytes. Reverse reads the stored fields exactly. The regional supervisor allows 5.8 seconds of signed world history. Stasis makes no forward grid step. A 19,240-byte half-float texture updates only after the grid changes. Vertex displacement and the suit’s signed depth query use matching grid coordinates, boundary feathering and travelling swells. The suit samples currents near the surface and feels vertical acceleration under the breaking crest.

An overturn has two heights at some positions. A separate ballistic sheet spans 1,240 m and follows gravity at 8.24 m/s², local wave depth and the pump split. It has two independent central edges so no stretched triangle can bridge the split. The distal jet uses a damped three-dimensional pursuit equation with a speed cap. Release preserves launch momentum and starts free fall. A separate bounded position and velocity history lets the player gather a missed stream. The breaker and spray are reduced models of the flood. Mass accounting applies to the finite-volume grid.

The glass kites are five independently posed bodies. Mantle, ribs, sail, paired wings and distal filaments share an animated spinal curve. Its phase lags toward the tail. The two nymphs share the nursery clock and follow the moving clutch. Their parent passes through the gate on the same signed path the focus control tracks. No camera animation takes over.

Contact checks include the twenty inhabited stems and crowns, diving bell, eight submerged booms, four annular rims, pump, tilted sockets, gate piers and moving nursery. Small ferries, distal fins, wires and the far skyline supply visual scale. Collision uses envelopes of the substantial solids. A test drives the suit into the bell at full thrust and then leaves by ordinary flight.

## Reproduction and results

Run `node_modules/.bin/tsx --test tests/ocean*.test.ts`. The thirteen tests cover free-surface conservation and reversal, jet momentum, input timing, missed stops, missed releases, both rescue choices, stasis exhaustion, the Past gate, folded contact, boost collision, stereo poses, alternate ages, detail switches, render-target restoration and disposal. The gravity and drain stress run checks a relative mass error below 0.000002. A separate 120-second continuous forced-flow probe stayed finite.

The ordinary-input pilot in `tools/ocean-pilot.ts` completed all fourteen phases and rescued the nursery in 92.70 seconds at a 60 Hz input cadence and 93.17 seconds at 12 Hz. It never sets the mission, camera pose or world clock. A separate hint-only test with a 660 ms reaction delay and no boost completed without a retry. These measurements describe simulation time.

| Local time in the 60 Hz pilot | Shot |
| --- | --- |
| 20–23 s | Waterline, kite and submerged wheel |
| 38–40 s | Reveal of the bell houses |
| 46.5–51.8 s | Crest, stopped spray and approach to the pump |
| 52.5–54.4 s | Pump turning on borrowed time |
| 66.6–69.7 s | Eastern current and adult kite |
| 73–75.3 s | Nursery moves through still water |
| 87.8–90.4 s | Reunion between the two gate piers |

Local Chromium inspections used ANGLE and Mesa llvmpipe. Each sampled image came from a real `Game`, `View` and pilot, with fixed 1/60-second simulation updates between sample times. Checks included 51 cinematic samples at 960 × 540, 31 portrait performance samples at 384 × 696, and 25 samples at 664 × 374 with float render targets deliberately disabled. The last pass logged the expected missing-extension warning. No shader compilation or page error occurred in those passes.

| Cinematic sample at 960 × 540 | Calls | Triangles |
| --- | ---: | ---: |
| Orbital limb, 3 s | 13 | 39,610 |
| Submerged gate, 21.8 s | 69 | 375,608 |
| Crest, 48.8 s | 65 | 447,610 |
| Two-age transition, 63 s | 119 | 927,978 |
| Reunion, 89.2 s | 40 | 404,882 |

Counters include the shared renderer, hands and compositor. The two-age transition includes both worlds. Reducing the live transmission range and omitting tiny details from the extra pass lowered the sampled crest from 112 calls and 728,262 triangles in an earlier render. A software trial of staggered warm-up draws moved stalls into the approach and was omitted. First use of new shaders and buffers can still hitch on software renderers. These samples establish WebGL compatibility and scene cost. They do not establish a sustained hardware frame rate.
