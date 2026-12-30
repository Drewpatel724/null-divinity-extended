# Campaign input tests

These tests play from a clean title screen through the two outcomes of The First Morning. Separate runs enter Penumbra and finish The Last Orbit. Expect spoilers in the reports and captured frames.

## Reproduce locally

Install the locked dependencies with `npm ci` in the project root. Run the four integration tests or generate input recordings for all seven routes.

```sh
npx tsx --test tests/extended-campaign.test.ts
npx tsx tools/expansion-qa/run.ts --out artifacts/expansion-qa
```

Pass one or more names before `--out` to run a subset. Omitting `--out` keeps the report on standard output. A failed check exits with a nonzero status.

| Route | Input | Clock | Checks |
| --- | --- | ---: | --- |
| `complete` | Keyboard | 60 Hz | All 20 chapters, Pelagos lamp, paper bird, repeater, 2,048 families, five positive legacy flags and Give |
| `alternate` | Keyboard | 60 Hz | Two combat deaths, lost Aster, five negative flags and Keep |
| `continue` | Standard controller | 30 Hz | All 19 earned chapter restores, both deaths and Keep |
| `assist` | Touch controls | 30 Hz | Both deaths, Aster impact and rewind, Give |
| `pointer` | Keyboard and mouse | 45 Hz | Left and right mouse buttons for fire and grip, Give |
| `penumbra` | Keyboard | 60 Hz | Sounding, sextant, two pulses and The Last Orbit |
| `retry` | Touch controls | 30 Hz | Miss the split window, rewind, deliver one pulse and solve The Last Orbit |

For browser replay, install Chromium with WebGL 2 support and Python 3. Start the local **test build** in a separate terminal.

```sh
npm run dev
```

Use the generated JSON files to replay both keyboard endings and the two-pulse rescue. The second command covers the device routes.

```sh
node tools/expansion-qa/replay.mjs
OUT=artifacts/expansion-qa/devices node tools/expansion-qa/replay.mjs pointer assist continue retry
```

The browser defaults to `/usr/bin/chromium`, the local server at `http://127.0.0.1:4173/`, recordings in `artifacts/expansion-qa` and results in its `browser` subdirectory. Set `CHROME`, `TEST_URL`, `FLIGHT_DIR` and `OUT` to change them. Each invocation replaces its own `replay.json`. Use separate output directories to retain individual runs. `WIDTH` sets the 16∶9 viewport width, with a default of 448 and a minimum of 640 for touch. The shared launcher requests software rendering. Set `ANGLE=swiftshader` if Mesa is unavailable. The report identifies the renderer actually returned by WebGL.

## Read the evidence

- Each route records key or button changes as `[tick, code, down]` with zero-based ticks and 1 for down or 0 for up. The pilot observes hints, motion, geometry and mission state to decide what to press. It uses ordinary controls, including G to follow a target. The browser replays the recorded edges without consulting the pilot.
- The simulation instantiates the production game, home collision field, input mappings, missions and bookmark code. Node supplies the DOM-free parts of the input object and an empty in-memory storage adapter. Only the game's bookmark writer fills the adapter. Each non-preview route begins with an empty store. Bonus runs verify that the last campaign's save stays byte-for-byte unchanged.
- The simulation checks chapter order, every mission phase, fold and arrival cues, control modes, real damage and recovery, who received lent time, and the final choice. Phases include setup and completion states. Losing the nursery skips one optional rescue phase. The clock probe presses F after the ending and checks if time can still stop. The touch UI hides that button after Give.
- In Node, `continue` restores each earned chapter into a fresh game and save reader. In Chromium, the same route pauses via Start and uses the Revisit menu. Every browser campaign reloads the page at the end and clicks Continue. The `complete` run also enters a showcase from a moving, paused flight and checks for an exact return to its prior position, velocity, clock and history.
- The browser uses Playwright keyboard and mouse events, Chromium multitouch events on visible controls or a synthetic standard Gamepad API device. Controller tests count calls to a virtual vibration actuator. These checks cannot establish physical rumble, hardware latency or touch ergonomics.
- Each replay compares chapter, phase, transition, discovery, respawn and puzzle timings against its recording. The report lists each sampled canvas JPEG with its tick, objective, suit state and WebGL counters. The Last Orbit recording checks all 76 exposure slots over three simulated seconds.

The browser uses the test-only fixed clock and dispatches events every tick. It renders selected frames at performance quality and disables Web Audio synthesis. Simulated seconds and rendering counters do not measure real-time FPS, frame pacing, memory in bytes or audio playback. Use the separate retail and performance tests for those measurements. The shipping game excludes the test clock.
