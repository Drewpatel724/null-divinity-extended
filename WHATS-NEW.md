# The first thing you can give away

[Play EXTENDED](https://null-divinity-extended.vercel.app/) · [First flight](GAMEPLAY.md) · [Before and after, in numbers](VERIFIED-STATISTICS.md) · [Original game](https://null-divinity.vercel.app/)

In the original ending you waited by a relic and chose to leave the universe alone. In EXTENDED you fly into the crowd you spared. Stop the harbour clock and look into the launch called Aster. The ship keeps moving. A child behind the window raises her hand.

**Try it now.** Select **Play extended** or press **Y**. Press **F** at the window. Wait a beat, then press **E** to answer. For the black-hole experiment, start **Fly Penumbra** with **U**, tap **E** before approaching the boat and hold **I** to watch the second arc arrive.

## Five chapters beyond the old ending

| Where | What you do | What makes it possible |
| --- | --- | --- |
| 16 · [The Second Hand](src/voyage/second/sim.ts) | Wave, lend one wheel a clock, release a counterweight and tow a launch through a stopped shock front. | A loan keeps one mechanism moving in stasis. Spring energy, angular velocity, rail contact and release timing determine the launch. Aster carries an articulated parent and child. |
| 17 · [The Ocean Above](docs/ocean.md) | Dive under a suspended ocean. Stop the crest, power a pump, bend two streams toward a basin and choose whether to guide a nursery through the flood. | A finite-volume shallow-water field and stored snapshots support reversal. A separate breaking crest, airborne spray trajectories, a moving light field and swimming creatures provide detail beyond the height grid. |
| 18 · [The Archive of Dead Gods](docs/archive.md) | Follow the same ship into its past, repair the clock in its present and take an imprint from its future. Blue gates lead off the story path. | Transformed position, orientation and velocity carry through apertures. Four authored story addresses sit in a 7,429-address procedural space. They share a vocabulary of ruins. |
| 19 · [The Eater of Light](docs/eater.md) | Drop a shard into a moving moon’s field, ride the flare into the gill, cross two wells and reach the brood and the heart. | The prediction and the actual throw use the same 180 Hz trajectory integrator. Rewind lets you change release time. Local clocks, animated fans and thousands of combs and polyps make the interior react. |
| 20 · [The First Morning](src/voyage/morning/sim.ts) | Carry the last gift onto the pier. Decide whether to release your power. Stay after the choice and test what still obeys you. | The harbour reads the rescue count, paper bird, Aster’s fate, gesture, nursery, echo and brood. The two choices change how the clock works after sunrise. |

A showcase starts from an authored successful history. Flying through the campaign carries *your* history across the original ending. A showcase never unlocks an entrance in the campaign log. When you try a showcase from a paused game, the suspended game stays in memory until you leave the tab.

## Penumbra and The Last Orbit

[Penumbra](https://null-divinity-extended.vercel.app/?preview=penumbra) is an independent rescue, accessible from the first screen. Send a seed into the rotating hole. Split it deep enough that one fragment falls in with negative conserved energy and the other can tow a lifeboat away. Launch the sail in the Future. The fragment and the light announcing it take different paths. Wait at Alcyone’s window for the signal.

- **Read incoming light.** A pulse reveals regions of the disk with the same calculated travel time. Reverse the world to bring a band back. The instrument follows the sample.
- **Send two beams.** Aim the sextant at the escape boundary and fire. One beam escapes. One falls. The escape cone depends on the pilot’s position.
- **Ride the gravity well.** Coast with the stabilizers off. The [flight model](PHYSICS.md) resolves a local frame and supports a recovery path after a missed split.
- **Send a memory.** Record three seconds of motion and actions. Two mirrors replay that recording after different calculated delays. Give one mirror back its clock, align the images and join them in the Present. You can send another gesture after they settle.

The rescue has its own completion state. It adds no numbered chapter or campaign checkpoint. [Guide and optional discoveries](docs/PENUMBRA.md) · [Numerical tests](tests/orbit-numerics.test.ts)

## What changed in the first fifteen

| Area | What carries through |
| --- | --- |
| Movement and contact | Directional thrust damps slip after turns. Boost has its own braking response. Coast preserves momentum, and firing in coast produces recoil. Surface damage follows moving targets. |
| Suit | The mechanical watch gained local-clock and optical readings. Its glass, rim, hand and reflection respond to nearby light. The gauntlets pick up directional wear and short screen-space reflections. |
| Exodus | The earlier bird rescue and crew window now fit Aster’s pressure suits and the later family encounter. The bird flag travels through saves to the final pier. |
| Interval | The old act of restraint still works. Its ending now hands off to Chapter 16 from different approach directions. Pressing another control during the coda no longer pushes the suit through the arrival. |
| Encounter behaviour | The original formation solver still steers 2,048 individual skiffs. The Wardens and the interruptible Custodian remain. New challenges centre on physical timing, creatures and a travelling family. The expansion adds no second autonomous battle fleet or networked model. |
| Audio | Five new scores join spatial cues, changes in propagation through water and membranes, overlapping chapter transitions and the delayed signals in Penumbra. The pilot, borrower and world clocks affect what you hear. |
| Rendering | Active-voyage disposal, depth-aware history, adaptive exposure, selective multisampling, view-dependent reflections and revised occlusion support the denser scenes. A failed or slow opt-in WebGPU lookup build falls back to the CPU. WebGL 2 draws the game. |
| Delivery | The new title distinguishes campaign and preview, shows the current destination, offers graphics and controls at launch, and presents eleven real load milestones. The portable build runs offline. The hosted build can count anonymous milestones. |

[Movement probes](docs/RESPONSE.md) · [Architecture](ARCHITECTURE.md) · [Rendering](RENDERING.md) · [Known limits](PERFORMANCE.md)

## What was calculated ahead of time

The development team used Voyager’s NVIDIA L4 for the Nautilus export, visibility, refracted light, spray paths, atmospheric tables and earlier gameplay checks. An RTX PRO 6000 produced the later cavity tables, moving caustics, plasma field, distant city and light-delay data. The browser samples these bakes while it computes flight, interactions, optical paths, the flood and the mission state locally. No player needs a cloud GPU account.

[Asset provenance](MEDIA.md) · [L4 production notes](docs/ENGINEERING.md) · [RTX production notes](docs/PENUMBRA-GPU.md) · [Game capture](TRAILER.md)

## How the two editions were compared

The [public original](https://github.com/Drewpatel724/null-divinity/tree/3368693a49edcf8386f27e70ae2347b0f40f3f5b) supplies the original counts. EXTENDED includes the current expansion work, the optical pass and the new release work. The in-game `?original` option uses the fifteen-chapter itinerary **inside the current engine**. To compare the original renderer itself, open the [separately preserved original](https://null-divinity.vercel.app/).
