# How I built NULL//DIVINITY

I gave a machine that can stop time a wristwatch. That raised a question I could test before I could explain the rest of the game. When the universe stops, which hand keeps moving?

[Play EXTENDED](https://null-divinity-extended.vercel.app/) · [Play the original](https://null-divinity.vercel.app/) · [The Second Hand](#the-second-hand) · [Read my prompts](PROMPTS.md) · [Inspect the original plan](docs/PLAN.md) · [Rebuild the release](BUILD-PROVENANCE.md)

## What I asked Astra to do

I started by asking Astra 6.3 in Codex to plan a first-person game about a cybernetic god. The opening image was specific. An inverted city hangs over a broken sphere. A sun is going out. Two mechanical hands come up, a radio counts 7,429 previous endings and the debris stops in midair. I wanted control almost immediately.

The [plan dated 26 December 2026](docs/PLAN.md) records the original route, intended timings, engineering choices and risks. I then pushed for a longer game with distinct objectives, an immersive view from the suit and enough mechanical detail to withstand a close look. I asked for parallel agents. Codex worked on individual voyages, the mechanics that connect them, rendering and automation. The [voyage registry](src/voyage/route.ts) and [scenery registry](src/voyage/map.ts) show where those pieces meet. My role was to set the direction, ask for those changes, review the experience and decide when to stop changing the game.

The rest of this account walks through design decisions that survived in the release. I can verify them in the code and tests. I have no reliable measurement of human hours, total agent calls or development cost.

## A rule small enough to wear

The [flight loop](src/flight.ts) advances the pilot in steps no longer than 10 ms. Each step also gets a second duration for the world. Multiply it by zero and the pilot can fly around a suspended wreck. Make it negative and the wreck travels back along its recorded path.

That gives the [watch](src/dial.ts) a useful job. At normal speed its two hands turn together. Freeze time and the suit hand passes the world hand. Hold it near the helmet and you can hear the difference. In The Photon Sea a third hand follows a skiff closer to the black hole.

I wanted the mechanism to make sense under the camera. The [high-detail gears](src/escapement.ts) have 96 involute teeth across five wheels. One [test](tests/escapement.test.ts) checks the clearance between the profiles. Another [set of checks](tests/dial.test.ts) follows the values on the face. Mechanical clearance and a readable answer to “is time stopped?” belong to the same feature.

## Decide what the player can undo

An indiscriminate rewind would take back a rescue every time the player wanted another try at a shot. [History](src/history.ts) instead keeps positions, velocities, firing state and damage for selected objects, within 360 samples and 5.8 seconds of world time. Grip a loose panel and it stays in your hand. Reverse the action around it and you can carry it to a better place to throw. A completed objective remains complete.

I used the same principle in combat. You can [bank nine shots](src/gravity.ts) in stopped time. Each keeps its origin, age and intended point of contact. When the right age becomes active, the game tests the line again. If a plate has drifted into the way, it can catch the shot. The [Custodian](src/combat.ts) turns this idea back on you. Its last shell remembers up to six of your firing positions over 4.3 suit seconds. Reversing the scenery leaves that memory intact. The player has a reason to move after firing.

## Give each voyage its own problem

Fifteen chapters grew around nine home stages and six excursions. A [crossing](src/voyage/crossing.ts) saves the home frame and clock, clears transient shots and restores the approach when the trip is over. That made room for different scales and rules.

- **Pelagos** tests relative motion. A mirror has to match a moving socket in position and velocity. Pulling the rim spins the habitat. At the engineer's window, [a tap sequence](src/voyage/pelagos/signal.ts) goes out on the pilot's clock and an answering lamp runs on local time.
- **The Hollow Saint** turns an instrument into a corridor. A [pluck](src/voyage/pellicle/frame.ts) sends waves both ways along a fibre. They reflect off the ends. The player learns when to let go by seeing what even a weak release does.
- **The Exodus** asks the player to lead 2,048 families through ice and fire. Each [skiff](src/voyage/shoal/fleet.ts) has motion, heat and a path through the split. A spatial grid limits neighbour searches. Rendering can simplify distant hulls without changing who survives.
- **Ione** puts a planet on the end of a tether. A [planar velocity Verlet solver](src/voyage/vespers/kepler.ts) advances the orbit. Pull, release, then try a burn near the high point. The trajectory has to satisfy bounds on both apses and eccentricity.
- **The Palimpsest** records two flights, including a carried weight and hand gestures. Their [echoes](src/voyage/parallax/track.ts) align around a crossing. Take the long way around and the echo takes it too.
- **The Photon Sea** makes the delay between a skiff and its visible image part of the puzzle. Get the clocks 2.34 seconds apart, catch the light shift and [fire at the delayed image](src/voyage/umbra/sim.ts).

## Render a gravity well you can approach

The [opening sky](src/sky.ts) can treat the observer as far away. Up close, the size of the shadow and the path through the disk change with the observer's radius. I used a second [ray table](src/voyage/umbra/rays.ts) there. It samples 27 radii and 384 launch angles, with extra angular density near the photon orbit. A fourth-order Runge–Kutta step integrates each Schwarzschild light path. The shader looks for intersections along it.

A device can meet the WebGL 2 minimum for 3D textures and still fail to hold a 384-wide volume. The fallback stores layers in a 2D array. A [test](tests/umbra-paths.test.ts) compares both layouts and checks selected paths against a finer integration. Disk twist and the clock puzzle use separate approximations. The goal was to make the effect of moving toward the hole readable from the opening view through to the delayed shot.

[The rendering notes](AUDIT-RENDERING.md) give the exact table sizes, graphics budgets, shadow filters and sound cues. [The gameplay notes](AUDIT-GAMEPLAY.md) cover the complete route and its recovery rules.

## Bring the answer home

The radio says each light is a family. The number on the watch therefore changes during the rescue. At the far end of the game the [harbour](src/harbour.ts) passes that tally to the [refuge windows](src/shaders/refuge.frag). The extra flight to return a paper bird matters too. Look inside the launch for it.

There is one last timing test. Near the relic, the game lets you move, look and wait. Use your hands and the count starts over. It takes 6.6 uninterrupted seconds to give this universe a different ending.

## Check it with a pilot, then show it

I used [scripted controls](tools/director.ts) to run a complete campaign through the simulation, including the optional encounters. The [runner](tools/odyssey.ts) checks for stalls and invalid numbers, then asserts the outcome. In the release check the pilot entered the coda at 726.417 simulated seconds from the start of the test, including a 1.2-second lead-in. The rescued count was 2,048, the bird was back and there were zero deaths. A separate run of **261 tests** across 35 files passed. Browser tests cover actual graphics, audio startup and controls through the opening of Pelagos. The scripted time measures the route this pilot flew.

My [fourth creative instruction](PROMPTS.md) was to keep the finished game intact and redo the gameplay reveal. The capture harness advances the game by 1/60 second per frame and renders a clean view. That lets a long draw take as much time as it needs. A 14.25-second opening leads to short mechanical demonstrations, an eight-second fight and the horizon crossing. The edit reorders chapters and ends with a quiet close view of the launch. It runs 67.6 seconds. The final 1080p master contains 4,056 distinct picture fingerprints on a uniform 60 Hz timeline. The capture used in-engine builds with scripted piloting and a separate audio mix. Its cadence is independent of real-time browser performance.

## The original release

The original branch is a cleaned reconstruction of the released source. Later development had moved beyond the finalized files. I used the preserved snapshots and build records, then compared every emitted byte with the original web and portable versions. [Build provenance](BUILD-PROVENANCE.md) records the one renderer difference between those targets and the commands to verify them. The original plan records goals. The two audits describe the game you can play.

## The Second Hand

*29 December 2026*

At the end of the first game, the right answer was to leave the relic alone. The player had to do less. The next [brief](PROMPTS.md#05--the-second-hand) asked for five more chapters. The first problem was how to get through that window without taking the ending away.

Aster already had a route, a family and a piece of folded paper. I kept all three. The launch passes the clock as it always did. Only after the first pass can the player stop the harbour again. Look at the window. The rest of the harbour has gone quiet and the little hand is still moving. There is no instruction to wave back.

### Borrowing one second

I wanted that exception to be something a player could give away. The [new clock service](src/voyage/loan.ts) can keep one recipient moving in stopped time. The first recipient you operate is deliberately simple. A bronze wheel winds up. Catch the spring, let the world move and duck out of the way of the counterweight. The sudden motion on release is the result of an impulse calculated from the radius, inertia, load and speed of that wheel.

The next time the clock matters there is a family at the other end of it. Miss the rescue and you can wait at the wreck for longer than the game's ordinary history. The launch will still be reachable by reversing. The [recovery test](tools/aster-audit.ts) compares two pilots. One makes a clean save. The other pauses, thaws, waits twelve seconds at the wreck, reverses and presses Use twice. At 0.96 seconds of borrowed time their rescues are equally far along.

### Working at two scales

The sea is a planet from orbit and a street full of people by the time you reach it. That difference let us spend the live simulation budget on the flood that could drown the street. The [water grid](src/voyage/ocean/tide.ts) knows how much water passed between two neighbouring cells. Where the wave curls over itself, a second surface can put the lip above the water below. The droplets retain their paths when time runs backwards. The player can reach into the current and change its destination.

For the next passage the watch itself becomes architecture. Choose the blue gate and there is a route through all 7,429 addresses before any repeats. Choose gold and two particular failures from the original campaign become playable. The history of the earlier pilots is visible in their hands. They were all trying to hold the same thing shut.

The [Eater](docs/eater.md) gave us a chance to use everything the player had learned. A pilot can learn the throw by looking at the curve of the shard. The prediction and the flight read a single integrated trajectory. Once inside, the small creatures around a beating heart reveal what a shot would cost. The most important thing you can do in that room is to let something live.

### A watch that took a third of a second to appear

The first fast GPU test looked fine at the median. When the watch moved up to the camera the CPU took 308.4 milliseconds to submit one frame. The game built its geometry and linked a shader at exactly the moment the audience needed to see a smooth gesture. We moved the work earlier, into the render target the watch actually uses. The longest submission in the follow-up harbour window was 16.4 milliseconds. The [measurement record](docs/ENGINEERING.md#measurements) includes the cold samples, slower outlier and limits of that comparison.

The project used parallel Codex work on the original voyages, the new environments, controls, graphics, audio and tests. The original account records Astra 6.3. For the expansion, the explicit Astra 6.3 assignments included the interrupted-rescue audit and caption and chapter tracks for the film. Voyager supplied one L4 for the bakes, compact geometry, profiling and recording. The same local game runs after that machine has stopped.

### The wrong side of Aster

In the first uninterrupted trip from the harbour the pilot lifted a hand. The clock started running backwards. The automated test saw the correct response. In [frame 44,810](media/flight/berth-before.jpg) I saw a pilot waving at the closed back of a boat.

The preview began at a good berth. Coming in from Chapter 15, the same player could approach the far side of the hull from almost anywhere. I wanted to keep the player's gaze and the velocity they brought with them. I gave the launch a longer turn on its own steering jets. It now settles outboard of the relic. The Follow control slows the approach as the glass comes within arm's reach.

In [the same frame of the new flight](media/flight/16-second.jpg) you can see who waves back. The [arrival test](tools/rendezvous.ts) now tries 640 different approaches and rates. It measures which side of the window faces the pilot and where the child's head falls in the field of view.

### One frame too soon

A keyboard pilot watching the visor saw Chapter 4, then Chapter 6, then Chapter 5. The suit had not skipped a world. At the end of a simulation step, the local objective had advanced while the next voyage was still waiting for its entrance. A single picture could promise the player the wrong destination.

I made the watch, visor, controls and checkpoint writer wait for that same entrance. The next trip through the web build showed 4, 5 and 6 in order. It went on to carry a light to the pier. The earlier pilot had returned the bird in Chapter 7. This one never did. Both reached the same shore with something different in their hands.

### Keeping the last gesture honest

A test caught an unexpected shortcut at the harbour. Firing, gripping or pressing Use after the old ending reset the patience timer and moved the suit over 73 units on arrival in Chapter 16. The fix confines the test of restraint to the relic. Input during the coda now leaves the pilot where they were. The last choice has a similar guard. Placing the bird cannot also give away immortality. Both buttons must come up first.

The families light the new shore. Aster may arrive with the paper bird, or you may have only a last light to carry. The nursery, the reply and the creatures from the gill have consequences here. Put the object down and face east. Give up time and the sun keeps rising, even with a finger on the button that used to stop it.

I put two flights side by side at seventeen seconds into the morning. Same family, same flight path, same child raising a hand. In one I had answered her at the first window. In the other I had left her wave unanswered. When I switched back and forth the difference was on my side of the glass. My hand came up to meet hers only in the first flight.

The [Second Hand film](docs/REVEAL.md) begins close enough to see an eye move behind the glass and ends with more than seven uninterrupted seconds of dawn. The pilot flies with the visor hidden. Twenty-four selected takes use the game's own camera and control inputs. The five in-game recordings and 276 event entries supply the mix. The exact original trailer is archived separately.

## The child behind the glass

I kept coming back to one note about Aster. The people looked as if they came from another game. The answer was in the shapes of the ship itself. I gave the family pressure suits built from the same dark panels, bright seams and articulated joints. The smallest movement had to read through two panes of glass. A parent shifts an elbow under the child. When she reaches forward, five pads flatten on the window. You can answer with a single press.

[The window tests and the lighting changes](docs/PENUMBRA-STORY.md) explain why the reflection of your own hand is deliberately incomplete. A perfect mirror over a face would have hidden the most important part of the shot.

## Two arrivals

I wanted to give the pilot a reason to watch for a second light after the rescue was over. In Penumbra you can send three seconds of your own actions on two routes around a spinning black hole. One goes with the spin. One goes against it. A mirror shows each arrival. If you wave or turn the watch during those three seconds, you have to deal with that gesture again.

For this course the loop times differ by about 9.93 coordinate seconds. At the receiver the difference is about 9.03. I made the second number part of an interaction. Freeze the mirrors and give one back its clock. Hold the right era until the images agree. The [calculation](PHYSICS.md) and [projection code](src/voyage/penumbra/memory.ts) describe what gets carried around the loop.

## Deciding what to show first

The original campaign spends fifteen chapters teaching you why to spare one universe. Asking a returning player to fly all fifteen before reaching Aster would hide the reason to come back. In EXTENDED, Y starts a separate flight at her window. The harbour is full. A campaign, on the other hand, remembers how many ships actually arrived and whether you brought the folded paper bird back. The game never writes that generous preview history to the campaign log.

I kept the two clocks in the new [reveal](TRAILER.md) as well. A band of blue light circles the disk. A hand moves in a stopped harbour. Then the pilot lends time to a machine. By the time the watch comes back at sunrise, it has acquired a cost.
