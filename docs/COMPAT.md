# Browser compatibility and fallback checks

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

The game requires WebGL 2. If it cannot start the renderer, it leaves the flight controls inert and asks the player to enable WebGL 2 and hardware acceleration and reload. If an established context is lost, the game pauses for restoration.

The WebGL compositor can use ordinary RGBA8 targets when `EXT_color_buffer_float` is missing. In this mode the frame and outgoing era are both stored in bytes. Temporal reconstruction and automatic exposure are off. Cinematic can still multisample when the driver reports support. Performance caps internal resolution and reduces detail without changing the objectives.

`?webgpu` requests a single compute pass for the black hole's light paths. Drawing remains on WebGL 2. If the adapter is absent, rejected, too slow or returns unsuitable data, the CPU computes the table. The optional computation has a 450 ms deadline.

## Reproduce the check

Run from the project root against the matching local test build on port 4173. Set `TEST_URL` if the trusted loopback server uses another port. The harness uses Playwright and bundles only the pilots in memory. It never builds the game or writes into the served folders.

```sh
export OUT=../reports/compatibility
export LP_NUM_THREADS=1
node tools/browser-compat.mjs
node tools/browser-compat.mjs swift swift8
node tools/browser-compat.mjs firefox firefox8 webkit webkit8
node tools/watch-compat.mjs chromium firefox webkit
OUT="$OUT/geodesic.json" node tools/geodesic-check.mjs
```

The first browser check runs the Chromium profiles `auto cinematic performance reduced native failure`. Pass any subset by name to narrow a run. Set `CHROME` to select a Chromium executable. The SwiftShader profiles explicitly opt into Chromium's software WebGPU support. `swift8` records the cold selection, reloads once, and flies with the backend chosen by the game. Add `REQUIRE_WEBGPU=1` to require the reload to select WebGPU.

For the separate Firefox and WebKit runs, install the matching Playwright browser builds and host libraries first. Set `HEADED=1` for these browsers if headless mode cannot provide WebGL 2. Use only a trusted loopback server.

Each profile has a fresh browser partition and produces JSON with the local bundle hash, browser, device, enabled features, scene statistics and outcome. A `changedToSha256` field means the served script changed during the test. Repeat against a stable bundle before assigning those results to one version. Every playable profile also saves JPEGs from the WebGL canvas. The startup failure profile saves the visible error page as a PNG.

## What a pass means

Enter starts the Chapter 16 preview. Pilots drive ordinary game controls through all five chapters in order, checking finite simulation values, three eras, three clock directions, nine loan recipients, the five carried decisions and the mortal ending. Only the first campaign bookmark may remain unlocked. The test advances and dispatches 60 simulation steps per game second. It disables Web Audio for fast-forward and samples the actual renderer at the title, at least twice per chapter and at sunrise.

Every sample must have draw calls and triangles, a live context, zero WebGL errors, a finite light-path table at startup and a non-flat image. The 64 × 36 luma check requires standard deviation above 1.5 and range above 14 on an 8-bit scale. Separate scene samples must also change by more than one luma unit on average. This catches empty or stale buffers. Inspect the saved frames for finer visual faults.

These checks use software rendering on Linux. They cover browser behavior and selected frames. Sustained frame pacing, audio synchronization, native phone browsers and physical headsets require separate measurement. For campaign persistence across all chapters, see [the full flight test](FLIGHT-TEST.md).

## Measured results

The launch checks ran one browser at a time, pinned to one Linux CPU, with Playwright Core 1.66.1 and a 704 × 396 viewport. The test bundle included the final baked assets and the wrist instrument warm-up. The SHA-256 of the served `main.js` was `efa33bdf85ea55f42d6e37205fc3c570c0e5caf09fc957f18e0ca5c62b0b632b`. The 8-bit runs hid both `EXT_color_buffer_float` and `EXT_color_buffer_half_float` before game startup. All rows below completed chapters 16–20 and entered the mortal sunrise.

| Profile | Browser and detail | Target | Observed behavior |
| --- | --- | --- | --- |
| `auto` | Chromium 156, Auto | RGBA8, 675 × 379 | Software cap active. No WebGPU API. Paused and resumed after forced context loss. |
| `cinematic` | Chromium 156, Cinematic | RGBA8, 704 × 396 | 4× MSAA. A denied adapter fell back to CPU. |
| `performance` | Chromium 156, Performance | RGBA8, 523 × 294 | Reduced motion, blocked storage and gamepad access, and a never-resolving adapter. |
| `reduced` | Chromium 156, Cinematic | FP16, 704 × 396 | Reduced motion held 66° field of view, zero shutter and no exposure adaptation. Temporal history was reused on adjacent frames. |
| `native` | Chromium 156, Cinematic | FP16, 704 × 396 | 4× MSAA, temporal resolve and exposure. Adapter returned null. |
| `swift` | Chromium 156, Cinematic | FP16, 704 × 396 | SwiftShader adapter detected. Cold launch used the CPU table. |
| `swift8` | Chromium 156, Cinematic | RGBA8, 704 × 396 | Both the cold launch and the reload selected CPU with a valid SwiftShader adapter. 4× MSAA stayed active. |
| `firefox` | Firefox 162, Performance | FP16, 523 × 294 | Software cap active, temporal pass off. |
| `firefox8` | Firefox 162, Cinematic | RGBA8, 704 × 396 | 4× MSAA. No WebGPU API. |
| `webkit` | WebKit 27.2, Performance | FP16, 704 × 396 | Coarse detail. Viewport was already under the pixel cap. |
| `webkit8` | WebKit 27.2, Cinematic | RGBA8, 704 × 396 | 4× MSAA. No WebGPU API. |

