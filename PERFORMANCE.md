# What a first flight costs

[Load inventory](docs/measurements/browser-title.json) · [Frame intervals](docs/measurements/browser-pacing.json) · [Memory samples](docs/measurements/browser-memory.json) · [Compute comparison](docs/measurements/browser-compute.json) · [Build sizes](VERIFIED-STATISTICS.md)

For a first flight, use a current desktop browser with WebGL 2. Leave **Auto** selected. On a slow device open **Controls & graphics** with **H** or **P**, then choose **Performance** and try a smaller window. **Reduced motion** changes the experience of flight. It is a separate option.

## Before a player presses anything

The complete site has 39 files and 44,885,035 bytes. The browser requests a subset before showing the title. On a cold local visit at the desktop size below it needed **12,992,569 bytes** through that point. The difference from the first release matters. The expanded title includes new fields for the disk, ocean and horizon, as well as a larger program.

| Fresh title | Completed responses | Decoded body bytes |
| --- | ---: | ---: |
| Original · 1,000 × 563 | 10 | 6,966,720 |
| EXTENDED · 1,000 × 563 | 16 | 12,992,569 |
| Chapter 16 link · 1,000 × 563 | 16 | 12,992,569 |
| Chapter 17 link · 896 × 504 | 17 | 16,364,403 |
| Title · touch emulation at 390 × 844 | 16 | 12,812,019 |

Chromium 156.0.8078.79 · default graphics settings · new contexts with one CSS pixel per device pixel · loopback HTTP. The table sums completed same-origin navigation and resource timing entries after the loading curtain was removed, fonts were ready and two animation frames had elapsed. No clicks, service worker, warm disk cache or analytics requests. The [raw inventory](docs/measurements/browser-title.json) gives each response size. It excludes transport overhead, any requests still in flight and later audio. On a real network the CDN can compress the text and JavaScript. Browser, cache and viewport affect the amount received. Compressed media on disk expands further in graphics or audio memory.

**One measured reduction.** At 640 × 360, in the muted Performance configuration used for the timings below, the opening of the expansion went from 18,876,401 to 12,992,569 decoded bytes between release candidates. The saving was **5,883,832 bytes (31.2%)**. The same original opening measured 6,966,720 bytes. [Before and after](docs/measurements/deferred-loading.json)

- The opening voice and suit can be ready at the first gesture. The first score and a later voice can wait. [Sound](src/audio.ts)
- A 3,371,834-byte moving light field can wait until the player approaches the ocean. An ocean link or matching resume can warm it sooner. It uploads once, on arrival, without changing the solver. If absent, the core lighting and flood still work. [Delivery checks](tools/delivery-check.mjs)
- The web build uses content-based asset names with long cache lifetimes. Main entry files revalidate. The separate portable HTML carries everything up front and is excluded from these figures.

## Measured on this release

These are short browser measurements on a **four-CPU Linux cloud worker running software WebGL**. No hardware GPU was available here. They are useful for comparing software paths and exposing difficult frames. They cannot establish a physical device’s frame rate, a GPU requirement or the time to complete the game.

ANGLE (Mesa, llvmpipe (LLVM 19.1.7 256 bits), OpenGL ES 3.2)

| Scene | Drawing buffer | Mean fps | Median ms | p95 ms | p99 ms | Worst ms | Over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original · The Molt | 523 × 294 | 11.60 | 83.3 | 149.9 | 250.0 | 516.7 | 95 |
| EXTENDED · The Molt | 523 × 294 | 20.81 | 50.0 | 83.3 | 116.7 | 149.9 | 25 |
| The Second Hand | 523 × 294 | 5.47 | 150.0 | 316.7 | 433.3 | 866.7 | 119 |
| The Ocean Above | 523 × 294 | 33.65 | 16.8 | 66.7 | 116.7 | 183.3 | 10 |
| Penumbra | 523 × 294 | 6.31 | 149.9 | 333.3 | 383.3 | 399.9 | 117 |

**Method.** Chromium 156.0.8078.79, 640 × 360 CSS pixels, device scale one, muted, Performance mode. Each case uses a new page on the ordinary shipping build. The runner waits for the first objective and full instrument opacity, warms 30 frames, then reads 120 consecutive requestAnimationFrame intervals at the first objective. No capture, logging or forced GPU wait during the interval. The 4K recording process was paused. Other workloads and host scheduling still affect results. FPS is interval count divided by elapsed seconds. Percentiles are nearest-rank. Zero reported GL errors or lost contexts at these samples. The run does not measure input latency or cold shader compilation. Repeat before drawing conclusions from small differences.

### What remains expensive

Aster and the moving water require several materials, transmission and particle passes. The bridge into Penumbra can include ray tables, city lights and multiple glass views. Stopping the simulated clock does not stop these camera-dependent effects. The ocean’s orbital opening is much cheaper on this renderer than interacting directly with the crest. Its opening number does not represent the whole chapter. [Renderer tradeoffs](RENDERING.md)

### Switching chapters

A separate [instrumented Chromium run](tools/memory-check.mjs) used a 320-pixel-wide canvas viewport, Performance mode and a single WebGL context. Five rounds across the five chapters and Penumbra gave 30 switches. The first round creates shared data. Relative to the second visit to each scene, the last three gave **18 comparisons and no tracked resource-count drift**. CDP garbage collection preceded heap sampling. The largest positive difference from the corresponding second visit was 1.10 MiB of JavaScript heap and 0.00 MiB of backing storage. The largest individual samples were 40.78 and 89.19 MiB respectively. Program, handle and texture counts are proxies. This gives no figure for total process memory, audio buffers, graphics memory or long-term leakage.

### Compute fallback

Chromium’s software WebGPU adapter and the CPU light-path builder were compared on 2,359,296 entries. Zero exceeded tolerance. The test also disables the device to exercise fallback. Maximum absolute channel difference was 0.00390625. The optional compute path does not replace WebGL 2.

## Hardware context from an earlier build

The **Penumbra 2.1.0** record is the nearest available hardware run. Chrome 161 used an NVIDIA RTX PRO 6000 Blackwell on Voyager with a 1920 × 1080 target. The campaign run drew 66,913 frames, averaging 59.229 fps. Among 66,912 intervals the median was 16.665 ms, p95 was 17.4 ms and 131 were over 33.5 ms. The longest was **1,059.505 ms**. It would be misleading to promise a locked frame rate, or to attribute these numbers to 3.0.0. See the [paced run](docs/measurements/penumbra-2.1.0/paced.json) and [lighting and GPU report](docs/PENUMBRA-GPU.md). The [trailer](TRAILER.md) advances the simulation frame by frame. Its 60 fps playback is independent of both measurements.

## Reproduce

Build and serve both releases on loopback. Use separate ports and remove other intensive workloads. From the EXTENDED directory, after the [ordinary browser setup](TESTING.md), run the following. Omit `ORIGINAL_URL` for just this edition.

```sh
LP_NUM_THREADS=4 ORIGINAL_URL=http://127.0.0.1:3001/ RETAIL_URL=http://127.0.0.1:3000/ OUT=artifacts/pacing node tools/pacing.mjs
```

The [runner](tools/pacing.mjs) writes samples and screenshots. Set `WIDTH`, `SAMPLES`, `WARM`, `DETAIL` or a comma-separated `SCENES` list to change the experiment. To inspect a real download, open DevTools in a new context with cache disabled. Visit the [test-excluded site](https://null-divinity-extended.vercel.app/?qa) and compare transferred and resource sizes before pressing a key.
