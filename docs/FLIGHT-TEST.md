# Campaign flight tests

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

Run from the project root against an existing local `--test` build. The command bundles the controller in memory and adds `?fixed` to the URL. It leaves the served build alone.

```sh
LP_NUM_THREADS=3 WIDTH=672 MODE=auto TEST_URL=http://127.0.0.1:4173/ \
  OUT=artifacts/full-flight node tools/full-flight.mjs
```

The default height follows 16∶9. Set `HEIGHT` to override it. `MODE` accepts `auto`, `performance` or `cinematic`. Set `LEGACY=0` to skip the separate 15-chapter compatibility run. The common browser launcher accepts `CHROME` and `ANGLE`.

The full campaign starts with Enter in an empty Chromium storage partition. ThroughFlight drives the controls at 60 fixed steps per simulated second. The browser dispatches every step, including bookmarks, particle cues and chapter changes. Audio synthesis is disabled for fast-forward. The runner samples the actual WebGL canvas at selected moments in every chapter. The JPEGs omit the DOM HUD. Sample times are relative to each entrance. The final picture follows the completion event by four seconds.

The runner checks each unlock against the ordered in-memory and persisted chapters, the eleven completed missions, deaths and respawns, all survivors, the paper bird and the mortal ending. Reloading the same page and clicking Continue must restore the start of The First Morning, including the decisions that led there.

For legacy compatibility, a second fresh browser partition flies `?original` until The Interval. The full route must read that v1 bookmark and offer Continue. Holding G into The Second Hand must persist chapter 16 in v2 while preserving the exact v1 save. One more reload verifies the new Continue point.

Inspect `report.json` for chapter and phase times, cue counts, sampled GPU resource counts, estimated JS heap, WebGL errors, warnings, browser storage and restored states. Frame indices start at zero. The first chapter is available before the first persistent write. The command exits with a failure on assertion, boot, network, console error or page error. Inspect warnings separately.

### Continuous rendering

Use the optional stride to exercise every draw between the editorial samples. For example, the following run submits a frame after every tick, including during folds, with a WebGL error check after each submission.

```sh
LP_NUM_THREADS=1 WIDTH=320 MODE=performance STRIDE=1 LEGACY=0 \
  OUT=artifacts/continuous node tools/full-flight.mjs
```

A stride of 0, the default, only renders the selected moments. A positive integer renders every N ticks in addition to those moments. At 1 the runner verifies one render per tick, reports counts by chapter and saves the same 28 JPEG checks. The regular run includes save migration. The continuous pass can skip duplicating that test. Both methods drive the suit at a fixed cadence independent of display time.

**Recorded run.** The continuous pilot submitted 66,914 draws in 66,914 simulation ticks, including 954 during transitions. The last image is number 66,913 counting from zero. Chromium on Linux used Mesa llvmpipe at 320 × 180 in Performance. It kept 28 JPEG samples, stored all 20 entrances, reloaded the page and continued at The First Morning. All 2,048 families survived. The pilot brought back the bird, set all five expansion history flags and gave up time. Minimum health was 52. The browser reported no incidents, deaths, WebGL errors, context losses or warnings.

The 1,115.2333 seconds of flight took 6,371.506 seconds to process here. The last saved view is indexed at 1,115.2167 seconds. The browser reports its final clock one 60 Hz step later.

These checks do not benchmark live frame pacing. Readback times include JPEG compression, shader compilation and any software rasterization. See the [timing report](ENGINEERING.md) and [audio test](AUDIO-TEST.md) for separate measurements.

## Seeing the family

A run can set the correct flag even when the pilot sees the back of the boat. The first 20-chapter image survey exposed this on the approach from The Interval. The original camera still belongs to the player. The arriving launch now finishes an outboard turn on its own thrusters. Its clear pane faces the pilot before the suit asks for stasis. When the pilot holds Follow, a distance damper matches the ship and a stalled approach can slip around the witnesses. Releasing Follow gives the player direct control. After the wave the vessel crosses to the threatened berth on its own clock. The independent preview and restored Chapter 16 entrance already faced the window.

Run `OUT=artifacts/rendezvous.json npm run test:rendezvous` with the output directory present. From a Chapter 15 start, the pilot tries 16 directions and eight combinations of altitude, speed and duration. Half release Follow at stasis. The test checks the camera against the child's helmet and the normal of the transparent side of the canopy throughout the 1.25–2.8 second interval, compares the launch position used for contact and records an actual reply. It runs at five cadences. At 60 Hz it continues through the rescue. Other cadences finish the check after the watch changes. Checks of camera angles complement a review of the rendered image.

