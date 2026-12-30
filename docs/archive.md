# Chapter 18 · The Archive of Dead Gods

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

The severed glove above the entrance once wore the player's watch. Look down at the instrument on your own wrist, then back at the bracelet hanging from the hand. The chapter ring has the same hour marks. The enamel numbers on the two cases belong to different worlds.

## Flying the chapter

Use `?chapter=18` on a local build of the expanded campaign for a standalone preview. This route has an example history and does not change campaign saves. Hold **G** to follow the current objective. **Grip** is right mouse or **X**, **Fire** is left mouse or **Z**. The visor translates these controls for other input devices.

| Address | Play | What changes |
| --- | --- | --- |
| 7429 | Fly through the gold watch. | The scene visible inside its case becomes the new environment. |
| 7428 | Follow the small resonator in front of the broken ship. Select the Past with **1**. Hold Grip on it for 1.87 seconds. | The two wards join, alarms vanish and the pulse trace crosses Aster's stern. |
| 7428, optional | Let go of **G** and stay near the resonator. Press **F** to stop time, then **E** to lend it time. Wait for 1.58 seconds. Press **F** to resume. | The lens turns inside a frozen fleet. The player carries an echo home. Taking or leaving the echo preserves the actual ship's fate, the family count and the paper bird. |
| 3751 | Cross gold again. Approach the broken movement, select the Present with **2** and hold **R**. | Five wheels come back onto their pivots over 3.2 seconds of reversed world time. If history runs out, release **R**, allow the watch to run and retry. |
| 3751 | Press **F** and **E** near the mechanism. Keep time stopped for 2.4 seconds. | The gear train turns independently of the white perimeter hand. Early release or a change of era lets the spring slip. Stop time and lend it another beat to recover. |
| 3751 | Press **F** to release. Aim at the glass and hold Fire for five strikes. Look up as the light travels. | Each register powers a shelter, opens its shutters and lights its part of the city. A pulse still travelling can be frozen or reversed to the last catch. |
| 0001 | Select the Future with **3** and cross gold. Approach the breach and hold Grip for 3.34 seconds. | Eight hands close around the same shadow. Thousands of distant copies repeat the gesture. |
| 0001 | Let 4.25 seconds of world time pass. Take the imprint with **E**. | The shadow opens an eye and the next chapter begins. |

## The side excursion

From the initial view, turn right approximately 42 degrees and look slightly up for the smaller **blue** watch marked 0987. Release **G** and fly manually with **W** through its open centre. The original bearing still points at gold. On arrival, face the new gold watch and fire into its glass from within 410 metres to sound the seal and uncover a message. Hold **G** to fly back to 7429. For more detours, keep entering blue instead. It is accessible until the final hands close.

The gold plate shows the current address and blue shows the next. Blue advances by 987 modulo 7,429. These integers share no factor, so the route visits every address once before repeating. Gold returns to the current story objective after any number of detours. Travelling outside the local 2.5 km volume also unfolds into a neighbouring world while conserving momentum. Completed story actions survive the excursion. Unfinished grips and clock transfers release when crossing.

## Simulation and rendering

- The fixed story path visits four addresses. Two contain playable failed outcomes from the original campaign. The other addresses are procedural ruins to explore. Each address determines planetary separation and geology, star direction, colour, stellar remnant size, city placement, orbit, building density and orientation of the dead suit. Only six address descriptions are cached.
- The archive reuses the authored Exodus hull sections, skiffs and Palimpsest suit. The 2,048 skiffs form an extinguished snapshot. These ships do not rerun the Exodus rescue simulation. The two hulls and their collision capsules share a pose function. The large movement uses the wrist's 32 and 16 tooth involute profiles, centre distances and angular offsets. The sweep obeys world time while the escapement reads its own loan clock.
- Each portal tests the swept suit path across its plane. The transition moves both ends of the substep and rotates velocity and heading together. Headset tracking uses translation only, with the destination clip plane aligned to the original opening. A closed membrane and its rim remain solid. Follow can route around the back of the case.
- The renderer draws one live destination per visible opening. A circumscribed polygon bounds the projected aperture. Cropping and scissoring the secondary frustum preserves the eye's principal point and spends its pixels on the opening. Oblique clipping excludes objects on the wrong side of the seam. Further nested apertures terminate in an analytic spiral. Destination views read simulation state without stepping it.
- Full detail uses 7,429 small hand silhouettes in one draw plus the foreground jointed hands. Coarse and distant views reduce background instances and trim filigree while retaining interactive silhouettes. Analytic intersections with two displaced planetary hemispheres expose caps of molten material. A procedural surface, star field and scattering shader provide parallax. Planets are distant scenery. Inner gates, wards, the receiver, clock, shelter banks and the central breach use simplified contact volumes.

## Reproduction

Run `node_modules/.bin/tsx --test tests/archive*.test.ts` for the chapter suite. The ordinary-input route in `tools/archive-pilot.ts` also accepts `{detour:true,miss:true}` to explore 0987 and lose the first wind, or `{echo:false}` to leave Aster's last signal behind.

At 60 simulation steps per second the default pilot takes 80.12 seconds. The route with a detour and recovery takes 99.87 seconds. Skipping the echo alone takes 76.78 seconds. Suggested shots are measured from chapter arrival.

| Seconds | Beat |
| --- | --- |
| 0–9.47 | The numerals and the watch within a watch |
| 14–23 | Repair and lone moving resonator |
| 29–32 | Transition to Vesper |
| 40–47 | Gear seating, stalled perimeter and independent winding |
| 49–55 | Illuminated registers and open shutters |
| 60–66 | Final crossing and eight hands over the breach |
| 68–77 | Closing hands and the eye opening |

The tests cover pilot runs at 12, 60 and 144 Hz, cancellation, depletion, wrong eras, pause, signed time, actual glass hits and misses, recovery from behind the case, the outer fold, all address seeds, gear pose, hull poses, quality tiers and asymmetric stereo projection. Software Chromium checks covered cinematic and portrait views plus the 8-bit path with floating-point render targets disabled. The stereo checks are mathematical. They do not establish measured performance on a headset.
