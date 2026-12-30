# Penumbra

> **Production archive · Penumbra · 2.1 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

Stop the sky over Alcyone and look down at your wrist. The cyan hand keeps moving. You still have time to fly.

Press **U** at the title. You can also choose **Fly Penumbra** on the title screen. The [public Penumbra link](https://null-divinity-extended.vercel.app/?preview=penumbra) preselects this flight for Enter. The [local preview](http://127.0.0.1:3000/?preview=penumbra) works the same way after you [start the server](../README.md#build-and-run).

Midflight, press **P**, select **Penumbra · Special flight** under **Preview** and choose **Play preview**. Your campaign save stays untouched.

## Take the controls

Hold **G** to follow the next bearing. Add **Shift** for long stretches. Release **G** to look around with the mouse, thrust with **WASD**, rise with **Space** or dive with **C**.

To coast, release **G** and hold **B**. Ease off the thrusters and let the black hole bend your path. Roll with **J** or **N**. Release **B** to restore the stabilizers.

Tap **F** for stasis and again to resume. Hold **R** to reverse nearby events or **T** to hurry them along.

## Read the light

A short experiment starts immediately in **U**. Release guidance and tap **E** once before approaching the receiver. At the default heading the sight samples about 13.46 seconds of travel time. Aim elsewhere and repeat to take a new sample. The value stays pinned to the bearing you measured.

A blue band traces all the disk light with one travel time. The band advances by four light seconds per second of world time. After roughly six seconds, look below the black hole. Light from the far side returns in a second, inverted image. Stop the wave with **F**, move around it, then resume. **R** and **T** work here too.

Hold **I** after releasing **E**. The green hand and hundredths display follow the band. The rim fills toward the sample and turns amber when the watch clicks. A short flash at the sight marks the same event with sound off. If you miss the gas or hit the trace limit, there is no predicted arrival. The normal watch returns when the scan fades. The receiver keeps priority inside 378 metres. Hold **G** to continue the rescue whenever you like.

## Try the sextant

Before flying to the receiver, try sending two beams past the black hole. You can skip this experiment and hold **G** to begin the rescue.

1. Release **G** and **E**. Hold **Grip** with **X** or the right mouse button. Look a little below your starting aim for a broken circle of blue and gold marks.
2. Aim at the marks until the sight turns green and **Send twin pulses** appears. Keep holding Grip and tap **Z** or left-click. If you fired in stasis, tap **F** to let the beams move.
3. Keep Grip held to see their separation. Blue heads for the Far Shore. Amber falls towards the hole. Hold **T** to speed up the trip, or **R** to watch the paths converge again.
4. Release Grip and hold **I** while the beams are in flight. The blue digits show the blue beam’s radius in gravitational units. One unit equals 300 metres on the map. The green hand follows the beam around the hole. A blue light on the rim marks each full turn.

The broken circle marks the [boundary between escape and capture](../tools/eclipse/escape-cone.md) for light you send. The dark patch in the sky shows where incoming light is missing. The spin of the hole shifts those edges apart.

The sextant closes within 378 metres of Alcyone during the approach. You can use it again once the boat is clear or after the mirrors go quiet. If the wrist shows a clock instead of the beam’s radius, release **B**. Free fall, time loans and the mirror recording take priority on the dial.

## Read your wrist

Release Boost, Grip, Use and Fire, then hold **I**. Cyan follows your suit, gold the outside world. Each turn takes twelve seconds.

Green follows the seed during the dive and you in free fall. The decimal shows its clock rate $d\tau/dt$. At **0.250**, four outside seconds pass for every second on that clock.

During the dive, each gold mark on the rim measures one percentage point of energy gain. The suit turns the seed’s signal into sound. Redshift lowers the pitch. Blueshift raises it.

## Flight hints

<details>
<summary>Wake the receiver and catch the seed</summary>

Approach Alcyone’s glass from the front. Choose **1** for the Past. Tap **F**, then **E** to lend time to the iris. When it opens, tap **F** again to resume.

Follow the rail through the broken arches. Between the three prongs, choose **2** for the Present. Tap **X** or right-click. The tether holds when you let go.

</details>

<details>
<summary>Split the seed and escape</summary>

Track the seed with **G**. When it flashes gold and **Split the seed** appears, tap **Z** or left-click. You can stop time with **F** to aim. The shot works immediately in stasis.

Choose **3** for the Future to open Alcyone’s sail. Resume if frozen. Ride the escaping fragment until the tether releases, then hold **G** to sweep over the sail.

Missed the shot or the sail? Hold **R** to rewind past the mistake. Release and try again. Let reverse recharge if prompted.

</details>

<details>
<summary>Answer the call</summary>

Aster’s signal makes two extra turns around the hole. Hold **T** to shorten the wait. Release it at the glass and watch the curved strip below Alcyone’s window. If you arrive late, the receiver can replay the call.

Face the glass and tap **E** at **Wave back**. Let time run until Alcyone is clear.

</details>

<details>
<summary>How much energy can the seed gain?</summary>

One pulse is enough. It takes a **1.2%** gain. For **6%** or more, wait for **Split · Two pulses** before firing. A well-timed split can reach **6.63%**.

The [Penrose yield](../src/voyage/penumbra/orbit.ts) is $\eta = E_{\mathrm{out}}/E_{\mathrm{seed}} - 1$. Inside the ergosphere the falling fragment can carry negative energy relative to infinity. The escaping fragment takes the difference from the black hole’s spin.

The escaping fragment sends the pulses a quarter second apart by its clock. In [one worked example](KERR.md#one-split-on-three-clocks), the gap grows to **1.50 seconds** on Alcyone’s clock. Your shot changes the gap.

</details>

## The Last Orbit

After **Alcyone is clear**, release **E**, then tap it again at **Send a memory**. This still works after the prompt fades. The mirrors record the next three seconds of your view, including your hands. Try raising your wrist, then firing once. You’ll know which moment you’re looking at when the images come back.

<details>
<summary>Catch and join the two images</summary>

1. Hold **G** to face the twin mirrors. Let time run, or hold **T** until **Match the two recordings** appears. Release **T**. Blue returns first. Each mirror replays the same three seconds with a short gap between loops.
2. Choose **1** for blue or **3** for gold. Tap **F** to stop both images, then **E** to lend time to the selected mirror. Stay in that age and let its pointer move. The green hand on your wrist follows that mirror’s clock.
3. Wait for **One moment on two clocks**. The mirrors lock together automatically. Choose **2** for the Present, face the centre and tap **E** to join the images. Tap **F** if time is still stopped.
4. Watch the light fold. To try another gesture, wait for **Send another moment** and tap **E**.

If you resume too soon, freeze again and lend time to the same side. The [two light paths](../tools/eclipse/circuit.md) carry a single recording around the hole in opposite directions.

</details>

## Stay or leave

Tap **V** to hide or restore the on-screen controls. Flight stays live. **M** toggles sound. See [gamepad and touch controls](KERR.md#flying-penumbra).

Press **P** and choose **End preview**, or **Return to flight** if you paused your campaign in this tab.
