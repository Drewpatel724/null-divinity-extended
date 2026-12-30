# Building the companion and the two player downloads

> **Earlier edition.** These are historical production notes. Some instructions use recordings, packaging layouts or artifacts from that edition. To build EXTENDED, see [Build provenance](../../BUILD-PROVENANCE.md) and [Capture and edit](../../TRAILER.md).

The game has no dependency on the companion. Run `npm ci` and `npm run build` in the project root to get the web directory and the portable HTML. The web ZIP contains those 33 production files at the archive root. The kit contains the single-file game, a chapter selector, a flight guide, a review film, descriptive captions, chapter times, ten full-size PNGs, an index, notices, a short read-me and a checksum list. It omits source, test hooks and development history.

## Recreate the static package

Run these commands from the repository root with Python 3.11 or later. The release manifest pins every file. A change to the game requires reviewing and regenerating the hashes before packaging the changed version.

```sh
npm ci
npm run build
sha256sum --check release.sha256
python3 -B tools/kit/pack.py artifacts/distribution --web-only
```

Extract the web ZIP into a dedicated directory. Serve only that directory. The expanded game runs from `index.html` or `index.html?chapter=16`. Use the same address and browser profile each time to keep campaign progress.

## Recreate the offline package

The offline companion uses the captured [gameplay film](../../docs/REVEAL.md) and the ten original PNGs. You can unpack the supplied player kit to obtain these large files. Set `KIT` to the extracted directory containing `Reveal-720p60.mp4` and `Stills/`. The kit must be an output directory, outside the game’s `dist`. Packaging replaces the generated companion files in that directory. Do this in a **copy** if you want to keep a previous edition.

The extra dependencies are Pandoc with its GitHub Markdown reader, the Python `lxml` package and a local Chromium installation. The Node tools use the project's existing `playwright-core`. Set `CHROME` to the Chromium executable path where it differs from `/usr/bin/chromium`.

```sh
KIT=artifacts/distribution/NULL-DIVINITY
python3 -B tools/kit/make.py "$KIT"
python3 -B tools/kit/books.py "$KIT"
node tools/kit/sheet.mjs "$KIT"
python3 -B tools/kit/pack.py "$KIT"
```

- `make.py` checks the hashes in [stills.json](stills.json) and compiles the launcher. The native text track uses the same cues as the sidecar. Local files can then play captions even if the browser blocks cross-file requests.
- `books.py` compiles the guides directly from the Markdown sources. The interactive benchmark chart uses the p95 column in [the engineering report](../../docs/ENGINEERING.md). Its two modes use the same scale. The flight guide links to the companion and game by filename. The studio book can be read alone and stays outside the player ZIP.
- `collect.py` copies 28 real canvas images and their measurements from the Auto flight check. The in-book chapter browser uses [this local record](../../media/flight/samples.json). The older shot from before the harbour fix stays beside it for comparison. To refresh the release side, run `python3 -B tools/kit/collect.py artifacts/full-flight` on the 672 × 378 report. The matching history image is only replaced if you explicitly pass `--earlier`.
- `sheet.mjs` uses an in-memory route in an offline browser to lay out all ten original frames. Each timecode is the zero-based position in the 60 Hz master. The contact sheet is a JPEG derivative. The PNGs remain unchanged.
- `pack.py` verifies the exact game, shot and film inputs. For a new cut, update [the shot manifest](stills.json), the film checksum, chapter times, caption file and test expectations together. The output is checked by reopening both archives and hashing every member. Browser and JPEG encoder versions can affect the index image.

## Check the result

The test harness opens an ephemeral loopback server and serves a fixed list of player files. There are no external requests. It closes the server with the browser. Both scripts accept `OUT` to choose a report directory. Use the extracted kit path for the player tests and the book output path for the studio test.

```sh
node tools/kit/check-kit.mjs "$KIT"
PAGE=Flight-Guide.html node tools/kit/check-kit.mjs "$KIT"
PAGE=Studio-Notes.html node tools/kit/check-kit.mjs "$KIT"
node tools/kit/check-doors.mjs "$KIT"
```

Repeat with `OFFLINE=1` to launch WebKit through Playwright on local files with networking disabled. This requires a compatible Playwright WebKit browser with WebGL 2, H.264 and AAC enabled. These checks use a new profile. The launcher test covers ten viewport sizes, keyboard and pointer gallery navigation, both ends of the carousel, actual video decoding, captions, and all five seeks at desktop and phone widths. The door test launches all five previews and the full campaign, checks the first objective and queries the WebGL error state.

Extract the player ZIP in a new folder and run `sha256sum --check SHA256SUMS` from inside the extracted `NULL-DIVINITY` directory. If the operating system opens the ZIP as a virtual folder, copy it out first. Local file storage permissions vary by browser. A stable local web address is best for long-term bookmarks.

