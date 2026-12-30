# When clocks disagree

[NULL//DIVINITY — EXTENDED](README.md) · [Flight manual](GAMEPLAY.md) · [Architecture](ARCHITECTURE.md) · [Rendering](RENDERING.md)

Freeze the harbour in Chapter 16. A girl keeps moving behind a launch window. The hand on your watch is moving too. You can give that privilege to a wheel, a pump or a hatchling. The interesting part comes when the clocks meet again. A wheel can give its angular momentum to a weight. Two beams carrying images of your own flight can arrive nine seconds apart.

This guide follows those interactions down to the equations and their limits. It contains puzzle solutions. For the numerical examples, install the locked dependencies and run the following from the repository root.

```sh
node --import tsx tools/measure-release.ts
```

The `probes` section of the [report generator](tools/measure-release.ts) runs the shipped solvers on the CPU. All values below use game distances and playback seconds unless explicitly scaled. Each world has its own scale.

## The time step

[Flight.advance](src/flight.ts) subdivides a positive frame interval into `ceil(100 × seconds)` equal steps. At 60 frames per second, that means **two** suit steps of 1/120 s. A slow frame takes more steps. The 10 ms bound applies to the suit. Accelerating the world can make its increment larger.

| Quantity | How it advances during flight | Examples |
| --- | --- | --- |
| Suit step `dt` | Always positive while playing | Pilot movement, looking, charge, input, hand motion |
| World step `w` | `dt`, zero, `−1.6 dt` or `2.75 dt` | Falling water, hostile bolts, turning decks |
| Registered local clock | Usually `w`. A loan recipient or an autonomous subject gets `dt`. | Aster, the escapement, one projector |
| Proper time | Integrated along a trajectory, or calculated for a particular observer | The outgoing fragment and the receiving clock in Penumbra |

Pause returns before any of these steps. At the title the background has a separate idle update at 0.36×. Choosing Past, Present or Future changes the material world in which you act. It does not set the sign of time. You can run the Future backwards.

**Stasis.** The opening stop is scripted. Manual stops require at least 30% charge. The timer starts at the lesser of the capacity and `charge × (capacity + 0.1)`. Reversing or accelerating cancels it. The first part of the game allows up to four seconds, using 0.246 of a full charge per suit second and restoring 0.103 outside stasis. From The Second Hand, including Penumbra, the corresponding numbers are ten seconds, 0.099 and 0.24. The Interval and the mortal sunrise run at normal speed.

**Lending.** Each [dial](src/voyage/loan.ts) stores an accumulated time and its latest increment. A valid loan needs a registered target, active flight and stasis. Transferring the loan changes the recipient, leaving both accumulated times intact. Resuming clears the loan. The first anomaly on Aster has an autonomous flag, so you can discover the exception before you learn to make one. [Handoff tests](tests/second.test.ts)

**Reversal.** There are several ways to go back. The choice depends on what would be lost by stepping the equations backwards.

| System | How it recovers a past state |
| --- | --- |
| Wreckage, enemies, shots | [Home history](src/history.ts) holds up to 360 rows spanning at most 5.8 world seconds. Rows are at least 1/60 s apart. The arrays store 13 floats per body or actor and 11 per round. Interpolation stops across changes of existence or allegiance. The held object stays with the pilot. |
| Skiffs and water | Separate 30 Hz rings, each 180 states deep. Reversing restores discrete samples. New evolution writes over the abandoned branch. |
| Mirror in The Tidal Refuge | An analytic free trajectory starts on each release. The tether drives a damped approach to a moving socket. |
| Eater throw and Penumbra orbits | Sample one retained trajectory by signed time. Prediction and replay can refer to the same solution. |
| Campaign | Rescues, damage to enemies, committed puzzle steps, spent one-time rewards and the pilot’s position can survive a rewind. A chapter restart restores a separate entrance record. |

In particular, reversing friction or damage would add energy or resurrect a defeated enemy. A bounded motion history lets a pilot try a different intercept without replaying a whole campaign.

## Flying, catching and striking

### Powered flight and free coast

The [drive](src/attitude.ts) takes a velocity request. Cruise starts at 34 map metres per second and full boost requests 113. With a nonzero manual command, split current velocity into a scalar along the request and a vector across it. Over one suit step the two evolve as

```text
along′  = requested + (along − requested) exp(−drive × dt)
across′ = across × exp(−jets × dt)
```

The transverse rate is at least the longitudinal rate. Turning redirects thrust immediately while preserving some slip. With the stick centred, the brake rate is `7.8 + 5.8 × reserve`. The extra reserve decays with rate 5.4 after boost. Follow has its own radial driver and [obstacle steering](src/navigator.ts). The pilot can still strafe around the target.

Coast adds a local impulse along the rolled right, up and forward axes. The speed limit on the result is the greater of 114 and the incoming speed, so an inherited slingshot can be braked. Local quaternion rotations cross either pole. Release uses critically damped roll recovery with a rate cap of 2.73 radians per second. A live lance kicks a coasting pilot opposite the actual muzzle ray by 0.84 or 1.176 speed units. Detached banked shots and headset flight skip this recoil. [Attitude tests](tests/attitude.test.ts) · [Response tests](tests/response.test.ts)

### Contact and cover

- The home [structure field](src/contact.ts) indexes geometry by cell and era. The [sweep](src/swept.ts) checks face interiors, edges and rounded endpoints. A moving throw can hit a thin face between samples. A grazing path needs the first time of contact, including the case where the discriminant is almost zero.
- [Relative motion](src/trajectory.ts) matters. A small target moving sideways can cross a path and leave it again within one step. The throw tests include array-order checks and compare 8,000 oblique sweeps to a separate closest-distance search. [Throw tests](tests/throws.test.ts)
- Nearby [salvage](src/kinetics.ts) uses a spatial hash and 27 neighbouring cells. For a fragment’s raw size parameter `s`, the effective mass is `0.18 + 0.4 s²` and the scalar moment of inertia is `0.59 m r²`. A friction impulse transfers spin about the fragment’s one free axis. This is a simplified shell model. [Collision tests](tests/kinetics.test.ts)
- A [surface mark](src/flight.ts) can retain the impact in the struck part’s local coordinates. The moving part supplies the transform on subsequent steps. This keeps the bright spot on a rotating blade while the pilot moves away.

### Combat decisions

[Grip](src/gravity.ts) can intercept an incoming round within 39 metres and return it at 213 metres per second with a lead estimate. It can also select visible, aligned salvage out to 97 metres. A throw inherits 22% of pilot velocity on top of a mass-dependent launch. During stasis up to nine lance packets can retain their separate origins, directions, ages, contacts and strengths. Release spaces discharges by at least 46 ms of suit time. A new obstruction can change what gets hit.

The [Wardens and Custodian](src/combat.ts) use explicit targeting rules. They commit aim 0.36 and 0.46 seconds before release respectively. Strafing after that commitment works even if the player had to stop time to move. A hit on one palm can cancel that side of an attack. The Custodian’s 462, 484 and 660 health shells require Past, Future and Present in order. The Future mirror rejects a direct instantaneous shot. The last shell can answer up to six recent firing positions from the preceding 4.3 suit seconds in reverse order, staggered by 86 ms. [Duel tests](tests/duel.test.ts)

### How many independent ships?

**2,048 skiffs** in The Exodus, in both editions. Every [fleet](src/voyage/shoal/fleet.ts) seat owns three position values, three velocity values, hull condition and route flags. Each also gets a formation offset and response factor. Groups of eight share 256 guidance centres. The skiffs steer, separate and heat individually. The player leaves up to 192 wake points spaced six metres apart, including movements made while the fleet is frozen.

The probe enters the mission, steps 60 frames at 60 Hz, saves the array, advances another 80 frames and checks every live record. All 2,048 positions changed. All 2,048 position triples and all 2,048 velocity triples were distinct. It then freezes for 30 frames and reverses for 50 frames at 1.6×. The frozen array matches the final snapshot and the restored array matches the first snapshot exactly. The [campaign gate](src/voyage/shoal/sim.ts) requires at least 70%, or 1,434 surviving skiffs.

This is a count of individually updated craft in one encounter. The guidance centres, static city instances, decorative traffic, particles and water cells are separate classes of objects. Adding their counts would say little about the simulation.

### Other experiments on the original route

| Visit | What to vary |
| --- | --- |
| [The Tidal Refuge](src/voyage/pelagos/sim.ts) | Drag tangentially along the induction rail, then backwards. Actual tangential displacement drives the wheel. Holding still supplies no torque. |
| [The Hollow Saint](src/voyage/pellicle/sim.ts) | Move into a returning pulse. The crossing uses the receiver’s current position. A weak transverse pluck launches a small wave but may leave the ends dark. |
| [A World in a Drop](src/voyage/vespers/kepler.ts) | At the high point, fire with the orbital motion to raise the opposite end. The correction has a finite impulse budget. Reversing recovers a Cartesian state. |
| [The Palimpsest](src/voyage/parallax/track.ts) | Compare the motion of the two recorded paths at the lens. The replay retains a pose history for each pass. |
| [The Photon Sea](src/voyage/umbra/sim.ts) | Compare co-rotating, radial and counter-rotating flight. The blue interval accumulates along the stream. This encounter has its own clock and delayed-image model. Penumbra adds separate trajectory solvers. |

## The five new chapters

### 16 · Meeting two clocks at a fork

The [Winder](src/voyage/second/sim.ts) accumulates up to 1.78 seconds while its own clock advances inside stasis. Catch the wound spring and let go. The mission requires a positive world step before the weight can leave. At contact the fork tip has speed `rω`. The release uses a single tangential impulse with axle inertia `I`, weight mass `m` and restitution `e`.

```text
J  = (1 + e) r ω / (1/m + r²/I)
ω′ = ω − J r / I
v  = J / m
```

With `r = 4.2`, `I = 1225`, `m = 14.4`, `e = 0.82` and `ω = 1.74`, the probe gets **1.19611 rad/s** remaining on the wheel and **11.01623 m/s** on the weight. The total angular momentum about the axle is preserved. Some mechanical energy is lost. The subsequent rail displacement is bounded by the rail length and follows `t (v − 0.052 t)`. The arriving shock uses world time, while Aster’s escape advances by 0.74 of the required distance per lent second. [Impulse and rescue tests](tests/second.test.ts)

### 17 · Turning a hanging sea

The [Tide](src/voyage/ocean/tide.ts) calculation covers a local, inverted free surface. Each of **65 × 37** cells spans 23 metres and stores depth `h` increasing downwards and two discharges `hu`, `hv`. The rest depth is 83 and the gravity coefficient is 8.24. At each shared face, rotate into the normal direction and calculate a Rusanov flux. For a face normal to x,

```text
q    = (h, hu, hv)
F(q) = (hu, hu² + g h²/2, huv)
s    = max over both sides of |u| + √(g h)
F*   = ½ [ F(left) + F(right) − s (q_right − q_left) ]
```

The code subtracts a face transfer from one cell and adds it to the other. Outer faces supply pressure and damp normal momentum. Steering and the two sluices act on momentum. A small positive depth floor, 0.998 velocity damping and component limits of ±72 bound the update. The visible drains redirect flow within a closed water budget.

The surface probe runs 120 steps at 30 Hz. **All 2,405 depths changed.** The relative drift of `23² × sum(h)` was **4.06 × 10⁻⁹**. Reversing those four seconds restored all three Float32 components in every cell exactly from the history. This figure measures one unforced run. [Additional tests](tests/ocean.test.ts) apply the gravity hand and sluices and cross the history boundary.

A single height per cell cannot represent an overturning wave. The [breaking sheet](src/voyage/ocean/sim.ts) follows a separate fall. Each steerable jet has its own spring, current advection, damping and launch velocity. Release adds downward acceleration of 86 game units per second squared. A 1,024-entry timestamped history retains the jet’s position and velocity. The [fine surface detail](RENDERING.md) is another layer, independent of mass conservation.

### 18 · Carrying momentum through a gate

The [Archive](src/voyage/archive/fold.ts) transforms both ends of the suit’s last segment into the gate frame. If their signed distances to the plane straddle zero, solve `t = z₀ / (z₀ − z₁)`. The intersection must fit inside the aperture with 0.86 metres of clearance. This permits a fast traversal even when neither endpoint lies in the tunnel.

The world on the other side receives the rotated residual displacement, velocity and heading. In tracked flight the transform is translation only, preserving the headset frame. The [portal view](src/voyage/archive/projection.ts) uses the same spatial relationship.

Blue advances by `1 + ((address − 1 + 987) mod 7429)`. Since 987 and 7,429 are coprime, a full circuit visits every address. The measurement traverses it and also compares all generated parameter objects **after dropping the address**. It finds 7,429 distinct sets and four story addresses, 7,429, 7,428, 3,751 and 1. These are variations of a shared procedural chamber. [Geometry tests](tests/archive-geometry.test.ts) · [Progression tests](tests/archive.test.ts)

### 19 · Borrowing energy from a moon

The [Assist](src/voyage/eater/assist.ts) calculation is planar. A test shard moves under a fixed star and a moon prescribed to follow a circular orbit. Their gravitational parameters are 310,000 and 245,000 in local units. The moon’s squared distance has a softening term of 25. Only the shard responds to these forces. Its initial velocity is `(speed, 0.07 × speed)`.

A velocity Verlet step takes half a velocity kick, drifts the position, recomputes gravity and finishes the kick. A five-second window at 180 Hz holds up to 901 samples including launch. The solver also integrates the explicit time derivative of the moving potential by the trapezoid rule. An impact needs both entry into the star’s 99-unit radius and more than 600 units of specific work.

| Horizontal speed | Moon strength | Result | Simulated time | Work |
| ---: | ---: | --- | ---: | ---: |
| 150 | 1 | Star | 2.9444 s | 2,143.22 |
| 150 | 0 | Lost | 5.0000 s | 0 |
| 180 | 1 | Moon | 1.2222 s | 446.27 |

The middle row is a control experiment in the probe. The player sees the predicted arc, can freeze the released shard, then reverse it after a miss. Inside the animal, the wells act on the moving suit even while the surrounding tissue is stopped. Shooting a well suppresses it for seven world seconds. The Past heart and Future valve respond to different phases of the feeding cycle. [Encounter tests](tests/eater.test.ts)

### 20 · Giving up the controls

The [morning](src/voyage/morning/sim.ts) uses a final boundary between clock domains. After placing the gift, release the two choice controls. Facing the horizon in normal time, hold exactly one for 2.24 seconds. Keeping the power leaves the ascent reversible. Surrendering it forces the clock to continue forwards. Completion occurs later, after 26.36 world seconds of sunrise. [Ending tests](tests/morning.test.ts)

## Penumbra · Four uses of the Kerr geometry

The rescue, free flight, aimed light and two mirrors use related equations with different numerical budgets. The [sky](RENDERING.md) has a separate bounded per-pixel calculation. A ray used for scoring or clock readings needs a more precise endpoint than a distant patch of glowing gas.

### 1 · A split in the ergosphere

The [equatorial solver](src/voyage/penumbra/orbit.ts) takes `GM/c²` as the unit of distance and `GM/c³` as the unit of time. One length unit maps to 300 game metres and light speed to 395 game metres per second. One time unit therefore plays in 300/395 seconds. Dimensionless spin `a = 0.998`. Energy `E`, axial angular momentum `L` and mass `m` are scaled to the incident seed.

```text
Δ = r² − 2r + a²
R = [E (r² + a²) − a L]² − Δ [m² r² + (L − a E)²]
dr/dλ = u
du/dλ = ½ dR/dr
```

For Mino parameter `λ`, the radial constraint is `u² = R`. Evolving the derivative through zero avoids choosing a square-root sign at every turn. Dividing the rates by `dt/dλ` puts all paths on Boyer–Lindquist coordinate time. A fourth-order Runge–Kutta integrator records the main rescue paths at a nominal step of 0.025 geometric time units. The final step to a radius is refined using the local radial derivative.

A seed with `E = m = 1` starts at radius 6 and turns at 1.54. At the chosen event it decays into a carrier of mass 0.22 and a lightlike exhaust. The exhaust can have negative **energy at infinity** in the ergosphere. Its energy for a local observer remains positive. The carrier gains that difference. The solver steers the decay angle to aim the carrier at longitude −0.36 after two windings, at radius 11.5. A coarse bracketed search is refined at the flight cadence when firing. The captured track terminates 0.001 outside the horizon.

At 1.2% gain a timing beacon can be sent on a path with two extra windings. At 6% a second channel opens. The code bisects the outbound orbit 36 times to find the event **0.25 proper seconds later on the carrier**, then solves a fresh photon path from that event.

| Example with the split 0.5 playback seconds after closest approach | Result |
| --- | ---: |
| Energy gain relative to incident rest energy | 6.6286% |
| Carrier flight after the cut | 20.08853 s |
| First beacon flight | 42.38822 s |
| Pulse separation on the carrier clock | 0.25000 s |
| Pulse separation on the receiver clock | 1.49640 s |

The received gap includes the coordinate-time delay between emissions and the difference in photon travel times. Multiply their sum by `√(1 − 2/11.5)` for the stationary receiver. The yield depends on when you fire. [Rescue tests](tests/penumbra.test.ts) · [Recovery tests](tests/orbit-recovery.test.ts)

### 2 · Taking the pilot off the rail

[Coast](src/voyage/penumbra/coast.ts) interprets the pilot’s velocity in the orthonormal frame of a local zero-angular-momentum observer. It recovers `E`, `L` and the Carter constant `Q`, then advances radial and polar motion with one signed Runge–Kutta step per game substep. The independent pilot can thrust, so the local state is evaluated anew. During stasis, gravity and the proper clock pause while steering can still carry that local velocity through space. Releasing Coast passes the map tangent back to powered flight. The playable volume and speed are bounded. [Independent trajectory checks](tests/coast-audit.test.ts)

### 3 · Asking where light went

The [sextant](src/voyage/penumbra/sextant.ts) builds an escape boundary from the spherical photon-orbit conditions `R = 0` and `dR/dr = 0`. The 96 divisions describe directions in the future light cone. The incoming sky and outgoing beam have opposite azimuth conventions.

An aimed [photon](src/voyage/penumbra/photon.ts) uses a tenth-order Taylor expansion over a fractional Mino step, keeping up to 2,048 knots. The series lets the solver locate turns and endpoints inside a step. The inner cutoff is the outer horizon plus 0.001 and the outer cutoff is radius 25.6. A time or storage limit is its own outcome. The [sounding](src/voyage/penumbra/sounding.ts) instead measures a past-directed bearing. On a fresh preview the opening probe finds a lookback of **13.47393 seconds** and a match after **3.38333 suit seconds** of 60 Hz input. [Photon tests](tests/photon.test.ts) · [Escape boundary checks](tests/escape-cone.test.ts)

### 4 · The Last Orbit

The [two optical paths](src/voyage/penumbra/circuit.ts) leave and return to the same stationary receiver. The solver searches for turning radii giving one full winding in each direction. The final integration step here is 0.0125 geometric time units.

| One winding | Coordinate duration |
| --- | ---: |
| Prograde | 32.642486895 s |
| Retrograde | 42.575958112 s |
| Difference | 9.933471217 s |

The receiver measures a gap of **9.028465029 seconds** on its own clock. That difference drives the two projectors. Each plays a three-second exposure followed by a 0.6-second return stroke. Lending time shifts one projector until the phases meet. The [recording](src/voyage/penumbra/memory.ts) is an in-game image sequence stored in graphics memory.

An independent [quadrature test](tests/orbit-numerics.test.ts) integrates over radius through each turning point and checks both landing and flight time. It also samples the displayed tangent against the metric. The extra digits above make numerical regressions easier to spot. They say nothing about real telescope measurements, frame timing or the precision of every pixel.

[Back to the route](GAMEPLAY.md) · [How a frame is drawn](RENDERING.md) · [Verification and limits](TESTING.md)
