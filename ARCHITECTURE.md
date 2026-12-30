# Anatomy of a flight

[NULL//DIVINITY — EXTENDED](README.md) · [Flight manual](GAMEPLAY.md) · [Physics](PHYSICS.md) · [Rendering](RENDERING.md) · [Tests](TESTING.md)

A chapter can be flown in a browser with sound, in a headset with two views, or in a Node process with neither. All three advance the same [Game](src/game.ts). Start there to follow an input, in [chapters.ts](src/chapters.ts) to follow a save, or in [view.ts](src/view.ts) to follow a pixel.

```mermaid
flowchart TB
  UI["Keyboard, pointer, touch, gamepad or tracked hands"] --> Input["Held actions and press events"]
  Pilot["Test pilot"] --> Input
  Input --> Flight["Flight.advance"]
  Flight --> Game["Game.onStep"]
  Game --> Crossing["Crossing"]
  Crossing --> Home["Home sector and combat"]
  Crossing --> Mission["Active voyage"]
  Home --> State["Pose, objectives, clocks, outcomes"]
  Mission --> State
  State --> Log["FlightLog at campaign entrances"]
  State --> View["View and active scenery"]
  State --> HUD["HUD or tracked visor"]
  Game --> Cues["Cues"]
  Cues --> Sound["Web Audio and haptics"]
  Cues --> View
```

## From the title to a running game

The [entry point](src/main.ts) creates the sound system, HUD, route and game. The opening image has a chance to paint while [shared textures](src/sky.ts) load. The shell can retain an early start gesture and keys held through launch. The title controls stay inert until their handlers are bound.

[View](src/view.ts) constructs the renderer and the persistent home scene. [Cosmos](src/cosmos.ts) exposes a structure field, assigned to `game.field`. This is an important connection. Some collision data comes from the same layout that places visible architecture. A test needing real home cover can construct the layout with a plain Three.js shader material and use its field without drawing.

[Controls](src/input.ts) owns the current game, preferences, chapter log, controller polling and the paused game beneath a preview. Replacing a flight stops the prior sound scene, clears transient effects and held actions, invalidates the fracture and temporal caches, restores the structure field and resets frame timing. It can install a new game or the suspended one.

The title’s [flight list](src/title.ts) comes from the manifest. A query such as `?chapter=18` preselects a preview. Starting from the world, unfocused Enter or the controller’s Start button can follow the link. An explicit **Begin campaign** clears the linked selection. Preview rows and shortcut labels use the same destination list. [Title tests](tests/title.test.ts) · [Preview tests](tests/flight-preview.test.ts)

## One frame, many steps

The desktop loop skips hidden tabs and gives the display to an active headset session. The first callback after a timing reset contributes no elapsed time. Ordinary active frames accept up to 480 ms, idle frames up to 310 ms. Within the accepted interval, [Flight.advance](src/flight.ts) subdivides active time into equal steps of at most 10 ms. A full 480 ms catch-up can therefore run 48 simulation steps before one draw.

1. **Poll once.** [Input](src/input.ts) combines held motion axes and buttons. A new button edge can also call `Game.press`. A held button must not become a fresh click on every physics tick.
2. **Advance the suit.** Update time, hand state, pending recoil and the world rate. Move in suit time. A frozen world still leaves room to manoeuvre.
3. **Route the step.** `Game.onStep` runs the suit update and asks [Crossing](src/voyage/crossing.ts) to handle the step. A pending transfer or active voyage consumes it. Otherwise home physics, combat and story progression run.
4. **Sample consequences.** [Acoustics](src/acoustics.ts) observes the current state. The simulation can emit cues carrying timestamps, era, positions, contact anchors and listener-relative values.
5. **Present once.** The dispatcher visits the log, delivers queued cues to sound, haptics and effects, clears the queue and refreshes Penumbra’s continuous audio readings. The renderer draws the world and the HUD reads the result. A second view or an auxiliary reflection cannot advance a mission.

The simulation classes build on each other. [Flight](src/flight.ts) owns movement and clocks. [Powers](src/gravity.ts) adds matter, held objects and lances. [Combat](src/combat.ts) adds targets, damage and encounters. [Game](src/game.ts) supplies the home route and delegates to missions. For the integration rules, see [Physics](PHYSICS.md).

### Following a single input

In Chapter 16, press **F**, then **Use** near the wheel. The keyboard binding becomes `KeyE`. [Game.press](src/game.ts) forwards the edge to [Second.press](src/voyage/second/sim.ts). The mission tests proximity and phase, then requests a clock from [Loan](src/voyage/loan.ts). If accepted, the simulation emits a cue and keeps the recipient’s ID and position.

At each subsequent substep, Crossing applies the signed local time limit, then steps all registered dials **before** calling the mission. The wheel gets a positive increment in a stopped harbour. Its angular speed and phase drive the [wheel view](src/voyage/second/view.ts). A later Grip and release can arm it. The weight launches on a positive world step. Because the handoff and release live in the simulation, a test can verify conservation without loading a shader.

## How the route is composed

[Mission factories](src/voyage/route.ts) create simulation objects. [Scenery factories](src/voyage/map.ts) create graphics for the same IDs. The two registries correspond by key. Their [interfaces](src/voyage/types.ts) allow the simulation to run without a canvas.

| Route term | Meaning |
| --- | --- |
| Home stage | An index in the shared home story. The nine named entrances use `home-0` through `home-8`. |
| Voyage | A named mission with its own local system and scenery. Its numeric region selects renderer and sound behaviour. |
| Campaign chapter | A visible entrance in `chaptersFor`. A voyage and a home entrance can share a stage number. |
| Phase | An internal objective within a mission. Most phase changes leave the scene and chapter log intact. |
| Preview | A separate flight with an example history. Penumbra is available here and has no campaign chapter number. |

The six original departures occur **before** the following home entrances.

| Home stage | Voyage ID | Voyage chapter | Return chapter |
| ---: | --- | --- | --- |
| 2 | `pelagos` | 3 · The Tidal Refuge | 4 · The Armada |
| 3 | `pellicle` | 5 · The Hollow Saint | 6 · The Iris |
| 4 | `shoal` | 7 · The Exodus | 8 · The Wardens |
| 5 | `vespers` | 9 · A World in a Drop | 10 · The Orrery |
| 6 | `parallax` | 11 · The Palimpsest | 12 · The Recursion |
| 7 | `umbra` | 13 · The Photon Sea | 14 · The Last Surface |

The Molt and Vesper open the route. The Interval follows The Last Surface. The `continuation` array appends five IDs in order, `second`, `ocean`, `archive`, `eater`, `morning`. They share internal stage 9. The `edition` manifest also registers `penumbra` for independent entry. A bare `new Game()` has an empty manifest. Pass `edition` when testing the complete release.

For development, `?original` selects the fifteen-chapter itinerary with the current engine. `?core` selects the home stages alone. To compare historical code, use the [pinned original snapshot](VERIFIED-STATISTICS.md#reproducing-the-comparison).

### The transition that can last less than a frame

A home objective can complete on the final substep of a displayed frame. At that instant the stage already points to a new entrance, while the departure has yet to be scheduled. `Game.changingChapter` checks both an active crossing and `nextVoyage(stage)`. That prevents the pending return entrance from being saved prematurely and keeps its enemies from attacking during departure.

An ordinary departure announces the fold 2.65 seconds before entering. Crossing records the home pose, velocity, age and world time. Entry clears transient navigation, loan clocks, stored shots, grip, attitude and reversal history. The new region starts from local time zero. On an ordinary return, after a 3.41-second departure interval, Crossing restores the home frame, limits inherited speed to 8, restores health and provides three seconds of protection. The Exodus also commits the survivor count and paper bird.

**The harbour is the exception.** After the relic sequence, the families arrive. On the full route the game waits 17.1 seconds and calls `unseal` in the existing harbour. The pilot’s pose, water, wave and launch path continue into Chapter 16. The later missions hand off directly to the next continuation. The last morning and Penumbra both let the player remain in flight after completion. [Handoff tests](tests/second.test.ts) · [Journey tests](tests/journey.test.ts)

## Saving and resuming

[FlightLog](src/chapters.ts) stores validated **chapter entrances**. The record contains a latest entrance and a list of reached entrances. A row can carry the number of families, the bird and a small set of prior outcomes. A reload rebuilds a mission in its starting state. GPU objects, clocks in progress, individual skiff poses, shot history and memory-film images are transient.

| Earliest entrance carrying a decision | Values accepted from then on |
| --- | --- |
| 8 · The Wardens | Integral survivor count from 1,434 to 2,048 and an optional paper bird |
| 17 · The Ocean Above | Aster’s survival and whether the pilot waved |
| 18 · The Archive of Dead Gods | The nursery rescue |
| 19 · The Eater of Light | The Archive echo |
| 20 · The First Morning | The brood rescue |

The first entrance is always available. The log reads a JSON string of at most 4,096 characters, then walks the route in order. A missing entrance or a required missing population ends the recovered prefix. It accepts the requested latest entrance only if that entrance was recovered. Decisions from a future chapter are masked on read. The log can read the corresponding original v1 record when the extended v2 key is absent. Browser storage is **origin-specific**. A separate deployment cannot see another origin’s progress.

The writer skips idle or paused games, previews, in-progress transfers and the brief stage-9 interval before the first extended mission. A repeated visit to the same entrance is cheap. Reaching a new one, or arriving with different prior outcomes, can update the log. Revisit builds a fresh game, reconstructs home state with `recall`, marks earlier voyages as done and immediately enters the requested mission when applicable. The last sunrise choice can be made again on a new visit.

[Preferences](src/settings.ts) separately validate mute, rumble, motion, sensitivity and detail. An unset motion preference follows the operating-system setting. Storage errors leave the running tab usable. [Settings tests](tests/settings.test.ts) · [Save matrix](tools/save-matrix.ts)

### Why the showcases do not unlock the story

A preview begins on a fresh game. It sets `journey.preview`, supplies the 2,048-family sample history, marks preceding departures complete and chooses the appropriate earlier outcomes. The preview flag persists through further chapter changes. The campaign writer ignores the entire flight.

When a preview starts from a paused campaign, Controls keeps the original game object in memory. Starting another preview leaves that original object in place. **Return to flight** reinstates it and republishes continuous sound properties without replaying past events. From the title, **End preview** instead returns to the title. A reload loses the suspended object but preserves any already stored campaign entrance.

## Audio follows events and surfaces

The [sound system](src/audio.ts) separates chapter scores, speech, mechanical cues and a helmet path. Browsers may defer playback until a user gesture. The initial group consists of `vesper`, `awakening`, `resonance` and `interval`. The live graph can proceed after the opening warning decodes or a short timeout. The remaining effect and voice reels load separately. A late score can join at the corresponding playhead.

A fold can queue the destination score. The live cache retains the current expedition score and at most one requested incoming movement, in addition to shared reels. A pending decode checks whether its result is still wanted. This matters when a player jumps quickly between showcases. Existing fading audio nodes can briefly outlive a cache entry. Offline verification has a separate path for loading the complete set.

| Flight | Named score | Additional live response |
| --- | --- | --- |
| The Second Hand | `spring.mp3` | Independent escapements, loan and hinge cues |
| The Ocean Above | `strata.mp3` | Absorption follows the actual depth field |
| The Archive of Dead Gods | `ledger.mp3` | A strong, long enclosure return |
| The Eater of Light | `heart.mp3` | Filters change at the gill plane |
| The First Morning | `east.mp3` | Open coastal response and the last clock |
| Penumbra | `umbra.mp3`, shared with The Photon Sea | Load on the tether, frequency shifts and individually timed signals |

The [mechanical clock](src/chronometry.ts) detects signed second crossings while the dial is close. [Flight cues](src/flight.ts) can carry distance, pan, rear direction and a bounded Doppler term. [Propagation](src/propagation.ts) varies filtering and feedback with the current medium. Unequal delay taps at 41, 73, 129 and 221 ms have distinct pan positions. Speech and score have separate routing. The effect represents the suit reconstructing an event.

In Penumbra, the [winch](src/voyage/penumbra/winch.ts) follows load and finger pressure. The [pickup](src/voyage/penumbra/acoustic.ts) compares photon frequency at emission and reception via the four-vector contraction `−k·u`. Continuous tracking uses a simplified outgoing wavefront. The actual two arrivals use the solved rays. The same half-float return table also lights the disk. Recomputing readings from the current trajectory makes reversal possible without scheduling spurious future arrivals. [Pickup tests](tests/penumbra-acoustic.test.ts)

## Input, stereo and interruption

The [HUD](src/hud.ts) translates mission hint tokens into keyboard, touch or [gamepad](src/gamepad.ts) prompts. A touch player cycles eras, so a hint can request two taps. Opening the guide clears held input, releases pointer lock when necessary, pauses an active game and suspends audio. Losing focus or hiding the page can do the same.

A [headset session](src/headset.ts) has its own animation callback. It accepts at most 80 ms per callback, updates the [rig](src/rig.ts), steps and dispatches once, then draws each eye with its projection and the tracked [visor](src/visor.ts). Missing poses or lost visibility can pause the flight. An interrupted display can return to the ordinary screen. Rendering two views must never charge two seconds of stasis for one second of flight.

### Graphics recovery

On `webglcontextlost` the shell prevents the default loss handling, stops drawing, leaves a headset session, opens the guide and retires graphics resources. View drops shadow and temporal resources, local scenery, render targets and cached fracture state. A partially recorded Penumbra experiment is marked for recovery. The simulation and campaign log remain separate from those handles.

On restoration, the shell resets timing, resizes and releases the recovery guard. The next render can recreate the active scenery from the mission. A new capture can replace an unfinished memory. A permanently unavailable WebGL 2 context cannot draw the game. [Renderer details](RENDERING.md) · [Tested environments](TESTING.md)

## Working on the game

After the [normal installation](README.md), these commands isolate different questions.

```sh
npm run check
node --import tsx --test tests/second.test.ts tests/ocean.test.ts
npm run test:flight
node --import tsx tools/measure-release.ts
```

TypeScript checks the game and test sources, then the TypeScript tools. The chapter tests can set up individual physical situations. [ThroughFlight](tools/whole-pilot.ts) instead performs a continuous run by sending actions to the game before each step. [The expedition harness](tools/expedition.ts) attaches the real collision field, records the route and reloads all reached entrances. This answers a simulation question. Browser input dispatch, shader compilation, audio output, wall-frame timings and hardware compatibility have [separate checks](TESTING.md).

For a graphics change, inspect the [build entry](tools/build.mjs) and the [render pipeline](RENDERING.md) together. Shader files enter the bundle as text and the packed tables as binary. The diagnostic build enables the fixed-step lab. The production build sets `__TEST__` false. [Build provenance](BUILD-PROVENANCE.md) describes the distributed outputs.

### Adding or changing a voyage

1. Keep gameplay in `sim.ts`. Supply a stable ID, title, objective, stop radius, phase, contextual hint and completion state. Use the signed world step for reversible matter and the positive suit step for player actions.
2. Register the simulation in [route.ts](src/voyage/route.ts) and the scenery in [map.ts](src/voyage/map.ts). Review [crossing.ts](src/voyage/crossing.ts), [types.ts](src/voyage/types.ts) and [chapters.ts](src/chapters.ts) together. Reordering an entrance can change a storage key.
3. Give the view a root and an update that reads game state. It can be called once per eye or with the previous era. Dispose owned resources on exit and leave shared textures available.
4. Test the boundary cases. Try a late input, a held control at arrival, exhausted reverse history, an interrupted loan, a hidden tab, replay from a saved entrance and a preview entered from a paused campaign. Compare assisted and manual approaches.
5. Add a control-driven pilot for the successful route. Check the browser separately at both detail tiers, including an actual exit and re-entry. A constructor test alone cannot expose a missing texture or a leaked target.