## Recreate the private screening room

Place both `NULL-DIVINITY-The-Second-Hand.mp4` and `Reveal-720p60.mp4` in the extracted edition beside `START-HERE.html`. Keep the studio notes in the same folder. From the project root, with `KIT` set to that directory, run the following.

```sh
OUT=artifacts/edition npm run test:reveal
python3 -B tools/kit/screen.py "$KIT" artifacts/edition
node tools/kit/check-screen.mjs "$KIT"
OFFLINE=1 node tools/kit/check-screen.mjs "$KIT"
```

The compiler reads the release fonts, first gameplay still, original WebVTT cues, shot list and per-frame replay data. It checks the film length, the first freeze and all 72 reference poses' time mode, owner, era and world clock. It writes a local HTML file. Only the movie and outbound document links are relative. The checks load both MP4s, visit every cut, step across the first freeze, switch tracks, inspect captions, test frame and chapter controls and cover eleven widths from 320 to 1440 pixels. The smaller player ZIP omits the screening room and the 1080p master.

## Local flight benchmark

The private edition includes a standalone WebGL 2 test. It uses the final diagnostic script, the chapter previews and the same [timing code](../reveal/record.ts) that recorded the Voyager results. It has no server dependency. The scaled iframe uses an isolated origin, receives the same game textures via data URLs and has no active audio, permission to use a headset, or persistent campaign storage. The embedded pilot imports only the Three.js math helpers it needs. The setup code selects a chapter the same way the preview query would. It does not change the camera, simulation or render output.

To build and check the viewer, first run `npm run build` and set `KIT` to your private edition folder. A standard local Chromium and Playwright WebKit installation are needed for the browser checks. The default check plays all seven scenes at 320 × 180, Performance detail, three warm-up frames and 12 timed callbacks per scene. These short tests cover the controls and measurements only.

```sh
node tools/build.mjs --test
python3 -B tools/kit/bench.py "$KIT"
BENCH_MODE=auto node tools/kit/check-bench.mjs "$KIT"
BENCH_MODE=cinematic OFFLINE=1 node tools/kit/check-bench.mjs "$KIT"
```

For a longer run, use `BENCH_LENGTH=240` and `BENCH_WIDTH=1920`. Use `BENCH_SCENE` to select a shot by its number in [the edit](../reveal/cuts.json). The available shots are 1, 2, 7, 14, 18, 22 and 24. The benchmark can also be run directly by opening `GPU-Benchmark.html`. The top bar reports local progress. The lower table shows the scene measurements. Select **Save JSON** before changing any settings. The export contains the browser and device strings, which you can remove before sharing it.

The book includes file links to this tool and to the screening room when those files exist beside it at build time. They are optional. Re-run `python3 -B tools/kit/books.py "$KIT"` after creating the companion files if you want those links.

## Compare the endings

The private book includes **What came home**. Each pair shows the same simulation tick at the pier. Both buttons and the left and right arrows switch between the original 960 × 540 browser images. The chapter clock is separate from the timecode of the gameplay film. [The flight test](../../docs/FLIGHT-TEST.md#what-came-home) explains how to regenerate the nine saved entrances and ten return flights.

The smaller photo set and its selection record ship under `media/shore/`. To make a separate copy from the verification ZIP, set `RETURNS` to the extracted `Verification/Runs/returns` folder. Python 3.11, Pillow and NumPy are sufficient. Run these commands in the source root.

```sh
python3 -B tools/kit/matched.py "$RETURNS"
python3 -B tools/kit/collect-shore.py "$RETURNS" --dest artifacts/shore
diff -qr media/shore artifacts/shore
```

`matched.py` refreshes the local measurement file. Work on a copy of the extracted material if you want to preserve its original checksum. To collect new images from another renderer, use a fresh flight directory. The script checks each image against its own run. A different browser, driver or JPEG encoder can produce different bytes.

## Read back a delivery

`Verify.py` in the private edition is a copy of [verify.py](verify.py). It only needs Python 3.10 or later. Pass a ZIP directly, or point it to the folder with the manifest. From the distribution folder, for example, use the following commands for the archives you have.

```sh
python3 Verify.py NULL-DIVINITY-Player-Kit.zip
python3 Verify.py NULL-DIVINITY-Verification.zip
python3 Verify.py NULL-DIVINITY-Complete.zip
```

The check reads file contents and compares them with SHA-256 lists. It also tests recorded outcomes against the original logs, captures, command timings and save data in the verification package. For a complete edition it checks the embedded source ZIP file by file, the web ZIP against the production manifest, the original build, the films and the ten PNGs. A standalone web ZIP has no embedded manifest. Compare its unpacked contents against `release.sha256` in the source tree. The [build guide](../../BUILD-PROVENANCE.md) explains how to repeat the tests. A checksum establishes consistency within a copy. Establish the origin of the download separately.
