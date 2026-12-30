# What changed, measured

[Play EXTENDED](https://null-divinity-extended.vercel.app/) · [Raw comparison, hashes and probes](docs/measurements/current.json) · [Timing](PERFORMANCE.md) · [Flight evidence](TESTING.md) · [Gameplay differences](WHATS-NEW.md)

The baseline is the [published original at 3368693](https://github.com/Drewpatel724/null-divinity/tree/3368693a49edcf8386f27e70ae2347b0f40f3f5b). The new column describes the release source here. Net changes are the difference between snapshots. They count neither intermediate drafts nor the total lines ever written.

| Measure | Original | EXTENDED | Change |
| --- | ---: | ---: | ---: |
| Numbered campaign chapters | 15 | 20 | +5 |
| Playable settings, including the independent rescue | 8 | 13 | +5 |
| Sky implementations including home | 7 | 12 | +5 |
| Registered voyage IDs with their own simulation | 6 | 12 | +6 |
| Direct expansion and bonus showcases | 0 | 6 | +6 |
| Game source files | 293 | 418 | +125 |
| Game source lines | 42,094 | **61,899** | **+19,805** |
| Nonblank game lines | 41,275 | 60,754 | +19,479 |
| GLSL source files | 105 | 152 | +47 |
| Distinct GLSL entry sources | 171 | 235 | +64 |
| WGSL compute entries | 0 | 1 | +1 |
| Independently steered skiffs in the evacuation | 2,048 | 2,048 | 0 |
| Files in the runtime asset directory | 18 | 36 | +18 |
| Asset bytes | 21,922,349 | 41,458,152 | +19,535,803 |
| Web build files | 25 | 39 | +14 |
| Web build bytes | 23,745,387 | 44,885,035 | +21,139,648 |
| Portable HTML bytes | 31,066,974 | 57,779,111 | +26,712,137 |
| Tests passed by `npm test` | 261 | 467 | +206 |

### Source boundaries

| Game group | Original files / physical lines | EXTENDED files / physical lines |
| --- | ---: | ---: |
| TypeScript and logic | 186 / 32,906 | 263 / 47,140 |
| Standalone GLSL files | 105 / 8,709 | 152 / 14,073 |
| CSS | 1 / 460 | 2 / 651 |
| Root game HTML | 1 / 19 | 1 / 35 |

The [file scanner](tools/measure-release-source.ts) counts authored files under `src`, including declarations, plus `index.html`. It normalises line endings and counts physical lines with comments and blanks. A final newline adds no extra line. It also reports nonblank lines. The portable copy of the Pelagos view is excluded as a near-duplicate. Its distinct culling helper stays. The scanner skips vendor, generated and dependency directories, minified files and hidden paths, then rejects duplicate normalised content by SHA-256. No additional exact duplicates remained.

A separate wider count includes the game and **tests, tools and hosting code**. Those totals are 346 files and 49,565 physical lines originally, 705 files and 104,805 lines here. The extra categories here are 74 test files with 12,242 lines, 210 tool files with 30,530 lines and three server or privacy files with 134 lines. They include integration harnesses, scientific tools, production scripts and archived edition tools. Neither count includes Markdown, lockfiles, configuration data, dependencies, media, compiled output, backup files or the generated measurement report. Use the smaller figure to describe the game.

## Shader inventory

The original has 98 distinct standalone main-bearing sources plus 73 additional inline bodies. EXTENDED has **44 vertex, 96 fragment and 12 shared GLSL files**. Shared code and a fragment include account for the difference between 152 source files and 139 main-bearing file bodies. The TypeScript syntax walker also finds 97 inline occurrences and retains 96 more distinct bodies, after stripping comments, normalising spaces and checking against standalone stages. This gives **235 GLSL entry sources** and one separate WGSL compute entry. Entries are source definitions. Device-dependent shader variants, program links, materials, draw calls and passes are different measures.

## Settings, agents and assets

- [The route](src/voyage/route.ts) maps to numbered [entrances](src/chapters.ts). Repeated visits to the home system count once. The Interval’s harbour counts separately. Chapter 16 continues at that harbour, so it adds mechanics without a new setting under this rule. The ocean, Archive, Eater and morning bring the campaign to 12 settings. The independent Penumbra flight makes 13. It never adds a twenty-first chapter. The three ages, inside and outside views and thousands of Archive addresses are not counted as extra environments.
- [The skiff solver](src/voyage/shoal/fleet.ts) and course match the baseline byte for byte. The probe settles the fleet for 60 ticks, records its state and advances 80 ticks at 60 Hz. All 2,048 moved and all had distinct position and velocity triples. Stopping the clock preserved the array. Reversing restored the earlier snapshot exactly. This is a measured independent crowd in one encounter, not a total of every object or a new increase. Instanced buildings, flecks, skin follicles, story addresses and precomputed rays are excluded.
- All 18 original game assets are byte-identical. The new total comprises **19 MP3s** (28,393,200 bytes), **11 WebPs** (11,557,032 bytes, 44,317,792 pixels by file headers) and **six packed payloads** (1,507,920 bytes). Only Nautilus is conventional triangle geometry. Three payloads carry occlusion and two hold numerical tables. New scores total 407.256 seconds by FFprobe stream duration, including codec padding. [Media notes](MEDIA.md) distinguish the loop intervals, models and rights.
- Web build size is the sum of file lengths under a clean `dist/`, including sharing assets and notices. The portable build is a separate file. The [original manifest](docs/original-release.sha256) and [current manifest](release.sha256) cover both. [Performance](PERFORMANCE.md) measures the smaller amount required to open the title. [Testing](TESTING.md) distinguishes the Node test totals above from longer simulations, browser flights and optional numerical checks.

## Constructed geometry

[The model probe](tools/measure-release.ts) visits a selection of actual Three.js buffer geometries before culling. Positions count one copy of each distinct buffer. The triangle count is the active index or position range divided by three and multiplied by instances. This includes alternatives and surfaces that may be hidden together. Do not sum the rows as a frame cost.

| Model or assembly | Position entries | Mesh copies or instances | Triangle capacity |
| --- | ---: | ---: | ---: |
| Vesper spires, shared with the original | 460 | 5,026 | 95,548 |
| Nautilus, near | 35,400 | 1 | 51,688 |
| Nautilus, far | 5,912 | 1 | 8,512 |
| Aster, panes, crew and visors | 70,621 | 4 | 84,498 |
| Ocean city | 3,318 | 8,935 | 273,584 |
| Archive nave | 218,034 | 957 | 315,904 |
| Archive movement | 78,144 | 17 | 30,824 |
| Eater body | 323,026 | 15 | 530,734 |
| Eater skin follicles | 40 | 12,032 | 288,768 |
| Young | 332 | 139 | 69,500 |
| Pier | 1,270 | 2,234 | 37,852 |
| Alcyone, close assembly | 64,269 | 19 | 75,044 |
| Alcyone, distant shells | 3,053 | 2 | 2,696 |

## Experiments you can repeat

1. **Stop the ocean.** In 120 steps every depth in a 65 × 37 grid changed. Relative mass drift was about 4.06 × 10⁻⁹. Reversing those steps restored the full array exactly. The controller restores stored state. It does not solve turbulent fluid mechanics backwards. [Flood notes](docs/ocean.md)
2. **Enumerate the Archive.** The stride returns to its starting point after visiting 7,429 addresses. Excluding the address itself, 7,429 distinct sets of generation parameters remain. Four are authored story stops. [Fold](src/voyage/archive/fold.ts)
3. **Miss the star.** At release speed 150 the test shard hits the star after 2.9444 simulation seconds. With lunar gravity zero the throw is lost. At 180 with gravity back on it hits the moon. The actual shot and preview share a 180 Hz integrator. [Gravity assist](src/voyage/eater/assist.ts)
4. **Extract energy.** A split 0.5 seconds after closest approach in the fixture produces a 6.6286% gain. A 0.25-second emitted interval reaches the receiver as 1.4964 seconds. This is an example, not a maximum. [Orbit](src/voyage/penumbra/orbit.ts)
5. **Wait for two images.** The prograde and retrograde signal paths take 32.64249 and 42.57596 coordinate seconds. A 9.93347-second difference on that clock becomes 9.02847 seconds for the receiver. [Circuit](src/voyage/penumbra/circuit.ts)

These are numerical results from the game’s models. The [physics guide](PHYSICS.md) describes approximations. [Historical GPU runs](docs/PENUMBRA-GPU.md) describe the cost of producing tables and earlier timing runs separately from the current measurements.

## Reproducing the comparison

With locked dependencies installed, clone the original **outside** this directory, then run from the EXTENDED root.

```sh
git clone https://github.com/Drewpatel724/null-divinity.git ../null-divinity
node --import tsx tools/measure-release.ts --original ../null-divinity --files --audio > comparison.json
```

The script reads the pinned original Git object regardless of the other checkout’s current branch. It never runs the other repository’s code. The original content counts come from Git blobs. The route comparison uses the preserved original itinerary in the current engine. Original release checks independently cover the earlier build, tests, crowd solver and playable route. Current geometry and experiments are generated with this checkout. Use a clean tree so extra test files are not counted. `--files` adds file hashes and inline locations. `--audio` adds stream metadata and needs FFprobe. Omit both for a shorter report, or omit `--original …` for this tree alone. Compare to [the included report](docs/measurements/current.json). Floating-point or codec metadata can vary slightly across tools.
