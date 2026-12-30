# Inside Penumbra

> **Earlier edition.** These are historical production notes. Some instructions use recordings, packaging layouts or artifacts from that edition. To build EXTENDED, see [Build provenance](../../../BUILD-PROVENANCE.md) and [Capture and edit](../../../TRAILER.md).

`Changes.html` is an offline comparison of actual game frames and suit effects.
The viewer keeps the original JPEGs, three stereo excerpts, player, typefaces,
wordmark and attribution in one file. The optional **Watch the sweep** link opens
the neighboring `Light-Age.mp4` only when selected. No web server is needed.

## Compile

From the repository root, supply a capture directory, an output directory and a
built game directory containing `index.html`, the WOFF2 files and
`THIRD-PARTY-NOTICES.txt`. Use Python 3.10+, FFprobe and FFmpeg with libmp3lame.

```sh
python3 -B tools/eclipse/compare/build.py "$CAPTURES" "$EDITION" --web "$WEB"
```

The output is always `$EDITION/Changes.html`. Repeating that command with the
same inputs and FFmpeg version regenerates the page. The builder automatically
links the movie when present. Use `--film` to reserve that relative link during
the render, then place the MP4 beside the page before distribution. Omit it
for a standalone copy without the movie. Without `--web`, the builder uses
`WEB_OUTPUT` or the repository's `dist`.

### Inputs

Each scene folder contains its JPEGs and one scout `*-frames.json` sidecar.
The builder compares source dimensions, step, phase, recorded position and
view direction, including the rounded precision of those records. It rejects
unmatched frames and identical pairs. Position alone cannot verify alignment.
Each original JPEG carries its SHA-256 digest into the page. No masking, color
grading, image resizing or re-encoding is baked into either side.

| Folders below the capture directory | JPEG stems | Role |
| --- | --- | --- |
| `window/before`, `final/window` | `3.08`, `4.67` | Aster’s canopy and the returned wave |
| `baseline/ocean`, `one/ocean`, `final/ocean` | `43` | City lighting |
| `baseline/penumbra`, `final/penumbra` | `1`, `46`, `69.32` | Disk, line load and separation |
| `one/penumbra` | `69.32` | Earlier lighting trial |
| `final/control`, `final/transit` | `6` | Same revision, with and without a single E press at step 3 |

In **Below the sea** and **The split**, the **First pass** option replaces the
left view with the earlier lighting trial from `one`. This option starts off
for every scene. A rehearsal build with `--draft` uses `one` and
`window/final` as the trial side and omits the sweep. Use a separate proof
directory for rehearsals.

The `suit` folder supplies `before.wav`, `after.wav` and `winch.wav`.
Each is exactly 576,000 stereo frames of signed 16-bit PCM at 48 kHz. The
recordings already contain the three four-second excerpts with 25 ms fades
described in `sound-comparison.txt`. The page uses the original levels and
computes the two channel envelopes from the PCM in intervals of 800 samples.
All three MP3 decodes play against one Web Audio clock. Switching mixes ramps
the gains over 10 ms. Encoder padding can vary by browser. Playback stops at
12 seconds on that shared clock.

The compiler chooses the highest of 192, 160 and 128 kb/s stereo that fits the
7,000,000-byte budget. It can omit **Under tension** if larger source images
still exceed the limit. It fails if the remaining six pairs exceed the budget.
Keep the build report together with any exported verification results.

## Use

- Drag the line to compare, or tap the frame to switch sides. The view buttons
  also work without dragging. Use the arrow keys over the viewer to adjust
  the divider, Home and End for the two sides, and brackets to change scenes.
- **Fit** shows the full frame. **100%** maps source pixels to CSS pixels.
  **200%** centers on a detail. Drag away from the divider or press Shift plus
  an arrow key to move both images together.
- Select **Cuff only** to hear the winch without the rest of the effects.
  The three excerpt buttons jump within the same 12 seconds.
- Expand **How the comparisons work** for frame metadata and the audio method.
  Sample draw and triangle counts are descriptive. They are unsuitable for
  estimating performance.

## Verify

Use the repository’s Playwright installation and place screenshots and reports
in a scratch directory. The default test uses Chromium with local file bytes
served through Playwright. The second opens the file directly in an installed
Playwright WebKit browser. Both run offline and reject unexpected requests.

```sh
node tools/eclipse/compare/verify.mjs "$EDITION" "$SCRATCH"
OFFLINE=1 node tools/eclipse/compare/verify.mjs "$EDITION" "$SCRATCH"
```

The checks cover embedded frame hashes, image alignment and dimensions, touch,
keyboard, pointer input, view changes, pan bounds, earlier passes, 320–1440 px
layouts, stereo decoding, seek, switching, pause, end and replay. The scripts
record a local movie link when present. Verify the companion MP4 separately.
