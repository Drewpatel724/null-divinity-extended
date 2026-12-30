# NULL//DIVINITY · Gameplay audit

> **Original campaign archive.** The following audit describes the 15-chapter release at `3368693`. The expanded branch has [five more chapters](docs/SECOND-HAND.md), [revised flight response](docs/RESPONSE.md) and [updated graphics, audio and benchmark notes](docs/ENGINEERING.md).

**Spoilers through the ending.** This is a source walkthrough of the default Web build. The fastest way to see how its systems fit together is to stop time, move across the battlefield, leave shots in one age and reappear in another. The pilot keeps moving, the world waits, and every shot remembers where and when it was placed.

## How to fly

| Intent | Keyboard and mouse |
| --- | --- |
| Start and approach the current objective | Hold **G**. Release to steer manually. Mouse or arrow keys turn the view. |
| Translate | **W A S D**, **Space** to rise, **C** or **Ctrl** to descend, **Shift** to boost. |
| Fly inertially | Hold **B** to coast. While coasting, **J** and **N** roll in opposite directions. |
| Use the hands | Left click or **Z** fires. Right click or **X** grips, returns fire or pulses. Release to throw. **E** absorbs or uses the nearby object. Local objectives change what these actions do. |
| Control time and reality | **F** toggles stasis. Hold **R** to reverse or **T** to accelerate. After taking the seed, cycle with **Q** or select Past, Present or Future with **1**, **2**, **3**. |
| Inspect or pause | Hold **I** to read the wristwatch. **V** toggles the HUD. **P** opens the guide and chapter controls. |

