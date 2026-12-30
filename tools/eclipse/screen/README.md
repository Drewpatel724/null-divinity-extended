# Local screening room

> **Earlier edition.** These are historical production notes. Some instructions use recordings, packaging layouts or artifacts from that edition. To build EXTENDED, see [Build provenance](../../../BUILD-PROVENANCE.md) and [Capture and edit](../../../TRAILER.md).

Open `Screening-Room.html` beside the four finished MP4 files. The page contains its own scripts, styles, fonts, captions, transcript, stills and flight readings. It requests only the selected movie. Browser-native controls and fullscreen remain available.

## Build the handoff

Run these commands from the game repository root. Set `D` to the extracted edition directory, `T` to the production working directory and `CHECK` to a separate scratch directory for test results.

```sh
OUT="$T/rushes" WEB_OUTPUT="$T/web" python3 tools/eclipse/screen/build.py "$D"
node tools/eclipse/screen/verify.mjs "$D" "$CHECK"
```

The Python build needs Python 3.10 or newer, FFprobe and FFmpeg with a WebP encoder. It reuses the edition fonts, notices and wordmark from the web build. It reads the six WebVTT tracks in `tools/eclipse/captions`, both JSON records in each flight directory, and these four local files.

| Movie in the edition directory | Flight directory | Frames |
| --- | --- | ---: |
| Penumbra-1080p60.mp4 | reveal | 5,400 |
| Penumbra-4K60.mp4 | reveal | 5,400 |
| All-Chapters.mp4 | cuts | 11,520 |
| Alcyone.mp4 | alcyone | 11,100 |

Each flight directory supplies `flight.json` and `telemetry.json`. The script checks film timing and dimensions, cue timing, the edit lists and every shared frame’s readings. It extracts each thumbnail from the corresponding MP4. A smaller encoding of the stills is used if needed to keep the complete HTML below 3,000,000 bytes. The only output in the edition directory is `Screening-Room.html`. Rebuild it after changing a movie, edit, reading or caption.

Alcyone follows the `mirrors` take for 185 seconds. The first 8,040 frames also appear in `transit`, the source of the rescue excerpts. The builder matches these frames across films and checks the clocks against the uninterrupted flight. The `glass` entries in each flight record supply the film frame, flight step, exposure time, blue mirror time and gold mirror time.

For a development rehearsal only, `--proxies` accepts smaller 16∶9 H.264 files named as above with the exact same frame counts and rate. The rehearsal page records the proxy dimensions. Generate a fresh page with the finished files for distribution.

## Verify playback

The default check runs installed Chromium against a temporary loopback server with byte-range support. Set `CHROME` if the executable is elsewhere. With a locally installed Playwright WebKit build and an H.264 decoder, run an additional direct-disk check.

```sh
OFFLINE=1 node tools/eclipse/screen/verify.mjs "$D" "$CHECK"
```

Both checks use the project's installed Node dependencies. The second opens a file URL with networking disabled. Reports and screenshots go under `$CHECK/web` and `$CHECK/disk`. The offline test also creates an isolated copy of the HTML without movies there to exercise all four file errors.

A successful run verifies 106 shot or section selections, 57 chapter markers, both resolutions of the trailer, all caption cues, transcript links, the two clocks in stasis, both signal arrivals, the mirror readings through reversal and alignment, frame matching, keyboard and touch controls, responsive layout and fallback messages. The test verifies seeking and state synchronisation. Playback throughput at 4K depends on the device and decoder.

## Links and time

- `Screening-Room.html` opens the 1080p trailer. Add `?film=reveal&quality=4k` for the UHD copy.
- `Screening-Room.html?film=cuts&shot=18` opens the wave in the all-chapters edit.
- `Screening-Room.html?film=alcyone&frame=4650` opens the frozen split in the uninterrupted rescue.
- `Screening-Room.html?film=alcyone&frame=10280` shows the blue clock advancing while the gold clock and the world stand still.

Shot numbers start at one. Frames start at zero and run at 60 per second. The comparison controls identify the take and original source frame, so a cut can change film time without changing the event. When no exact counterpart exists that comparison is disabled.

Chapters 16–20 and the optional Penumbra flight have direct playable previews. Earlier entries open the campaign. All other edition navigation returns through `START-HERE.html`.
