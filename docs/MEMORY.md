# Chapter resource lifetime

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

The check keeps one Chromium page, one WebGL 2 context and one renderer for the full trip. It opens the guide with **P**, selects a chapter in the menu and clicks the launch button. It verifies the active chapter and preview flag, renders two steps at 60 Hz and waits for the GPU queue before asking Chromium to collect garbage. Only the test page receives the instrumentation.

## Reproduce

Run these separately from the project root while the development test build is already served on port 4173. The script defaults to one Mesa worker and a 320 × 180 viewport.

```sh
LP_NUM_THREADS=1 OUT=/tmp/nd-memory-main.json node tools/memory-check.mjs
MODE=cinematic PILOT=1 OUT=/tmp/nd-memory-deep.json node tools/memory-check.mjs
SWAP=1 OUT=/tmp/nd-memory-quality.json node tools/memory-check.mjs
BOOKMARKS=1 ROUNDS=3 OUT=/tmp/nd-memory-route.json node tools/memory-check.mjs
```

- The default pass visits chapters 16–20 in order, five times. Each return to chapter 16 replaces the prior chapter 20.
- `PILOT=1` uses the existing campaign pilot's normal controls. The simulation advances in 1/60 s steps with cue dispatch, drawing at entry and at one later point in each away chapter. This exercises resources hidden at entry. The sampled moments in the five new chapters are 22, 55, 41, 72 and 22 seconds respectively.
- `SWAP=1` first draws two frames in the other quality setting, then two in the selected one. This repeatedly allocates and releases depth, multisample and temporal history targets.
- `BOOKMARKS=1` seeds a valid 20-entry save in a new temporary Playwright profile using the local route. It uses **Begin chapter** from the guide. No existing player profile is opened.
- `CHAPTERS=archive,eater` narrows the route. Set `TEST_URL` to redirect the check to another test build with `?fixed`. Use at least three rounds for a comparison.

The first lap allows shared assets to load. Each later lap compares the same chapter to lap two. The script fails for a WebGL error, lost context, empty frame, page error, wrong chapter, changed resource counts or additional surviving retired objects. The JSON includes the device, raw samples and comparison summary. Inspect any differences before diagnosing a leak, since a changed route or newly visible asset can also change counts.

## Observations

These samples came from Chromium on ANGLE and Mesa llvmpipe at 320 × 180. They measure resource ownership at chapter boundaries. They do not estimate physical GPU memory, hardware frame rates or the peak working set of an entire playthrough.

| Test | Chapter loads | Comparisons | GPU count changes | Largest heap growth MiB | Largest backing growth MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Performance, chapter entrances | 25 | 15 | 0 | 0.88 | 0.00 |
| Cinematic, pilot samples | 25 | 15 | 0 | 0.84 | 0.00 |
| Cinematic to Performance | 25 | 15 | 0 | 0.76 | 0.00 |
| Performance, full campaign | 60 | 20 | 0 | 0.83 | 0.00 |

All four runs completed without GL errors or context loss. At each matching sample after warm-up, the GPU object counters and shader use counts equaled the second lap.

### Performance, fifth visit at entry

| Chapter | Geometries | Textures | Programs | Draws | Triangles | JS heap MiB | Backing stores MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| The Second Hand | 41 | 13 | 25 | 78 | 304,310 | 35.45 | 57.13 |
| The Ocean Above | 40 | 13 | 22 | 9 | 10,202 | 35.62 | 64.56 |
| The Archive of Dead Gods | 59 | 15 | 29 | 52 | 304,392 | 35.87 | 76.28 |
| The Eater of Light | 48 | 13 | 35 | 17 | 174,860 | 35.59 | 74.94 |
| The First Morning | 49 | 14 | 27 | 82 | 376,778 | 39.22 | 63.86 |

### Cinematic, fifth visit with pilot

| Chapter | Geometries | Textures | Programs | Draws | Triangles | JS heap MiB | Backing stores MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 16 · Carry Aster through the shock | 46 | 23 | 30 | 59 | 320,060 | 36.54 | 59.36 |
| 17 · Turn the western tide | 50 | 24 | 33 | 51 | 407,704 | 36.77 | 66.80 |
| 18 · Rewind the broken movement | 76 | 25 | 34 | 53 | 516,720 | 36.95 | 78.52 |
| 19 · Wake the bypass heart | 62 | 23 | 40 | 25 | 494,344 | 36.68 | 77.18 |
| 20 · Visit Aster | 54 | 24 | 32 | 43 | 638,944 | 40.29 | 66.10 |

## Interpreting the counters

Three.js reports geometries, textures, programs, program use counts, draws and triangles. The browser hook also counts WebGL creates minus explicit deletes for buffers, vertex arrays, programs, textures, framebuffers and renderbuffers. Weak sets avoid keeping the handles alive. This captures per-instance buffer disposal that a geometry counter alone would miss. The hook cannot observe when a driver physically frees memory.

Heap and backing figures are separate Chrome DevTools Protocol measurements. They vary with compilation and collection, so only the resource counts are compared for exact equality. Growth is the largest increase measured against the same chapter in the second lap, rounded to 0.01 MiB.

The shared home scene stays available for return trips. Its harbour remembers the most recent journey to identify the launch arrival. A weak reference to that one Second Hand mission stayed live until the next visit. The count stayed bounded at one, and no retired game or scenery object remained after collection. Rebuilding the shared scene on every switch would discard intentional caches.