Across 167 sampled frames there were no page errors, WebGL errors or flat images. The smallest luma standard deviation was 21.57. All seven warnings were Three.js reporting the intentionally hidden float extension. A separate comparison downsampled the 15 matching Cinematic RGBA8 JPEGs from each engine to 64 × 36 grayscale thumbnails. The mean absolute differences from Chromium were 0.004 for Firefox and 0 for WebKit, on a 0–255 scale. Shared software rendering helps explain that close match.

The repeat check compared the new captures with the preceding build, whose script hash starts with `e84e8adf2f355a30`. All 156 in-flight JPEGs and all 11 title frames matched byte for byte within their respective profiles. The 11 flight results also matched, including completion order, decisions, clocks and elapsed game time. This comparison begins at the Chapter 16 preview and excludes the transition from Chapter 15.

Firefox ran on an isolated virtual display with the content sandbox disabled for the local test because this host disallowed the required namespace mapping. WebKit ran headless using the WPE port. WebKit's generic GPU identification does not establish Apple hardware coverage.

The [additional campaign runs](FLIGHT-TEST.md#title-to-sunrise) used the actual production ZIP. They followed the 20-chapter route in real time with Playwright keyboard input and read the on-screen directions. Each passed through sunrise and restored the last chapter. The seven warnings on this separate Firefox run concerned title image preloads and a deprecated renderer query.

In the separate `failure` case, denying creation of WebGL 2 showed the intended recovery text. The HUD remained inert.

The independent geodesic check acquired a software SwiftShader adapter and ran WGSL. Against the CPU reference, all 2,345,472 regular values stayed within the 0.025 tolerance. The largest absolute difference was 0.00390625. All 13,824 values in the six CPU-corrected critical rows matched exactly. Rejecting the adapter selected CPU.

The repeat comparison covers the 167 captures in the flight matrix. All six additional wrist images also matched their predecessors byte for byte. The separate numerical check above confirms WGSL execution even on systems where the game chooses its CPU fallback during a slow start.

### Additional wrist and texture checks

`tools/watch-compat.mjs` opens a fresh Chapter 16 preview in each selected engine and writes JSON and JPEG files in the `instrument` subfolder of `OUT`. It defaults to Chromium. Enter started flight, F stopped local time and holding I raised the wrist in Cinematic detail. The check sampled the raised watch twice, 51 simulation steps apart, then released I. On all three engines the suit hand advanced 0.85 seconds while the local hand stayed still. The watch returned below the frame on release.

Each browser had already linked the 28,200-triangle instrument's shader at the title. Raising it reused that program and the total program count stayed at 30. Six additional images record the two wrist positions in all three engines. The check also read the decoded images bound to the four live texture uniforms and compared the served files byte for byte with the source WebP assets. All matched.

| Uniform | Asset | Decoded dimensions |
| --- | --- | --- |
| `uAir` | Atmosphere | 3072 × 1152 |
| `uSpray` | Droplets | 1024 × 128 |
| `uCaustic` | Tide | 768 × 768 |
| `uStars` | Firmament | 5120 × 2560 |

## Two eyes and the watch

Serve the diagnostic build with `npm run dev`, then run both tests in a second shell.

```sh
TEST_URL='http://127.0.0.1:4173/?fixed' node tools/headset.mjs
TEST_URL='http://127.0.0.1:4173/' node tools/expansion-xr.mjs
```

The [WebXR test layer](../tools/xr-lab.mjs) supplies a simulated session, asymmetric projections, 64 mm eye separation and two controller poses. Chromium renders both eyes into an actual WebGL 2 framebuffer. The browser reads each eye back and checks brightness, separation and GL state. The original encounter yielded eight pairs including a raised wrist, firing, turning and lost tracking. Its tests also exercised permission denial, pause, recalibration, visibility interruption and the return to the desktop view.

The [expansion run](../tools/expansion-xr.mjs) rendered 14 more pairs at 480 × 480 pixels per eye. A tracked pilot stopped the harbour, answered the child and turned the left wrist until the game detected a reading gesture. Then the normal shot pilot flew to six sample points. From each point the test switched into the headset guide, rendered the current view and a slight turn with a 62 mm lateral shift, then exited to a paused desktop. The six views cover the free wheel, the frozen wave, the reversing movement, the open gill, the borrowed heart and the sunrise. A tracked stop request after mortality left the sun moving. All 14 expansion pairs passed without WebGL errors or browser warnings. This exercise covers stereo rendering and simulated controls. Native tracking latency, real controller feedback, refresh rate and physical comfort remain unmeasured.

**To use the visor**, open the game on a WebXR-capable secure site or suitable localhost and choose Enter headset. Inside the visor, left stick flies, right stick rises or snap turns, right squeeze follows, left squeeze boosts, and the triggers fire on the right and grip on the left. A uses or lends time, B cycles eras, X stops or resumes time, and Y opens the pause card. Left and right stick clicks reverse and accelerate time respectively.
