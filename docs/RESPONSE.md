# Manual thrusters and lance response

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

Manual flight now separates the component of velocity along the requested course from transverse slip. A soft stick input reaches fine positioning speed sooner. A hard change of course damps the old direction while the main jets build speed along the new one. Both responses use exponential steps. Transverse motion always receives at least the damping applied along the course, preventing acceleration above the greater of the existing and commanded speeds.

Releasing a boosted thrust vents the remaining pressure through the brakes. The extra pressure decays in the suit clock. Ordinary cruise retains the same stopping distance. Holding Coast preserves momentum and releases the stabilizers. In Coast a live lance pushes the suit back 0.84 local units per second along its actual muzzle ray, or 1.176 for a charged lance. Released stasis packets carry no second recoil. Mouse aim, Focus, XR steering, chapter-specific vehicle behavior and input mappings are unchanged.

## Measured response

A local flight probe started at rest, away from gravity. It advanced at 600 Hz for a close numerical comparison. The automated tests also cover 12–144 Hz rendering cadences.

| Probe | Before | After |
| --- | ---: | ---: |
| Speed after 100 ms at 10% thrust | 1.55 | 2.03 |
| Distance in one second at full cruise | 28.47 | 28.47 |
| Coast-down after one second of cruise | 4.32 | 4.32 |
| Coast-down after one second of boost | 14.21 | 9.51 |
| Previous-axis speed 160 ms into a 90° turn | 12.78 | 9.17 |
| New-axis speed at the same instant | 21.19 | 24.12 |

## Contact

The beam sheath expands behind a moving pressure peak. At close range the visible aperture feeds the contact without projecting a full-width ribbon through the eye. The collision ray and the original hit time determine damage. Nearby flashes retain the plate texture around the impact. The force on the gloves follows acceleration, recoil and viewing direction. The motion setting still controls this feedback.

The clipped scar opens outward. Metal retains heat in its torn lip, porcelain and basalt form radial fractures, and glass, mirrors, windows and ice cool blue. Moving assemblies carry the burn, its center glow and the reflected pulse. Detached sparks inherit the velocity of the struck point, sampled over the preceding 1/120 of a local second and bounded to 114 units per second. The scar and spray are functions of signed world time. The mark pool still holds 42 contacts with 12,288 visible vertices. The fracture is a surface effect. It leaves solid hull collision intact.

## Verification

Run `node --import tsx --test tests/response.test.ts` for the focused checks and `OUT=/tmp/flight.json node --import tsx tools/expedition.ts 60` for the full route. At the response tuning stage, the ordinary-input flight matched all 126 segment start frames and all 20 checkpoint times. The later harbour rendezvous changed the approach and added 0.20 seconds to the 60 Hz route. The final flight finished in 1,115.2167 seconds with 2,048 rescues, all optional discoveries, zero deaths and a minimum health of 52. The manual paths changed slightly, including three additional pressure cues. Separate cinematic Chromium captures checked close hits on real metal and glass surfaces at distances from 1.15 to 15.2 local units.
