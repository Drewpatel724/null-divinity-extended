# Penumbra • Flight and light around a Kerr black hole

> **Production archive · Penumbra · 2.1 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

Alcyone receives a massive payload before it receives the light sent with it.
The payload takes the more direct route. The light starts inward, turns close
to the hole and makes two extra turns around the spin axis. You choose the
instant that sets both paths. A precise split also starts a second beacon
on the escaping payload's clock.

See the [pilot's guide](PENUMBRA.md) for hints without the full
solution. The [worked example](#one-split-on-three-clocks)
gives a reproducible encounter. The [checks](#checks-and-limits) distinguish
test tolerances, measured errors and visual approximations.

## Flying Penumbra

Press **U** on the title screen or select **Penumbra · Special flight** in
the preview list. The [preview](../src/chapters.ts) uses its own game state
and leaves campaign progress intact. After launch you can stay and explore.

| Action | Keyboard and mouse | Standard controller |
| --- | --- | --- |
| Fly and look | WASD and mouse or arrows | Left and right sticks |
| Rise and descend | Space and C | A and B |
| Follow the current objective | Hold G or middle mouse | Hold LB or click left stick |
| Boost with thrust or Follow | Shift | RB |
| Grip and fire | Right and left mouse, or X and Z | LT and RT |
| Lend time or answer | E | X |
| Past, Present, Future | 1, 2, 3 or cycle with Q | View + X, A, B respectively, or cycle with Y |
| Toggle stasis | F | D-pad up or click right stick |
| Hold rewind or accelerate | R or T | D-pad left or right |
| Inspect the watch | Hold I | View + D-pad down |
| Coast and roll | Hold B, roll with J or N | Hold View + LB, roll with D-pad left or right |

On touchscreens, steer on the stick and drag in the view to look. The age
button cycles through the three eras. Hold the dial to inspect it. A second
finger on the stick engages coast. Slide that finger sideways to roll and
lift it to brake. Follow takes priority over coast. Headset controls keep
assisted flight and suppress free roll and coast. See the [input bindings](../src/input.ts)
and [controller chords](../src/gamepad.ts).

| Flight event | What the simulation requires |
| --- | --- |
| Wake Alcyone | Face the front of the iris in the Past. Freeze, then lend 2.12 s to the iris. [Loan](../src/voyage/loan.ts) progress survives a cancelled freeze. |
| Inject the seed | Resume, pass the driver markers and grip in the Present. You can release Grip once latched. |
| Split the seed | Face the seed and fire after the gold flash. Stasis lets you aim. The gain thresholds are 1.2% for a rescue and 6% for two beacons. |
| Catch the carrier | Shift to the Future. The sail needs 1.95 advancing world seconds before delivery. The tether releases at radius 4.42. Rewind to retry a missed catch. |
| Answer | Follow the markers home. Let the signal arrive or wait for the recording. Face the glass and press E on the keyboard or X on the controller to wave back. |

The [mission](../src/voyage/penumbra/sim.ts) holds a failed event near its
retry point. Rewind can recover it even after a long wait. Reversing through
a successful split while still tethered also lets you fire again. The
[sails, rails and flight boundaries](../src/voyage/penumbra/course.ts)
use local collision shapes. The spring tether carries the suit with the
seed while leaving the view under player control.

## Scale, coordinates and clocks

One unit of length is the gravitational radius $GM_\bullet/c^2$ and
one unit of time is $GM_\bullet/c^3$. We write $M$ for either unit
when the dimension is clear. The [orbital model](../src/voyage/penumbra/orbit.ts)
sets $G=c=M_\bullet=1$. One length unit occupies 300 map metres. One
time unit takes $300/395 \simeq 0.759494$ seconds of world playback.
These scales make flight readable. Inferring an SI black hole mass from
one scale would give a different answer from the other.

The hole spins about +Y with dimensionless spin $a=0.998$. Boyer–Lindquist
longitude $\phi$ increases from +Z toward +X. Write $y=\cos\theta$ and
$s=\sqrt{1-y^2}$. The map position is $300r(s\sin\phi,y,s\cos\phi)$.
This spherical drawing of the coordinates gives convenient bearings.
Physical distances require the Kerr metric, even along a radial line.

| Landmark | Radius in gravitational units |
| --- | --- |
| Outer event horizon | $r_+=1+\sqrt{1-a^2}\simeq1.063214$ |
| Prograde innermost stable circular orbit (ISCO) | 1.236971 |
| Seed periapsis | 1.54 |
| Static limit | $1+\sqrt{1-a^2y^2}$, equal to 2 at the equator |
| Driver and stationary receiver | 6 and 11.5 |
| Suit flight region | 1.15 to 21, with $\lvert y\rvert\leq0.68$ |
| Far Shore | 25.6 |

Each hand of the [watch](../src/dial.ts) makes one turn per twelve seconds
of its own clock. **Cyan** counts active suit time. **Gold** follows
signed world time. Its normal,
stopped, accelerated and reverse speeds are 1, 0, 2.75 and −1.6. The
[regional clock](../src/voyage/crossing.ts) allows up to 5.8 world seconds
of reversal and recovers as the world advances. The suit can steer while
the world is frozen or running backward.

**Green** follows the active loan, the seed from latch, the
escaping carrier from the split and the stationary receiver after
delivery. During untethered coast it instead integrates the pilot's proper
time from the clock reading at engagement. Releasing coast restores the
mission clock. Compare rates while following one body. A change of clock
owner can change the reading or its slope. When shown, the
[decimal readout](../src/shaders/gauge.frag) gives the proper rate
$d\tau/dt$ to three decimal places. Each gold rim division marks one
percentage point of gain. Release Boost, Grip, Use and Fire to inspect
the watch. In stasis the decimal can still show the rate the clock
would have if the world advanced.

## Measuring incoming light

**The experiment.** A tap of **E** on the open approach samples the first disk surface seen along the current sightline. The sample is a coordinate-time delay in the map's seconds, not a distance or the pilot's proper time. Aim is taken at the tap. The highlighted contour is recomputed from the current eye on each draw. Flying away can separate the stored sample from the reticle. The readout explicitly says *Sampled light*.

**One ray on the CPU.** The [receiver](../src/voyage/penumbra/sounding.ts) reuses the existing future-directed [photon solver](../src/voyage/penumbra/photon.ts). In the stationary, axisymmetric Kerr metric the simultaneous change of sign of time and azimuth leaves the metric invariant, including its mixed term. Reflect the bearing's east component about the observer's local meridian. At the axis use the unchanged meridian. The [surface finder](../src/voyage/penumbra/tracers.ts) brackets the first photosphere and refines the crossing. The probe is private to the instrument. It does not fire or heat the gas.

**Many rays in the shader.** Each visible disk intersection in [kerr.frag](../src/voyage/penumbra/kerr.frag) carries its own integrated lookback. It is compared to four times the elapsed world time since sampling, converted to geometric units. Different images of the same source can therefore illuminate at different times. The cyan band, wake and chime are instrument conventions. Neither the gas nor the speed of light changes. Finite step counts and lower sampling tiers make the image a visual estimate. The CPU bearing and an individual rendered pixel need not coincide, especially near the critical curve.

**Holding and returning.** The [wrist](../src/dial.ts) keeps a moving elapsed value and an arrival rim. Coasting, an outstanding loan or an active probe own their usual instruments. The gate fades after at least 43 s of lookback, or 2.2 s beyond a longer measured target. It remains reversible for another 5.8 world seconds. [Regression cases](../tests/penumbra-sounding.test.ts) include a 95.4471 s grazing return, reversal through the crossing, input priority, the azimuth reflection and a 480 ms display gap. An unresolved trace is labelled separately from an ordinary miss.

## Motion and the split

The same metric sets the clocks, the free-flight trajectory and the
directions from which light arrives. Useful quantities are

```math
\begin{aligned}
\Delta &=r^2-2r+a^2 & \Sigma &=r^2+a^2 y^2 \\
H &=(r^2+a^2)^2-a^2\Delta s^2 & \rho &=s\sqrt{H/\Sigma} \\
\alpha &=\sqrt{\Sigma\Delta/H} & \omega &=2ar/H .
\end{aligned}
```

A locally nonrotating observer has zero axial angular momentum, angular
speed $\omega$ and clock rate $\alpha$ relative to coordinate time.
Inside the ergosphere even a locally stationary pilot moves prograde on
the map.

For a future-directed particle, $E=-p_t$ is Killing energy and
$L=p_\phi$ is axial angular momentum. Write $Q$ for Carter's constant,
$m$ for rest mass and $P=E(r^2+a^2)-aL$. Primes denote derivatives with
respect to the Mino parameter scaled to the particle's momentum.

```math
\begin{aligned}
(r')^2 &=P^2-\Delta\big[m^2r^2+(L-aE)^2+Q\big]=R(r) \\
(y')^2 &=Q+[a^2(E^2-m^2)-L^2-Q]y^2-a^2(E^2-m^2)y^4=Y(y) \\
t' &=(r^2+a^2)P/\Delta+a(L-aEs^2) \\
\phi' &=L/s^2-aE+aP/\Delta \\
\tau' &=m\Sigma .
\end{aligned}
```

The solvers evolve $r''=(dR/dr)/2$ and $y''=(dY/dy)/2$. This lets a
velocity pass smoothly through zero at a turn. Dividing the derivatives
by $t'$ puts every path on the world clock. The massive clock rate is
$m\Sigma/t'$. Light has $m=0$ and carries no proper clock.

### Coasting

[Free flight](../src/voyage/penumbra/coast.ts) interprets velocity as
local components in the radial, north and east directions. For a unit
mass with local speed vector $\boldsymbol\beta$ in fractions of light
speed and Lorentz factor $\gamma$,

```math
L=\rho\gamma\beta_{\rm east},\qquad
E=\alpha\gamma+\omega L,\qquad
Q=\Sigma\gamma^2\beta_{\rm north}^2+
 y^2\left[a^2(1-E^2)+L^2/s^2\right].
```

Local thrust changes the launch velocity. With thrust released, a fourth-order
Runge–Kutta step follows the timelike geodesic each game substep, then
reconstructs the new local velocity. Speed is limited to 0.9998 of the
local speed of light. The [flight loop](../src/flight.ts) caps each suit
substep at 0.01 s before applying the world rate.

In stasis the free pilot keeps moving in suit time. A midpoint step carries
the local velocity components with the moving frame while gravity and
proper time pause. On release the dampers inherit the analytical map
tangent at normal playback speed. Assisted flight cancels most frame
dragging, and the handoff accounts for the remaining rotation once.
Entering free flight can reveal a strong prograde drift near the hole.
Assistance, stasis, tether forces, impacts, the flight limits and the
capsule's powered departure are gameplay rules. A clean geodesic test
requires free coast away from contacts, without thrust.

### Extraction

The equatorial seed starts at $\phi=0$ with $m=E=1$, $Q=0$ and
$L\simeq2.29308635$. Integrating backward from periapsis gives the
inward launch state. At the split a photon exhaust and a carrier of mass
0.22 recoil with equal and opposite momenta in the parent rest frame.
The momentum magnitude is $q=(1-0.22^2)/2=0.4758$. For steering angle
$\psi$ from the minimum-energy exhaust direction,

```math
E_{\rm exhaust}=q\left(1-\sqrt{2/r}\cos\psi\right),\qquad
E_{\rm carrier}=1-E_{\rm exhaust}.
```

The displayed gain is $-E_{\rm exhaust}$ as a fraction of the
incoming energy. Inside the ergosphere the exhaust can have negative
Killing energy and angular momentum while every local observer measures
positive photon energy. Capturing it would reduce the hole's mass and
spin. The game uses a fixed background and test particles. It conserves
four-momentum at the decay and neglects the energy of the timing beacons.

The pilot chooses when to fire. The targeting system varies $\psi$
to intercept Alcyone at unwrapped longitude $4\pi-0.36$. The best
aimed yield occurs slightly after periapsis because steering toward
the receiver costs energy. A bracketed search previews the shot at a
coordinate step of 0.16, then refines it at 0.025 for the stored paths.
The red exhaust stops visually at $r_{+}+0.001$. Reaching the horizon
in these coordinates would take infinite time.

## One split on three clocks

Take the continuous solver at `flight.closest + 0.5` seconds. This choice
avoids rounding to an input frame. A normal-speed pilot reaches periapsis
24.36027 world seconds after latch, with 8.85781 seconds elapsed on the
seed. Half a world second later the split occurs at $r=1.540776$ and
returns **6.6286%**. The third hand reads 8.94297 seconds. Its rate
changes from 0.17045 to 0.04307 seconds per world second as the much
lighter carrier recoils.

| Event | World seconds since split | Local measurement |
| --- | --- | --- |
| Split and first beacon emission | 0 | Carrier starts with the seed's clock reading |
| Second emission | 5.40185 | Carrier has advanced 0.25000 s |
| Carrier reaches Alcyone | 20.08853 | Carrier clock reads 10.95502 s |
| First beacon reaches Alcyone | 42.38822 | Receiver starts measuring the gap |
| Second beacon reaches Alcyone | 44.03462 | Receiver measures 1.49640 s |

The beacon has $E=1$ as a normalization. Its inward launch uses a
turning radius $r_b$ outside the prograde photon orbit, with
$L/E=a+r_b^2/(a+\sqrt{\Delta(r_b)})$. The solver varies $r_b$ until
the outgoing ray reaches longitude $8\pi-0.36$ at the receiver's
radius. For the second beacon, bisection finds the event a quarter
proper second along the carrier. A fresh ray then leaves that new
position. The two paths have different flight times.

The **world gap** is 1.64640 s. Multiply by the rate of a stationary
equatorial receiver, $\sqrt{1-2/11.5}=0.908893$, to obtain the shorter
proper gap in the table. A late replay preserves the world gap. Fast
forward and rewind act on these timestamps. The game presents Aster's
call at Alcyone without solving another radio path to the helmet.

The [helmet transducer](../src/voyage/penumbra/acoustic.ts) compares
the frequency measured at both ends of a wavefront using
$\nu=-k\cdot u$, with future photon momentum $k$ and observer
four-velocity $u$. The two beacon tones use their actual inward
launch directions. Continuous tracking uses an outward $L=0$
wavefront at the receiver ring. These shifts include relative motion
as well as gravity. The pitch, filter and stereo cues sonify telemetry
inside the helmet. The disk echo uses the suit's projected radius and
split age directly, separate from the timed pair.

Reproduce the example from the repository root with dependencies installed.

```sh
node_modules/.bin/tsx -e '
  import { Penrose } from "./src/voyage/penumbra/orbit"
  const flight = new Penrose()
  flight.predict(flight.closest + 0.5, true)
  console.log(flight.closest, flight.gain, flight.beat,
    flight.escape.duration, flight.signal.duration,
    flight.beat + flight.replyRay.duration)
'
```

## What reaches the eye

The [Kerr shader](../src/voyage/penumbra/kerr.frag) starts at the current
eye. A pixel's perspective ray includes the camera rotation, focal scales
and projection offset. The ray points into the past and has unit energy
in the locally nonrotating frame. Consequently the code uses $E=p_t$
and $j=p_\phi$. The physical incoming photon has angular momentum
$-j$. For unit sightline components $v$,

```math
j=\rho v_{\rm east},\qquad
E=\alpha-\omega j,\qquad
Q=\Sigma v_{\rm north}^2+y^2\left(j^2/s^2-a^2E^2\right).
```

Keeping $E$ explicit allows rays with zero or negative Killing energy.
The integrator advances $x=1/r$ and a direction $\mathbf n$ on
the sphere. It separates frame dragging from the angular motion so a
ray crossing the spin axis can continue without dividing by the local
sine of the polar angle. With $K=Q+j^2$,

```math
\begin{aligned}
x'' &=x\big[a^2E^2-K+3x((aE+j)^2+Q)-2a^2 Qx^2\big] \\
\mathbf n'' &=a^2E^2 n_y\hat{\mathbf y}
 -(K+2a^2E^2 n_y^2)\mathbf n .
\end{aligned}
```

A three-stage fourth-order Nyström step advances both accelerations.
Simpson quadrature accumulates the rotation about +Y and coordinate
lookback. Cubic Hermite interpolation locates a crossing within a step.
A photon reaching $x=0$ samples the distant sky. A captured ray keeps
the light it gathered on the way.

### Emission and visibility

Two flared photosphere surfaces enclose a clear equatorial corridor for
the launch apparatus. Their half-opening in $y$ ranges from 0.032
to 0.047. The luminous band fades in from the ISCO and out between
radii 10 and 22. Each hit samples gas at the world's coordinate time
minus the ray's travel time, capped at $240M$ of lookback. Multiple
images can therefore show different instants of the same event.

For prograde circular gas the shader uses the equatorial orbit values

```math
\Omega=\frac{1}{r^{3/2}+a},\qquad
g=\frac{\nu_{\rm eye}}{\nu_{\rm gas}}
=\frac{\sqrt{1-3/r+2a/r^{3/2}}}
{(1+a/r^{3/2})(E+\Omega j)} .
```

The plus sign in the denominator follows from tracing backward. The
display bounds $g$ to 0.16–3.16 and remaps it into a warm-to-blue
palette. Brightness, opacity, limb variation, age tint, hot wind and
the boost in the direction of motion are art directed. The eye uses
a locally nonrotating sky with a bounded velocity-dependent intensity
change. Full velocity aberration of the pilot's view is omitted.

The [plasma solver](../tools/eclipse/plasma.md) supplies one periodic
snapshot of two-dimensional incompressible magnetohydrodynamics.
Loading, heating and magnetic strength give three correlated signals.
The renderer shears them at the local orbital rate and crossfades two
overlapping phases to keep filaments resolved. It also adds finer
texture. There is no evolving three-dimensional relativistic fluid or
radiation feedback.

The shader normally shades the first face of a passage. A ray starting
inside can see a weighted exit. A nearby or nearly invisible entry can
also leave some exit contribution. The shader counts up to three
encounters with opacity above 0.03, multiplies the remaining transmission
after each sample and stops below 0.01 transmission.

### Returning radiation in the throat

There are two distinct ways to see a delayed disk feature. A ray from
the eye may wind around the hole before reaching the gas. Also, light
emitted by the disk can bend back to the disk, scatter there, then
travel to the eye. The second effect needs a separate transfer calculation.

The [return solver](../tools/eclipse/returning.cpp) works backward from
each circular, comoving receiving ring. It samples one hemisphere
uniformly in azimuth and squared normal cosine, giving a cosine-weighted
irradiance integral. The other face follows by symmetry. It records
the first equatorial crossing within the disk, over
$0\leq\log(r/r_{\rm ISCO})\leq2.96$. Escaping and captured rays add
no returning light. This model uses a thin equator, while the viewing
shader uses a flared band.

Normalize the photon to unit frequency at the receiving ring. A source
ring contributes with bolometric weight $g^4$, where $g$ is now
the receiver-to-source frequency ratio. Rows of the operator index
receivers and columns index emitters. Besides the main operator $T$,
two more accumulate the same weights times the squared incidence cosine
and one extra frequency ratio respectively.

The [reduction](../tools/eclipse/returning.py) starts from a unit-peak
profile $S_0\propto (1-\sqrt{r_{\rm ISCO}/r})/r^3$. It sums the direct
source and six successive diffuse returns with albedo 0.28. Write
$S=\sum_{k=0}^6(0.28T)^k S_0$, $I=TS$ and $K_2$ for the
corresponding incidence moment. The final scatter uses the azimuthally
averaged Thomson angular factor. For outgoing normal cosine $\mu$
the two terms are

```math
F+\mu^2 G=\tfrac34\big[(1.5I-0.5K_2)+\mu^2(1.5K_2-0.5I)\big].
```

The [half-float table](../assets/returning.mesh) stores 512 log-radius
samples. Rows 0–3 hold $F$ and $G$ relative to $S+0.008$, a
temperature proxy from the extra frequency moment, and the ratio of
total to direct source with a floor on the denominator. The renderer
uses $\mu\simeq g\sqrt{Q}/r$ bounded to the physical interval. Its
scaling and colour mapping are visual approximations.

The remaining 256 rows cover $96M$ of coordinate delay after an
impulsive annular flash centred at $r=1.55$ with radial standard
deviation 0.19. Each returning ray deposits its shifted weight at its
own flight time. Time smoothing has width $0.55M$ and stored bins
span $0.375M$. The eye samples this response at the split age **minus**
the lookback to the scattering surface. The direct flash has its own
decay. This transient models one return from a fixed ring for every
successful cut. It omits higher transient bounces and the azimuth of
the actual split. The steady multiple-return series and this transient
are independent of the two beacon paths.

### The Far Shore and nearby objects

For an escaping sightline the shader interpolates the first outward
crossing of the sphere at $r=25.6$. It saves both the direction there
and the elapsed coordinate time. This places the city in front of the
stellar background. Two lensed views of the same foundry can sample
different stages of its illumination. The [GPU light transport](PENUMBRA-GPU.md)
notes cover how the city lights are triggered. The viewing delay here
describes the leg from the city to the eye.

The [Far Shore baker](../tools/eclipse/shore.md) traces solid hulls,
ribs, shields and service craft from one central perspective. A quarter
turn repeats four times on an inclined band. The runtime rotates the
atlas at 0.001218 turns per unit of coordinate time, close to the circular
Kepler rate at that radius. This is a phase convention for a city with
station keeping. A coverage channel and separate warm, cool and flare
channels allow the windows to change independently of the hulls.
Internal parallax, occlusion and ship poses are fixed in the atlas.

The receiver, driver, crew capsule, suit and visible trajectory markers
use ordinary perspective and depth in map space. Their light paths to the
eye are straight. For reflections, the [sky probe](../src/voyage/penumbra/irradiance.ts)
traces a low-resolution octahedral map of the entire Kerr sky at the
observer. [Material sampling](../src/shaders/orbital-light.glsl) blends
its filtered radiance with local lighting according to roughness.
Every object shares the observer's map. Coarse quality, immersive
presentation and devices without floating-point render targets use
local lighting alone for this effect.

## Checks and limits

Run the deterministic flight and reference tests from the repository root.

```sh
node_modules/.bin/tsx --test --test-concurrency=1 \
  tests/flight-preview.test.ts tests/penumbra-flight.test.ts \
  tests/penumbra-coast.test.ts tests/coast-audit.test.ts \
  tests/penumbra-acoustic.test.ts tests/kerr-reference.test.ts
```

- [Preview isolation](../tests/flight-preview.test.ts) and
  [flight tests](../tests/penumbra-flight.test.ts) exercise ordinary
  controls, failed cuts, rewind, recording and launch. They also check
  conservation, the horizon energy inequality and the radial first
  integral. Across the sampled successful cuts the carrier and first
  beacon each miss the receiver centre by less than $10^{-5}$ map
  metres in the shooting solver's own coordinates.
- [Clock tests](../tests/penumbra-coast.test.ts) compare the analytical
  clock rates to finite differences within $2\times10^{-7}$.
  The [independent coast audit](../tests/coast-audit.test.ts) uses
  Hamilton's equations with numerical metric derivatives. Four free
  trajectories cross both radial and polar turns, including a negative
  energy pass. At 120 steps per second they agree within $2\times10^{-6}$
  map metres in position, $2\times10^{-6}$ map metres per second in
  tangent and $2\times10^{-9}$ seconds in elapsed proper time.
- [Signal tests](../tests/penumbra-acoustic.test.ts) compare frequency
  ratios to neighbouring wavefront intervals within $10^{-4}$ in the
  selected cases. They check the stored response at sample centres and
  the behaviour of both arrivals under time controls.
- [Ray tests](../tests/kerr-reference.test.ts) check the analytic
  photon-orbit edges, reflected paths, sign conventions and off-axis
  camera projection. The [validation report](../tools/eclipse/ray-validation.md)
  explains how to run both offline WebGL comparisons against the
  [adaptive double-precision reference](../tools/eclipse/ray-test.ts).

### Measured ray errors

These are 95th percentiles in the standard field of 1,251 rays and
a second field of 1,390 high-latitude rays. Direction errors use
matched escapes. Delay errors use matched first disk contacts in the
standard field. The comparisons disable optical absorption to follow
the geometry all the way out or in.

| Quality | Step limit | Standard direction (mrad) | High-latitude direction (mrad) | First-contact delay (M) |
| --- | --- | --- | --- | --- |
| Coarse | 52 | 0.2923 | 0.2204 | 0.006813 |
| Regular | 91 | 0.1107 | 0.08999 | 0.004424 |
| Deep | 132 | 0.05462 | 0.04815 | 0.002621 |

All three settings agreed with the reference on field escape versus
capture. Coarse and regular each missed one grazing first contact.
Even in deep quality the largest standard-field direction error was
2.723 mrad and the largest first-contact delay error was $0.1401M$.
Halving the reference step on the convergence subsets changed escape
directions by less than $1.6\times10^{-9}$ rad.

**Near the critical curve**, tiny changes of impact parameter can
produce another turn around the hole. In a separate set of 16
equatorial stress rays, the step limit stopped four coarse rays, one
regular ray and one deep ray. The largest matched deep escape error
there was 0.932 rad. An unresolved ray keeps accumulated emission
over a dark background. Very high winding orders can disappear or
move visibly with precision and sampling.

These measurements describe the sampled geometries. They give no
uniform bound near the critical curve or on a full rendered frame.
The plasma, returning-light table, exposures, filtering, sound design
and the approximation of nearby objects each have separate limits.
