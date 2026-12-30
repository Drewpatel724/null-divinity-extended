# The Second Hand · Gameplay reveal

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

**89.5 seconds · 5,370 frames · 24 shots · 1920 × 1080 · 60 frames per second**

A child lifts a hand in a crowd that cannot move. Eight enormous hands close around an eye. A clock leaves the pilot's wrist. The reveal uses those three gestures to connect the five chapters.

[Cut list](../tools/reveal/cuts.json) · [Pilot controls](../tools/reveal/flight.ts) · [Captions](../tools/reveal/second-hand.vtt) · [Chapter markers](../tools/reveal/chapters.vtt) · [Engineering report](ENGINEERING.md)

## Direction

| Start | Place | Edit |
| --- | --- | --- |
| 0.000 s | The Second Hand | Stop the world on frame 14. Stay in the window for the child's reply, turn with the wheel, then follow Aster as it clears the shock. |
| 10.350 s | The Ocean Above | Match the wheel to the planet. Drop beneath the surface, drift across occupied roofs, stop a breaker and redirect a current through an age shift. Give the nursery time to move. |
| 33.250 s | The Archive of Dead Gods | Pass through the watch case. Find the earlier pilot, reverse the gears and let the enclosing hands reveal the eye. |
| 52.150 s | The Eater of Light | Trade the eye for a living horizon. Sling a shard past the moon. Dive through the gill, hatch the brood, lend a heartbeat and cut the tether. |
| 76.300 s | The First Morning | Return to the launch and the same family. Let the bird rise. Hold on the sun for the final 445 frames. |

The master has no title card, replacement sky, generated video, optical-flow interpolation, free-camera insert or extra visual layer. It uses the game's first-person view with the optional HUD hidden. A scripted pilot steers, follows, aims and operates the same abilities as a player. Each chapter begins from its playable preview, with a successful prior history. The editor selects windows of those flights and cuts across travel time. The film cuts between these live excerpts. A rapid world-space rotation in shot 11 is the live portal transform. Stasis and the severed tether cause brief bright changes in the game.

The music is a new arrangement of the five original expansion recordings. The [Foley renderer](../tools/reveal/foley.mjs) replays recorded cues and state changes through the game's Web Audio graph. There are 276 event entries including continuous medium and pressure updates. The [mix](../tools/reveal/score.py) places clock transients above the first bars, opens up underwater, leaves room for the returning pair and tails into the shoreline. The English WebVTT file describes sounds and important images. Captions are optional and remain outside the movie.

## How the pictures were made

[check.ts](../tools/reveal/check.ts) advances the five flights in 1/60 s steps. It records position, aim, phase, age, mode, time owner and world time at the first, selected and last frames of every shot. It rejects respawns, invalid shot intervals and early exits. [stage.mjs](../tools/reveal/stage.mjs) stages an instrumented copy of the game with late-bound native assets. The recording page omits boot images, fonts and live sound because it reads the WebGL canvas directly and produces audio separately.

[record.ts](../tools/reveal/record.ts) advances ordinary actions, renders the preceding frames to establish history and reads back each RGBA frame. It checks chapter ownership, context health, GL errors and dynamic range. [render.py](../tools/reveal/render.py) rejects missing or misordered frames. FFmpeg flips the readback to display orientation, converts to BT.709 limited-range YUV 4:2:0 and encodes each take to H.264 at CRF 13. On Voyager, a long-lived capture context encountered GL error 1286. The accepted takes use complete validated segments, with a fresh headless Chromium process and direct loopback transfer for the later takes. No partial frame sequence entered the edit.

[finish.py](../tools/reveal/finish.py) declares each take's duration from its integer frame count, then remuxes without a second picture encode. This avoids drift from per-take millisecond rounding. The master uses a 60,000 tick-per-second video track and AAC stereo at 48 kHz. A 1280 × 720 review copy retains the identical audio stream and timing.

## Delivery checks

| Measurement | Master | Review copy |
| --- | ---: | ---: |
| Bytes | 459,785,199 | 95,359,026 |
| Video bit rate | 40.78 Mbit/s | 8.21 Mbit/s |
| Distinct 256 × 144 luminance signatures | 5,370 | 5,370 |
| Timing errors on the 60 Hz presentation grid | 0 | 0 |
| Correlation of encoded and raw mean luminance | 0.999962 | 0.999954 |
| Integrated loudness | −15.8 LUFS | −15.8 LUFS |
| True peak | −1.7 dBTP | −1.7 dBTP |

All 72 recorded gameplay samples agreed with the flight manifest. The smallest luminance correlation between an encoded master frame and its corresponding PNG across the 24 designated checks was 0.996778. Frame signatures test for exact repeats and blank images. They cannot measure how a particular player, display or network handles a 41 Mbit/s movie.

The ten delivered stills are unchanged 1920 × 1080 canvas PNGs from shots 1, 2, 6, 9, 11, 15, 16, 19, 22 and 24. They precede video compression. The [audit script](../tools/reveal/audit.py) reads the encoded movie and optionally compares the camera logs and original checks. The 67.6-second original reveal is archived separately, unchanged.

## Shot ledger

Timecode is minutes, seconds and frames at 60 Hz. Source frame numbers start at zero in each chapter. The bounds in this table are inclusive. The JSON uses an exclusive end.

