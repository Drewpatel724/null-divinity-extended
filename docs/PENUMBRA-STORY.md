# A wave that comes back

> **Production archive · Penumbra · 2.1 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

In Chapter 16, the player stops the harbour and a child aboard Aster raises a hand. In [Penumbra](PENUMBRA.md), the player can send a gesture of their own around a black hole. It comes back twice.

## Through Aster’s window

The [art feedback](../PROMPTS.md#06--aster-and-penumbra) singled out a mismatch between the people and their ship. The new [pressure suits](../src/aster-crew.ts) carry the shapes of Aster’s nose into the helmets, right down to the flattened crown and temples. Brass rings and rubber seals frame dark glass.

That left a problem. How do you read a child’s expression through a closed visor? The [lights inside the glass](../src/shaders/crew.glsl) track the pilot, blink and lift into arcs when the child recognises the reply. Try freezing the harbour and moving sideways before you wave back. Watch where the child looks.

## A hand on each side

I used [an Apollo visor](https://images-assets.nasa.gov/image/as11-40-5903/as11-40-5903~orig.jpg) to judge the scale and curvature of a reflection. In [NASA’s spacewalk footage](https://images-assets.nasa.gov/video/NHQ_2019_1018_all%20woman%20spacewalk/collection.json), the illuminated hardware can disappear against Earth or go dark in a fraction of a turn. Here it matters which hand is catching the light. The dome projects the sky and a simplified image of your actual articulated glove. The palm uses two points, the five fingers a base and a tip each. The thinner reflection on the outer window moves with it. The back of the laminate separates slightly as you look across it.

One trial left a nearly complete oval across the passengers’ faces. It looked like a mouth. Masking the reflection below the sill let the expression come through. The parent's supporting elbow turns against the child's lean, and five yielding pads compress as she touches the window. The amber print is an authored response on the glass, keyed to a successful reply. The two crew meshes still share their existing draw batches and baked shadow data.

The same test caught a different mistake when the seed split. Both hands flashed almost white. The empty hand lost its joints in the glare. The revised light follows the seed, while [a damped winch](../src/voyage/penumbra/cuff.ts) takes up tension at the left wrist. Force, finger closure and the [sound of the spool](../src/voyage/penumbra/winch.ts) follow the same load. When time stops the rotating mechanism falls quiet. Rewinding the split removes its kick.

On the ocean rooftops the lamps seemed to float. Each now has a shoe, brass band, gasket and cap. Its colour responds to the flood and the nearest sluice. Switching the small fittings to simpler sections removed 41,040 triangles from the first detailed version in all three comparison shots. The final deck costs 23,376 more triangles than the plain roof where visible. The near detail uses existing draw calls and stays off on the coarse tier.

## A race against light

The campaign ends with a choice about time. To keep that choice intact, [Penumbra starts in a separate flight](../src/chapters.ts). The pilot needs to power Alcyone’s sail. A mass driver launches a seed towards a spinning black hole, and the pilot decides when to split it.

The [orbital solver](KERR.md#motion-and-the-split) steers the escaping fragment towards the receiver. At the right instant the other fragment falls in carrying negative energy as measured from infinity. The outgoing fragment delivers more energy than the seed brought in. Fire too early and you can rewind to make a better attempt.

The unexpected part is what reaches Alcyone first. The fragment takes the short route. Its light travels two extra turns around the hole. The sail can fill while the call is still on its way. The [receiver](../src/voyage/penumbra/sim.ts) remembers the arrival times even if the pilot misses the event.

The [sextant](../tools/eclipse/escape-cone.md) grew out of the same question about light paths. Aim at the broken circle and fire. The two beams leave the same place at almost the same angle. One falls in. The other can wind around the hole and get away. Look down at the watch to count its turns.

## An image with more than one age

[Cassini’s view of Saturn backlit by the Sun](https://images-assets.nasa.gov/image/PIA17172/PIA17172~medium.jpg) shows how little fill a dark body needs when its edges tell the story. [NASA’s disk visualization](https://svs.gsfc.nasa.gov/13326/) gives a useful comparison for the shape of lensed images. One is a photograph and one is a simulation. Neither appears in this game.

The new experiment began with a question. If a single image contains light of different ages, could you wind the picture through those ages? Press **U** and tap **E**. The bright edge comes up from below you. By the time it crosses the top of the hole, look underneath. A second arc is arriving by a different path. Stop the universe with **F** and fly between the two ages.

The first scan stopped at 43 seconds. One reviewer found a ray with a 95.45-second trip. The watch would promise a sound you could never hear. The [scan window](../src/voyage/penumbra/sounding.ts) now follows the actual path. The reviewer confirmed the fix at five input rates, including a rewind across the chime. The helmet keeps the original sample while the wrist measures the sweep.

## Three seconds worth keeping

For The Last Orbit, the [recorder](../src/voyage/penumbra/memory.ts) takes pictures after the hands have drawn and before the visor goes on. It stores small frames on the graphics card with the suit time of each exposure. If the browser misses a frame, the mirrors interpolate between the pictures they have.

Two [light paths](../tools/eclipse/circuit.md) start together and circle in opposite directions. The first image reaches the receiver about nine seconds before the other by the receiver’s clock. Each mirror plays the recording on a loop, so one can show a raised wrist while the other shows a shot. The pilot can lend time to a single mirror using the same gesture that opened Alcyone’s iris.

The [flight test](../tests/mirrors-pilot.test.ts) makes those two gestures, waits for them to return, stops both pictures, rewinds and lends time to the blue mirror. It checks that both pictures agree when they lock.

## Filming the return

The [trailer edit](../tools/eclipse/reveal.json) opens at Aster’s window and ends with the pilot lowering the watch at sunrise. Between them is a shot that needs footage from outside the cut. Even when [the recorder](../tools/eclipse/record.ts) skips ahead to the mirrors, it must draw those three earlier seconds in full. Otherwise the mirrors have nothing to show.

For smoother turns, the [shutter](../tools/eclipse/shutter.ts) divides each mouse movement across two simulation steps. With double exposure enabled, the [compositor](../tools/eclipse/exposure.ts) averages the two views in linear light. Each view comes from the game at a distinct instant.

[Fly Penumbra](PENUMBRA.md) · [Physics and rendering](KERR.md) · [Earlier development story](../HOW_IT_WAS_BUILT.md)