## Returning to the previous release

The [migration test](../tools/previous-release.mjs) runs both releases on one ephemeral loopback address. Start from the expansion checkout after building its production files. In a separate original checkout at `3368693`, run `npm ci`, `npm run build`, `sha256sum -c release.sha256` and `node tools/build.mjs --test`. Return to the expansion root, then run the following command with Chromium available.

```sh
V1=../original-game OUT=artifacts/migration node tools/previous-release.mjs
```

The original pilot reaches the last entrance in the original diagnostic build. It writes a real v1 flight log. Ordinary production files take over from that point. The test checks the Continue text, flies to the window, stops the harbour, captures the reply, compares the two records, reloads the new game and reopens the original. Both versions must resume their own entrance with the same family count and bird. This checks migration within one origin. Websites cannot read a bookmark belonging to a different domain.

## Playing the packaged game

[The production test](../tools/retail-flight.mjs) plays the shipped WebGL game on its own clock. Serve the unpacked web ZIP in a separate directory, or run `npm start` after building. Start each command below in the checkout with the server still running and Chromium available.

```sh
export RETAIL_URL=http://127.0.0.1:3000/ LP_NUM_THREADS=1
INPUT=keyboard WIDTH=608 OUT=artifacts/keys npm run test:retail-flight
INPUT=keyboard LOSE_ASTER=1 KEEP_TIME=1 WIDTH=608 OUT=artifacts/loss npm run test:retail-flight
INPUT=touch WIDTH=704 OUT=artifacts/touch npm run test:retail-flight
INPUT=pad KEEP_TIME=1 WIDTH=640 OUT=artifacts/pad npm run test:retail-flight
```

Every run uses a new browser profile. The test checks that the diagnostic interface is absent, hashes the bundle received over HTTP and reads the on-screen task, hint, era, clock and end state. It can see the stasis gauge. It cannot see the actor list, target positions or hidden simulation variables. [Input adapters](../tools/retail-input.mjs) use Playwright key events, emulated multitouch or a virtual standard gamepad. Touch cycles eras through a single button. The controller uses the View button chords. Rumble calls can be counted but their feel cannot be checked on a virtual device.

Each pilot selects the expansion at the title and returns the child's wave. One allows the shock to take the launch and holds Grip to commit the loss. The others protect it. All four pilots redirect the flood, investigate the alternate world, fly through the animal, pick up the bird and hold their selected action at the pier. A second stop attempt after the choice checks whether the clock responds. A pilot who keeps time must also be able to release it. The test waits another 31.5 seconds, photographs the horizon and compares the original and final campaign records.

| Browser input | Viewport | Last drawing buffer | Aster | Ending | Stasis after choice | Elapsed |
| --- | --- | --- | --- | --- | --- | ---: |
| Keyboard | 608 × 342 | 608 × 342 | Returned | Mortal | No | 388.45 s |
| Keyboard | 608 × 342 | 608 × 342 | Lost signal | Kept time | Yes | 390.00 s |
| Emulated touch | 704 × 396 | 675 × 379 | Returned | Mortal | No | 492.36 s |
| Virtual pad | 640 × 360 | 640 × 360 | Returned | Kept time | Yes | 365.69 s |