| Take | Start | Action | Source frames | Seconds |
| ---: | --- | --- | ---: | ---: |
| 01 | 00:00:00 | The impossible wave | 76–387 | 5.20 |
| 02 | 00:05:12 | The escapement unwinds | 546–730 | 3.08 |
| 03 | 00:08:17 | Aster breaks free | 1274–1397 | 2.07 |
| 04 | 00:10:21 | Ocean from orbit | 132–273 | 2.37 |
| 05 | 00:12:43 | Breach the sea | 1064–1260 | 3.28 |
| 06 | 00:16:00 | Above the streets | 2863–3122 | 4.33 |
| 07 | 00:20:20 | Hold back the wall | 3720–3940 | 3.68 |
| 08 | 00:24:01 | Change the tide | 5000–5171 | 2.87 |
| 09 | 00:26:53 | Turn a river through time | 5313–5502 | 3.17 |
| 10 | 00:30:03 | Give the nursery a second chance | 5934–6125 | 3.20 |
| 11 | 00:33:15 | Inverted universe | 1083–1334 | 4.20 |
| 12 | 00:37:27 | The previous incarnation | 2169–2352 | 3.07 |
| 13 | 00:40:31 | The last watch | 3024–3263 | 4.00 |
| 14 | 00:44:31 | Backwards through the shelter | 4950–5129 | 3.00 |
| 15 | 00:47:31 | The seal opens | 6612–6889 | 4.63 |
| 16 | 00:52:09 | One living horizon | 58–234 | 2.95 |
| 17 | 00:55:06 | Draw the star | 909–1217 | 5.15 |
| 18 | 01:00:15 | Through the gill | 1586–1899 | 5.23 |
| 19 | 01:05:29 | Hatch the brood | 2580–2753 | 2.90 |
| 20 | 01:08:23 | Time for a heart | 3222–3471 | 4.17 |
| 21 | 01:12:33 | Sever the tether | 4260–4484 | 3.75 |
| 22 | 01:16:18 | A familiar face | 953–1131 | 2.98 |
| 23 | 01:19:17 | The last seconds | 1921–2088 | 2.80 |
| 24 | 01:22:05 | First light | 2535–2979 | 7.42 |

## Recreate the edit

The private studio edition includes `Studio/Audio.zip`. Its five source recordings, stereo Web Audio pass (`suit.wav`), 24-bit mix before encoding (`release.wav`), event list and mastering measurements let you check or repeat the mix without recording it again. The enclosed Read-me lists the commands. A rebuild of the game uses the 19 mastered assets in the source tree. The large uncompressed session files stay outside both player downloads.

Use Linux, the locked Node dependencies, Python 3, NumPy, SciPy, FFmpeg with libx264 and ffprobe. The browser audio pass uses the local test server from `npm run dev` and the executable selected by `CHROME`. Run the rest from a second shell in the repository. Use local storage with room for intermediate files.

```sh
npm run test:reveal
node tools/reveal/foley.mjs
python3 tools/reveal/score.py artifacts/edition
ffmpeg -v error -i artifacts/edition/release.wav -c:a aac -b:a 320k -ar 48000 artifacts/edition/reveal.m4a
node tools/reveal/stage.mjs artifacts/stage
cp tools/reveal/finish.py tools/voyager/screen.sh artifacts/edition/reveal.m4a artifacts/stage/
```

The staged directory is self-contained for capture. The screen helper can install the Python Playwright package and Chromium if missing. An installed Chromium can also be selected with `--browser`. Use an existing workstation with accelerated WebGL 2 and an appropriate NVIDIA driver for the same hardware path. No script rents hardware. The probe rejects a software fallback in hardware mode.

```sh
cd artifacts/stage
bash screen.sh probe
bash screen.sh bench --shots 1,2,7,14,18,22,24 --quality auto --steps 240 --warmup 35
bash screen.sh bench --shots 1,2,7,14,18,22,24 --quality cinematic --steps 240 --warmup 35
bash screen.sh film --direct --width 1920 --quality cinematic --crf 13 --out negative
python3 finish.py --directory negative --score reveal.m4a
python3 ../../tools/reveal/audit.py NULL-DIVINITY-The-Second-Hand.mp4 --flight ../edition/flight.json --captures negative/film-1-24-cinematic.json --stills negative --out integrity.json
```

A software capture requires `--software` and a working software GL implementation. Report any software timing separately. The recorded delivery used three completed batches. For that case pass all three recorder JSON files in edit order after `--captures`. Different drivers, codecs or browser versions may produce different bytes. The replay checks frame order and gameplay state independently of those variations.

## Screening the private edition

Open **Screening-Room.html** in the extracted complete edition. Select a shot to see its first frame and a note about the interaction. Use **K** to play or pause, **[** and **]** to jump between shots, **←** and **→** to pause and step, and **C** for descriptive English captions. The film itself is unchanged.

The [replay check](../tools/reveal/check.ts) writes a separate `telemetry.json` beside `flight.json`. There is one row per edited frame in presentation order. At 60 Hz the edit's zero-based frame number is the row index. Each row stores the post-step world clock, time mode, era, loan owner, speed, selected local clock and value, held-action bitmask and mortality. The header lists the bit order. A snapshot of a held action can miss a tap. The shot notes explain the surrounding actions.

The [viewer](../tools/kit/README.md#recreate-the-private-screening-room) follows the displayed frame's media timestamp on browsers that expose it. Elsewhere it uses the playback clock. Paused steps seek a quarter frame inside the selected interval to avoid rounding ambiguity. Browser decoding, physical refresh rate and seek precision can vary. Use the encoded frame audit above for presentation timestamps. The clock readings come from a replay of the game, independently checked against the recorded flight manifest. They are separate from the movie pixels.