[Input](src/input.ts) merges device state before simulation. On touch, a second finger on the flight stick engages coasting and sideways movement rolls. On a [standard gamepad](src/gamepad.ts), use both sticks, triggers for the hands, left bumper to follow and right bumper to boost. The D-pad controls time. [Headset support](src/headset.ts) uses a secure, compatible immersive WebXR session, tracked controllers and [30° snap turns](src/rig.ts#L86). Controller vibration depends on the device. [Settings](src/settings.ts) retain sensitivity, rendering detail, audio, rumble and motion preferences. Unset motion preferences follow the operating system.

## The 15 playable chapters

The [chapter list](src/chapters.ts#L6) inserts [six voyages](src/voyage/route.ts) between nine stages of the main sector. The [crossing order](src/voyage/crossing.ts#L6) determines when each becomes available. Each voyage runs its own simulation and scenery at a different scale. Crossings clear held material, stored shots and rewind history. [Returning](src/voyage/crossing.ts#L77) restores the home sector clock, age, position and attitude, limits speed to 8 m/s and grants three seconds of protection. The harbour after the ending belongs to chapter 15.

| # | Chapter | What to do and what the game evaluates |
| --- | --- | --- |
| 1 | **The Molt** | Fall past the four sections of a [courier](src/matter.ts#L41). The break is scheduled 3.325 world seconds after launch. Automatic stasis begins after 3.78 suit seconds. Approach and absorb the stellar seed to unlock [Reality Fracture](src/game.ts#L225). |
| 2 | **Vesper** | Divert the circuit in the Past. The Armada loses its shield and [five shelters](src/eras.ts#L76) light in sequence at 0.31-second offsets. A soft landing on the Past's [train](src/train.ts#L88) lets the roof carry you. |
| 3 | **The Tidal Refuge** | In the Past cut the mirror cable. In the Present catch the drifting mirror, match the moving socket and release. Initial [docking limits](src/voyage/pelagos/sim.ts#L228) are under 5.7 m separation and under 7.5 m/s relative speed. Pull the rail tangentially to spin the habitat. Its [430 m floor](src/voyage/pelagos/frame.ts#L16) gains apparent gravity proportional to angular speed squared. Focus sunlight on the gardens in the Future. |
| 4 | **The Armada** | Break the exposed [Present seal](src/game.ts#L245) in the ship graveyard. It has 85 health. A clean [thrown impact](src/gravity.ts#L446) deals 110, so one piece of salvage can open the route. |
| 5 | **The Hollow Saint** | Inside the torn hull, send an [acoustic pulse](src/voyage/pellicle/sim.ts) and catch its returning front. Propagation speeds are 98, 123 and 154 across the three ages. Pull a nerve sideways and release inside the 205–272 tension band. Its [reflected waves](src/voyage/pellicle/frame.ts) respond even to a weak pluck. Follow the wave, shift to the Future to open the pupil and ride the current through the constricting passage. |
| 6 | **The Iris** | Enter the aperture in the Future. Its [clearance](src/game.ts#L174) oscillates with world time. Freeze it wide and fly through, leaving 1.05 m of radial clearance for the suit. Simply changing age beside the rim cannot bypass [the gate test](src/game.ts#L265). |
| 7 | **The Exodus** | Hold grip to split a convoy around a column, release it to reunite through the ice, reverse the damage to Aster, tow and launch it into the updraft, open the fracture, and lead the fleet in your wake. Freeze the pressure wave and boost through it. [Passage checks](src/voyage/shoal/sim.ts#L197) require at least 70% of the 2,048 skiffs alive, or 1,434. |
| 8 | **The Wardens** | Fight three moving [sentinels](src/combat.ts#L216). Watch the central shot, the horizontal pair and the vertical pair. Strafe after their aim locks, return incoming rounds, or leave their age. |
| 9 | **A World in a Drop** | Dive through the drop, follow the coastline and fire through the turning mirror when its hub opens. Fly ahead of Ione and pull in the orbital plane to raise the high point to 411–521. Release, race ahead, then fire from behind near apoapsis. The [orbit solver](src/voyage/vespers/kepler.ts) integrates position and velocity and derives the instantaneous ellipse. [Success](src/voyage/vespers/sim.ts#L203) requires a low point of at least 354, a high point below 632 and eccentricity below 0.19. Reverse a missed burn and try again. Once safe, return to the beacon at daybreak. |
| 10 | **The Orrery** | [Absorb the choir](src/game.ts#L237) at the cathedral. This restores health, starts the Custodian encounter and raises [lance damage](src/gravity.ts#L381) from 16 to 22. |
| 11 | **The Palimpsest** | Carry two counterweights on separate flights. Rewind the first echo to free the second. In the Future freeze the two at their crossing, absorb both, then [reach through the mirror](src/voyage/parallax/sim.ts#L428). The echoes reproduce your own routes and gestures. |
| 12 | **The Recursion** | Break the Custodian's [three shells](src/combat.ts#L20) in Past, Future, Present order, with 462, 484 and 660 health. Silence either palm, defeat the reflecting shell with a returned shot, thrown mass or stored volley, then evade replies aimed at your own firing positions. |
| 13 | **The Photon Sea** | Take the far clock, tether the skiff until the clocks differ by 2.34 seconds, then fly with the spin to shift the light blue. [Shoot the delayed image](src/voyage/umbra/sim.ts#L295), race the returning pulse to the relay and open both hands. |
| 14 | **The Last Surface** | Fly into the horizon. [Crossing](src/game.ts#L290) clears active rounds and stored volleys, releases the held body and resets orientation for the passage to the other side. |
| 15 | **The Interval** | Approach the relic and release fire, grip and absorb. After the opening cue, stay within 28 m for [6.6 continuous seconds](src/game.ts#L303). Moving is allowed. Intervening resets the wait. Continue flying among the witnesses and [rescued families](src/harbour.ts#L21) after the ending. |

## What the simulation remembers

**Two clocks.** [Flight.advance](src/flight.ts#L330) subdivides each active frame into equal suit steps of at most 10 ms. The [world step](src/flight.ts#L173) is scaled by 1 normally, 0 in stasis, −1.6 in reverse or 2.75 under acceleration. A charged manual stop lasts up to four seconds. In the Interval both clocks advance together. [The watch](src/dial.ts#L15) turns once per 12 seconds and adds the skiff's clock during the relevant Photon Sea phases. Its counter changes from 7,429 to the convoy's live count, then the count rescued. The [gears](src/escapement.ts#L21) use involute tooth profiles. [Tick sounds](src/chronometry.ts) respond to the actual clock crossings near the helmet. [Flyby sounds](src/acoustics.ts#L49) predict closest approach up to 0.24 seconds ahead, using relative velocity even when debris freezes or reverses.

**Rewind has boundaries.** [History](src/history.ts#L11) uses up to 360 samples over a maximum 5.8 world seconds. It restores debris motion and damage, actor pose, aim and firing clocks, and 64 round slots including delay, age and return state. A held piece stays with the pilot. Advancing again branches the history. The pilot's position, defeated enemies, boss health, broken mirror and completed objectives persist. Voyages supply local rules, including reversing a hull breach, orbital state or signal path. Switching age changes what can be touched or hit at the current location. Selected consequences such as Vesper's power diversion persist across ages.

**A test for stored shots.** During combat press **F**, fire from two places, change age, and resume time. Return to the original age and watch the shots leave from those places. [Powers.lance and discharge](src/gravity.ts#L288) store up to nine packets during manual stasis, each with an origin, intended contact, age and power. Matching packets discharge at least 46 ms apart. Each ray checks the scene again, so something moving into the line can take the hit.

## Flight, contact and destruction

- [Free flight](src/attitude.ts) rotates a local frame with quaternions, allowing flight through the poles. Coasting retains momentum without thrust. Releasing it damps the bank back to level. [Navigator.steer](src/navigator.ts) guides approaches and selects clearance paths around obstacles. The player still chooses ages, actions and timing.
- [Grip](src/gravity.ts#L107) looks for an approaching bolt first, then suitably aligned salvage within 97 m, then emits an impulse if empty. A parry intercepts an unobstructed bolt within 39 m and sends it back at 213 m/s using a predicted intercept. Held material follows a spring in suit time. Obstruction can sever the tether. A throw combines mass-dependent launch speed with 22% of suit velocity and kicks the pilot back.
- [StructureField](src/contact.ts) indexes collision geometry in 48 m cells and filters it by age independently of visual culling. [Swept contact](src/swept.ts#L38) tests triangle faces, edge capsules and vertices. [Projectile tests](src/trajectory.ts) account for relative motion. The sight line and actual emitter path both matter near cover. Throws compare impacts within the step, giving cover priority on ties.
- [DriftSolver](src/kinetics.ts) limits free debris pairs to within 214 m of the suit and searches 8 m cells and their neighbours. Friction changes translation and spin around one hinge axis per body. [Damage](src/gravity.ts#L189) can tear bays, dislodge armour and scatter nearby pieces. [Reusable pools](src/matter.ts#L3) reserve 88 fragments and 32 small chips. Distant fleets contribute scale. Only the local interactive set participates in this collision model.

## Opponents, crowds and animation

[Combat.fight](src/combat.ts#L298) steers enemies toward moving formation targets and predicts where to aim. Wardens commit to their aim 0.36 seconds before release and the Custodian 0.46 seconds before release. Bolts continue in flight after an age change and can hit when the age matches. [Articulated armour](src/armor-contact.ts#L139) and [emitter transforms](src/trajectory.ts#L100) connect moving parts with hittable surfaces and shot origins. A palm hit can interrupt that hand independently. After four seconds without damage the pilot recovers five health per second. [Reconstitution](src/combat.ts#L280) clears incoming fire and grants 3.5 seconds of protection.

The Custodian's final shell uses [ReturnPath](src/trajectory.ts#L108). It remembers up to six firing origins and their ages, spaced at least 0.18 seconds apart. [Replies](src/combat.ts#L249) address the last 4.3 suit seconds, newest first, staggered by 86 ms. Rewinding the outside world leaves this memory intact. This behaviour is deterministic.

In [Fleet](src/voyage/shoal/fleet.ts#L7), 256 formation centres guide 2,048 skiffs at 30 Hz. Each skiff has position, velocity, heat and route state. A spatial hash limits neighbour comparisons. A 180-sample buffer supports reversal. Fly during stasis and the pilot still lays down a wake at 6 m intervals, up to 192 points. [Visibility budgets](src/voyage/shoal/visibility.ts) govern drawing independently of survivor accounting.

[Palimpsest traces](src/voyage/parallax/track.ts#L23) record the pilot, weight, rotation, grip and firing gesture. Long traces thin at 8,192 samples while retaining the crossing mark. Replay aligns each flight at that mark, interpolating positions and blending orientation with quaternion slerp. A detour on one flight remains visible in the echo.

## Three optional interactions

1. **Knock on the tug.** Near the Pelagos engineer's window, tap **E** in a rhythm of up to eight beats. [Signal](src/voyage/pelagos/signal.ts#L42) measures the taps on the pilot's clock. The [engineer](src/voyage/pelagos/gesture.ts#L25) turns toward the visitor, with elbow positions solved from the wrist and shoulder. The answering lamp follows local time. Reverse to see it retrace without replaying each sound.
2. **Return the paper bird.** Catch it and throw it through Aster's slot. [The flight model](src/voyage/shoal/bird.ts) uses the same wind and drag for preview and throw. It bisects the path 14 times to find the first crossing and checks speed against a 14.4 m/s limit. A successful delivery carries into later chapter bookmarks. Look inside the [harbour launch](src/launch.ts#L349) for the hanging keepsake.
3. **Strike the clocks.** While tethered in the Photon Sea, fire at the clock glass. [Two hammers](src/voyage/umbra/repeater.ts#L59) each wait two teeth of their own clock. The gap between the strikes makes the changing rate audible.

## Scope and recovery

[FlightLog](src/chapters.ts#L23) keeps a route-specific list of reached chapter entrances, the last selection, validated survivor counts and the bird flag in local storage. [Recall](src/game.ts#L56) rebuilds an approach with its prerequisites. A partly completed manoeuvre, loose debris and the rewind buffer are transient. If storage is unavailable the bookmarks last for the tab. The [optional core route](src/main.ts#L37) omits the six voyages and uses simpler encounters. The full encounter rules are selected by the [route manifest](src/game.ts#L244).

The [Photon Sea model](src/voyage/umbra/gravity.ts) uses a Kerr-inspired equatorial clock calculation with spin 0.867, compressed scales, stored light history and a curved return path sampled over 64 segments. Its scope is the timing puzzle. The [orbital model](src/voyage/vespers/kepler.ts#L102) uses planar velocity Verlet integration with a controlled pull and discrete burn. Neither is a general astrophysics simulator.

The [desktop loop](src/main.ts#L90) requires WebGL 2, skips hidden tabs, caps active catch-up at 0.48 seconds per frame and suspends drawing on context loss. [Adaptive resolution](src/resolution.ts) manages rendering cost. Simulation step sizes, sampling rates and object budgets above are code limits. They do not establish a measured frame rate or guarantee identical behaviour on all hardware.