Chromium 156 used Linux software rendering. All four responses contained the production `main.js` with SHA-256 `cf5d2a8c1c603639b6fa78bff7352d5a301e89b290af22a124ce27e9ad5ff57d`. All four reached Chapters 16–20 in order and left the campaign alone. The checks found no remote requests, warnings, console errors, lost contexts or pending WebGL errors at the end. Elapsed time includes loading, drawing, input, screenshots and the wait at dawn. Shared CPU load and the adaptive resolution policy affect these times. They measure a particular automated route. Use the [GPU measurements](ENGINEERING.md#measurements) for frame timing.

### Title to sunrise

The production campaign check begins with Enter on a fresh profile. [The route](../tools/retail-campaign.mjs) reads the visible instructions and sends keyboard events through the same [input driver](../tools/retail-input.mjs) as the isolated previews. Run the following with the web package served as above.

```sh
export RETAIL_URL=http://127.0.0.1:3000/ FROM=1 UNTIL=20 INPUT=keyboard WIDTH=576
LP_NUM_THREADS=2 OUT=artifacts/retail-campaign npm run test:retail-flight
LP_NUM_THREADS=1 ENGINE=webkit OUT=artifacts/campaign-webkit npm run test:retail-flight
LP_NUM_THREADS=1 ENGINE=firefox HEADED=1 OUT=artifacts/campaign-firefox npm run test:retail-flight
```

All three engines received the same production script from the extracted web ZIP. All flights started on a fresh profile at 576 × 324. For the second and third commands, install the matching Playwright browsers first. Firefox used a virtual display on Linux. See the [browser notes](COMPAT.md#measured-results) for the local test environment.

| Browser | Elapsed seconds | Rescued | Input actions | Stills | Warnings |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium 156.0.8078.79 | 996.8 | 2,047 | 213 | 27 | 0 |
| WebKit 27.2 | 988.8 | 2,048 | 213 | 27 | 0 |
| Firefox 162.0.1 | 935.9 | 2,047 | 213 | 27 | 7 |

The timing of the Exodus rescue can change in a live run. These are elapsed test durations, including waits and a reload on the same local origin. Firefox skipped four preloads for the other title image shapes across the two page loads, flagged an unused preload of the wide title and twice warned about a deprecated renderer query. No flight reported a failed HTTP response, outside request, page error, WebGL error or lost context.

Every pilot visited all 20 chapters in order, left the paper bird behind, waved back and brought Aster home. All three saved the nursery, heard the echo and helped the brood. The light took the bird’s place at the pier. Stasis could no longer stop the world after the last choice. Each run checked 20 saved entrances. Reloading the page showed **Continue · The First Morning** and activating it restarted the chapter.

The visor used to advertise Chapter 6 for a simulation step between 4 and 5. All three runs check the full visible sequence. A [focused test](../tests/preview-ui.test.ts) also checks the precise substep, since a browser may present two steps together. The separate fixed-step flight above exercises the paper bird branch and counts all 2,048 families.

### Unplugged campaign

With the ZIP extracted, set `PLAYER_KIT` to the directory containing `START-HERE.html`. Playwright opens that file with networking disabled, clicks **Full campaign**, then runs the same keyboard route. No web server, clock override, global test object, storage injection or network request is needed.

```sh
PLAYER_KIT=/path/to/NULL-DIVINITY LP_NUM_THREADS=1 ENGINE=webkit FROM=1 UNTIL=20 \
  INPUT=keyboard WIDTH=576 OUT=artifacts/offline-webkit npm run test:retail-flight
```

The Linux WebKit 27.2 run read the released portable HTML with digest `60a8e118068c15cb952ddb7ce4b909027b53ada8d242be157d1902f5bb5e28dd`. It took 926.91 seconds including waits. All 213 actions, 20 chapter entrances, 27 stills and 2,047 rescued families were recorded. The pilot carried a light and surrendered time. A page reload followed by Continue restored The First Morning. The save before and after the reload was identical. Zero HTTP requests, warnings, page errors or WebGL errors were observed. File storage policies vary by browser. A save from the public website cannot migrate automatically to a downloaded copy at a different origin.

## Uneven simulation timing

Run `node --import tsx tools/cadence.ts`. Select one or more profiles by name or use the default set. `OUT` names the JSON output file. Each seeded run chooses the next player input interval independently and advances the whole game, including geometry contacts. The longest gap corresponds to the live loop's 480 ms clamp. The simulation divides those gaps into substeps of at most 10 ms. The renderer is absent from this test.

| Profile | Regular intervals | Long gaps | Control updates | Simulated seconds | Peak speed |
| --- | --- | ---: | ---: | ---: | ---: |
| refresh | 1/144 to 1/30 s | 0 | 64,330 | 1,115.617 | 110.62 |
| uneven | 1/120 to 1/28 s | 45 × 83 ms | 52,586 | 1,116.111 | 110.74 |
| slow | 1/50 to 1/20 s | 47 × 147 ms | 29,773 | 1,116.001 | 110.81 |
| stall | 1/90 to 1/36 s | 46 × 480 ms | 61,529 | 1,116.763 | 110.50 |

All four routes recorded all 20 chapters and reached morning with 2,048 families, the paper bird, all five legacy flags and no deaths. Minimum health was 52. Peak speed uses local units per second. The runner pauses for 37.7 seconds of requested simulation time on each new loan. At each of 36 interruptions it checks suit and world time, the recipient and its clock, time mode, charge, remaining stasis, history, health, position and velocity for exact equality before resuming. A long input interval could still hide a short animation from the player.

## The last seven decisions

Run `MATRIX=1 OUT=artifacts/decisions.json node --import tsx tools/endings.ts` after making the output directory. The input is a v1-format checkpoint fixture at The Interval. Use [the previous-release check](#returning-to-the-previous-release) for migration from an actual earlier build.

Seven independent choices produce 128 combinations. Bits 0–6 represent saving Aster, helping the nursery, carrying the echo, rescuing the brood, returning the bird, keeping time and waving back. Each combination was flown twice. One flight ran straight at 60 Hz, and one restored the chapter entrance at each crossing at 30 Hz with reduced motion. Each pair shared a starting population of either 1,434 or 2,048. The test alternated the two boundary populations by parity, giving each population 64 pairs.

All 256 flights reached their expected outcome without a death. At the pier the test checked each flag, the object in hand, family count, lamp power and mortality. It tried to stop the sun after each choice. Pilots who kept time could freeze and resume it. The sun continued even under rewind for the pilots who surrendered time. A restored Chapter 20 entrance retained the history and offered the choice again. The old bookmark stayed unchanged.

## What came home

Does a flag in a save produce a change a player can see? Start with the child at **17.00 seconds** in Chapter 20. Compare two returns to the same window. The glass, the boat and the child line up. If you waved back in Chapter 16, the metal fingers on the right rise to meet the child's hand. If you did nothing, she still waves.

The private **Studio Notes** let you switch between eight such pairs. The [image ledger](../media/shore/views.json) has the tick, captions, original file digests and a camera comparison for each. These are in-game frames taken separately from the edited film.

| Change from the reference | Different images out of 33 | Same position and aim out of 33 | Look for |
| --- | ---: | ---: | --- |
| No change, second run | 0 | 33 | Byte-identical control |
| Lost Aster | 33 | 4 | An empty berth and a different flight to the signal |
| Rescued 1,434 families instead of 2,048 | 33 | 33 | Unlit windows below the tree |
| Did not answer the child | 10 | 33 | The pilot’s hand stays low |
| Left the bird | 33 | 33 | A round lamp at the launch |
| Kept time | 16 | 33 | The empty dial and two bright hands |
| Left the echo | 33 | 33 | A gap in the fine inner line of the broken ring |
| Left the brood | 19 | 33 | The small dark flock above the pass is absent |
| Missed the nursery | 33 | 33 | No school skimming the water |

**Method.** [The ending pilot](../tools/endings.ts) flew from a v1 campaign fixture to create nine genuine Chapter 20 entrances. [The camera check](../tools/return-views.mjs) installed each entrance in isolated browser storage, used Continue, hid the HUD and let [the morning pilot](../tools/morning-pilot.ts) play the scene. The tenth flight repeated the reference. It stepped at 60 Hz, rendering six consecutive frames before every photographed frame. This samples motion history locally. The [continuous pass](#continuous-rendering) separately checks a whole campaign with no omitted draws.

Chromium 156 at 960 × 540 in Cinematic rendered 330 pictures between 6.5 and 63.5 seconds. The repeated 33 images matched exactly on the same renderer. No warnings, context losses or WebGL errors were reported. In each changed JPEG, [the comparison](../tools/kit/matched.py) found pixels where an RGB channel differed by more than eight levels after decoding. Position and aim matched at every sample for seven of the eight changes. Aster's absence shifts the bearing, so that pair shows two paths. These counts measure how often the rendered images differ. They include reflection, illumination and compression changes and cannot isolate the area of a single mesh.

To repeat with the local test server running, use the following commands. The image comparison needs Pillow and NumPy. The final command collects only the selected pairs into a separate folder.

```sh
PORTRAITS=artifacts/returns/entrances node --import tsx tools/endings.ts
OUT=artifacts/returns TEST_URL=http://127.0.0.1:4173/ node tools/return-views.mjs
python3 -B tools/kit/matched.py artifacts/returns
python3 -B tools/kit/collect-shore.py artifacts/returns --dest artifacts/shore
```
