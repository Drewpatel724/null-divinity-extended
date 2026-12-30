# Passage

> **Earlier edition.** These are historical production notes. Some instructions use recordings, packaging layouts or artifacts from that edition. To build EXTENDED, see [Build provenance](../../../BUILD-PROVENANCE.md) and [Capture and edit](../../../TRAILER.md).

`Logbook.html` is a single offline chart of the uncut campaign. It works without the film. If you have the original `Passage.mp4`, put it beside the page before opening it or choose or drop it while the log is open. The page uses the browser’s own video decoder and keeps the file local. The video and chart share one playback position. The map view retains movie audio and has a mute control.

Each number around the dial opens a chapter. The arrow points along the pilot’s gaze. Drag to orbit the path. Tap the path to pause at the nearest projected sample. If two stretches overlap, turn the chart to separate them. Keyboard arrows rotate a focused chart. Elsewhere, left and right step through the recording. Use the chapter selector on small displays.

The **Flight data** panel jumps to an exact frame and exports the current chapter as CSV. A bookmark remembers a frame number in local browser storage. If storage is unavailable the page keeps the marks until the tab closes. It never reads or changes campaign saves. To open a particular moment directly, use `Logbook.html?frame=44797` or `Logbook.html?chapter=16`. Frame numbering starts at zero. Chapters start at one.

## Build

From the game repository, prepare the matching campaign records with the [marathon runner](../marathon.md). Set `OUT` to the directory containing `campaign/`, `WEB_OUTPUT` to the web build and `D` to the edition directory.

```sh
OUT="$T/rushes" WEB_OUTPUT="$T/web" python3 -B tools/eclipse/passages/build.py "$D"
```

Only `Logbook.html` is written. Its local links expect `START-HERE.html`, `Screening-Room.html` and `NULL-DIVINITY-Penumbra.html` alongside it. The build reuses the existing fonts, notices and wordmark. No film is required. Regenerate the log after changing the game, pilot or campaign timing.

The build repeats each input and both 120 Hz simulation steps. It checks the resulting 66,913 samples against the marathon telemetry, the timed event stream at half-frame precision, the 126 phase entrances and the chapter ledger. It also validates all 115 annotated stops and the nine time loans. The original chapter WebVTT remains available for download from the page.

## Read the data

The embedded 38-byte records store local position and objective as 32-bit floats, three signed 16-bit gaze components, world time to 0.0001 seconds, speed to 0.01 m/s, action flags and rounded integrity. Loan clocks are stored only for their active intervals. CSV rows use the simulation’s local X, Y and Z axes. The action columns describe held controls. The title-to-play transition has already happened at frame zero.

The chart uses an orthographic projection. Its concentric rings sit midway between the highest and lowest local points. Faint verticals connect the flight to that plane. The objective trace omits large discontinuities. The map resets on chapter entrances and position jumps larger than four metres per frame. Within chapters that happens at six thresholds in A World in a Drop and The Archive of Dead Gods. The surrounding star field is decorative.

## Test

Choose a scratch directory outside the edition. The verifier creates a separate synthetic H.264 test pattern there with the correct frame count, rate and duration. It never needs a copy of the finished movie. A short invalid file tests recovery. The test uses FFmpeg and the project's installed Playwright dependency.

```sh
node tools/eclipse/passages/verify.mjs "$D" "$CHECK"
OFFLINE=1 node tools/eclipse/passages/verify.mjs "$D" "$CHECK"
```

The first command runs Chromium against a temporary loopback server with byte ranges. The second requires local Playwright WebKit with H.264 support and opens files directly with networking disabled. Both write reports and screenshots under `$CHECK`. The tests cover all chapter entrances and event selections with and without a movie, the readouts, native scrubbing, the last frame, both file-loading methods, 13 viewport widths, keyboard and touch actions, bookmarks and CSV export.

Timing and aspect checks cannot establish which footage a local MP4 contains. Pair this log with the original uninterrupted 60 fps recording. For the finished film use the [separate picture and audio verifier](../verify-film.py).

For a second pass with recorded gameplay, set `CAMPAIGN_MOVIE` to the full path to `Passage.mp4` for the same two commands. Use a fresh scratch folder on a filesystem that supports symbolic links. The results go into `campaign/web` or `campaign/disk`. The test pattern uses separate `reference` folders. The verifier never writes through the movie link.
