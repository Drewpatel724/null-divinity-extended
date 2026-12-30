# Testing EXTENDED

[Play](https://null-divinity-extended.vercel.app/) · [Flight controls](GAMEPLAY.md) · [Counting rules](VERIFIED-STATISTICS.md) · [Frame pacing and memory](PERFORMANCE.md) · [Rebuild](BUILD-PROVENANCE.md)

**Spoilers follow.** There are three kinds of evidence here. A solver test can examine internal state. A fixed-clock browser can replay recorded controls and inspect selected frames. A playthrough of the shipped page has to read the interface and live with the browser’s clock. A pass in one category does not establish a pass in another.

## Reproduce the core suite

Start with Node 24, npm 11, a clean directory and LF files. The first five commands check the distribution. The rest exercise longer routes. Allow several minutes on a laptop. `npm test` alone is the test count reported in [the measurements](VERIFIED-STATISTICS.md).

```sh
npm ci
npm run check
npm test
npm run build
sha256sum -c release.sha256

VISIT=1 ./node_modules/.bin/tsx tools/odyssey.ts 60
npm run test:flight
npm run test:expansion
npm run test:choices
npm run test:cadence
npm run test:rendezvous
npm run test:reveal
npm run test:cut
mkdir -p artifacts
MATRIX=1 OUT=artifacts/endings.json ./node_modules/.bin/tsx tools/endings.ts
```

- **Flight** runs the campaign simulation at 60 Hz. The original Odyssey route also exercises visits. The [input tests](tools/expansion-qa/README.md) separately drive both routes through the ending, with two rescues at Penumbra. Individual assertions cover attack and collision, response, portal transport, branches, the watch, loan and rewind, water flow, hull interactions, wave timing, save damage, opt-out and count aggregation.
- **Crossings** include 720 restore cases and 450 preview cases. The decision matrix starts from a version-one entrance at the last original chapter. It varies the vessel, nursery, echo, brood, bird, wave and final choice. Each of 128 combinations gets a 60 Hz continuous flight and a 30 Hz reduced-motion flight restored at every new crossing. The pair must agree on the final choice, reply and carried history, powers, population and beacon. The two population boundaries are distributed across pairs. These are 256 simulations of the continuation, not 256 different endings.
- **Rendezvous** measures 128 approaches each at 30, 45, 60, 90 and 120 Hz. It checks 640 replies and carries the 60 Hz group through 128 rescues. **Cadence** injects four timing patterns, including stalls. These clocks measure the simulation’s response to input intervals. They do not measure rendering speed.

## Play the shipping page

Install a WebGL 2 capable Chromium. Python 3 serves two separate directories. Use one terminal for each server. The Playwright launch helpers default to `/usr/bin/chromium` on a disposable Linux worker and request software rendering. Use `CHROME` to set an executable, `ANGLE=swiftshader` for the alternative renderer and `LP_NUM_THREADS` to limit Mesa. Some launchers relax the browser sandbox for Linux containers. Use a disposable test environment and trusted local game files.

```sh
python3 -m http.server 3000 --directory dist --bind 127.0.0.1
```

```sh
npm run dev
```

In a third terminal at the project root, with both servers running, run the following checks individually. Set a separate output path for each to keep the reports.

```sh
export RETAIL_URL=http://127.0.0.1:3000/
export TEST_URL=http://127.0.0.1:4173/
OUT=artifacts/production npm run test:production
OUT=artifacts/delivery npm run test:delivery
OUT=artifacts/preview npm run test:retail
OUT=artifacts/penumbra FULL=1 node tools/eclipse/retail-penumbra.mjs
OUT=artifacts/entry RELEASE_URL=$RETAIL_URL node tools/live-check.mjs
OUT=artifacts/campaign FROM=1 UNTIL=20 WIDTH=512 npm run test:retail-flight
OUT=artifacts/alternate FROM=16 LOSE_ASTER=1 KEEP_TIME=1 npm run test:retail-flight
OUT=artifacts/pacing npm run test:pacing
```

The [retail pilot](tools/retail-flight.mjs) reads chapter names, prompts and the HUD. It uses browser controls, including the player’s follow command. It checks the script hash, remote requests, errors and progression, and takes pictures. This test runs in real time. It has no position setter, test clock or mission selector in its campaign path. A missed control or slow frame can change the run. The alternate invocation above is also useful for local reproduction of the opposite choice.

WebKit also opened the local portable file directly and visited all six showcases offline. Use `WEBKIT_FILE=1 node tools/retail-preview.mjs` with the optional WebKit installation. The shipping checks exercise the desktop title, shortcuts, control access, display modes, showcase save isolation, embedded HTML without a network, unsupported graphics, missing assets and telemetry filters. The production test intercepts the canonical origin **locally**. A local stub exercises the Web Analytics hook. No visitor is recorded. The ocean delivery test covers direct load, delayed upload of the 3D light field, an unavailable field and a response arriving after disposal. It observes WebGL texture allocation.

For migration, separately build the [original checkout](https://github.com/Drewpatel724/null-divinity/tree/3368693a49edcf8386f27e70ae2347b0f40f3f5b) with both its distribution and test web outputs. Run `V1=../null-divinity node tools/previous-release.mjs`. This is a same-origin upgrade and rollback test. Two sites with different hostnames do not share a player’s browser storage.

## Replay controls and examine frames

Use the [seven-route instructions](tools/expansion-qa/README.md). For example, with the development server running, from the root of this checkout

```sh
./node_modules/.bin/tsx tools/expansion-qa/run.ts --out artifacts/expansion-qa
OUT=artifacts/flight/all node tools/expansion-qa/replay.mjs complete alternate assist continue pointer penumbra retry
OUT=artifacts/menu npm run test:onboarding
OUT=artifacts/options npm run test:ui
TEST_URL='http://127.0.0.1:4173/?fixed' OUT=artifacts/crossings npm run test:browser
```

| Route | What had to work |
| --- | --- |
| Complete | 20 chapters by keyboard, all 2,048 families, bird, wave and five favourable flags. Give. Enter a showcase from a paused campaign and return to the exact flight. |
| Alternate | Two combat deaths and recovery, Aster lost, five negative flags. Keep. |
| Continue | All 19 earned restores, standard controller mapping, both deaths and Keep. |
| Assist | Touch controls including concurrent presses, both deaths, Aster impact and reversal. Give. |
| Pointer | Mouse primary and secondary buttons in combat and grip, keyboard flight. Give. |
| Penumbra | Sounding, sextant, both pulses, The Last Orbit. |
| Retry | Miss the split, rewind, deliver one pulse, complete The Last Orbit on touch. |

The release review replayed 219,852 ticks and 1,918 button changes. It drew 786 sampled frames and retained 648 stills. Each route checks milestones in order. Review frames cover the whole campaign, with extra sampling at transitions. A replay deliberately skips most draws and does not replace the continuous retail run. Its screenshots are for inspecting state, not image-quality marketing. The release stills and trailer come from a separate high-resolution capture.

## Browser, sound and graphics checks

```sh
OUT=artifacts/profiles node tools/browser-compat.mjs performance native auto reduced cinematic
OUT=artifacts/swift node tools/browser-compat.mjs swift swift8
OUT=artifacts/watch node tools/watch-compat.mjs chromium
OUT=artifacts/sound node tools/audio-check.mjs
OUT=artifacts/light.json node tools/geodesic-check.mjs
TEST_URL='http://127.0.0.1:4173/?fixed' CHAPTERS=second,ocean,archive,eater,morning,penumbra OUT=artifacts/memory.json node tools/memory-check.mjs
TEST_URL='http://127.0.0.1:4173/?fixed&core' OUT=artifacts/headset node tools/headset.mjs
OUT=artifacts/stereo node tools/expansion-xr.mjs
OUT=artifacts/mirror node tools/eclipse/memory.mjs
OUT=artifacts/acoustic node tools/eclipse/acoustic-check.mjs
```

The cross-engine runs additionally use the Firefox and WebKit builds for the locked `playwright-core` version, with their Linux dependencies. Install optional browser binaries in your testing environment with `./node_modules/.bin/playwright-core install firefox webkit`. Run `tools/browser-compat.mjs firefox firefox8` or `webkit webkit8` and `tools/watch-compat.mjs` with the browser name. The 8 suffix forces the byte target. A virtual display with `HEADED=1` was needed for Firefox WebGL here.

- **Browser rendering** covered Chromium, Firefox and WebKit on Linux, including forced lower-precision targets. Tests compile and draw the sampled paths, inspect WebGL errors and examine visible pixels. Chromium supplied the full route. Other engines supplied scene and watch checks. WebKit here is not a test of an actual iPhone.
- **Audio** uses a real browser Web Audio context. It checks decoded buffers, cue dispatch, crossfades and moving sources. Distance checks use the audio clock read by the scheduler. Recording time before dispatch on the JavaScript thread can add a false delay on a busy runner. The distance tolerance remains 14 ms. A fast pause can also race a pending Web Audio resume. The clock controller rechecks the requested state after resume. The test rapidly re-pauses eight times and confirms the sample position stays constant. The harness does not measure speakers or headphone latency.
- **Compute** compared 2,359,296 table entries on Chromium’s software WebGPU path to the CPU reference. The supported fallback also runs without WebGPU. Additional CPU checks use `python3 tools/voyager/certify.py assets`, `python3 tools/eclipse/test-plasma.py`, `python3 tools/eclipse/plasma_check.py --report artifacts/plasma.json`, `python3 tools/eclipse/swell_check.py --report artifacts/swell.json` and `./node_modules/.bin/tsx tools/eclipse/ray-test.ts`. These optional scientific tools have separate Python dependencies. Seven plasma tests passed here and the CUDA-only case was skipped. Smaller references and shipped tables were checked. No full production GPU bake is required for a build.
- **Device evidence** comes from automated keyboard and mouse events, emulated multi-touch, a synthetic standard gamepad, browser stereo readback and a simulated XR device. Six stereo poses produced 14 readbacks. There were no physical controller, phone, headset, vibration, accessibility-device or audio-hardware tests. The current browser results are software rendered. [Earlier hardware results](PERFORMANCE.md) are identified by their own edition.

## Before distributing changes

Run a clean build, compare every output to the intended manifest and open the real site in a new browser context. Start a campaign, leave for a showcase, come back, reload and continue. Verify that a new player can use **Play extended** before creating a log. Check the portable file with the network unavailable. Test the deployed analytics diagnostic separately from a real play. Update the manifest and measurements if any shipping bytes have changed.
