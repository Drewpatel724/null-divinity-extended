# The second arc · Gameplay reveal

[Get the film](https://github.com/Drewpatel724/null-divinity-extended/releases/tag/v3.0.0) · [Launch the first scene](https://null-divinity-extended.vercel.app/?preview=penumbra) · [Edit decisions](tools/eclipse/extended.json) · [Full game controls](GAMEPLAY.md)

A wave of light takes two paths around the hole. The next wave is a child’s hand. The shot after that shows what you can do with the time between the two.

The reveal has **26 shots and 5,160 displayed frames in 86 seconds**. The five new chapters and Penumbra occupy **77.7 seconds**. Four short passages from the original journey put the continuation in context. The lens, transitions inside portals, spray, slow motion, reflections and hands come from the game. There are no interpolated frames, detached camera paths, title overlays or imported cinematics. The film uses cuts between flights. The still of Aster leaving is one possible outcome.

## What to look for

| Time | On screen | Player action |
| --- | --- | --- |
| 00:00.0 | The disk develops a second arc | Send a pulse and read the time of flight. |
| 00:03.5 | Aster’s window, the mill | Freeze the port, answer the child, loan a clock. |
| 00:10.6 | Vesper, Armada, Exodus | Shift era, release a captured projectile, dive beside the fleet. |
| 00:16.6 | The glass kite and submerged city | Cross the surface and fly past a living eye. |
| 00:25.5 | A breaking crest | Stop the wave, reverse it, let it fall again, reach the calf. |
| 00:35.2 | The Archive | Cross an aperture, approach Aster and close the mechanism. |
| 00:44.7 | The Eater | In one eight-second take, throw a shard around a moving moon and chase its impact to the gill. |
| 00:55.7 | Inside the animal | Pass the brood, sever a tether. |
| 01:00.9 | The Custodian | Return a volley. |
| 01:03.2 | Penumbra | Ride the rings, watch the clocks and split the seed. |
| 01:12.5 | The escaping fragment and Alcyone’s glass | Open a sail in the Future. Restore one of two delayed memories. |
| 01:19.3 | The pier | Take the gift and watch the departure. |

## How we shot it

The [recorder](tools/eclipse/record.ts) ran a local instrumented build of the expansion’s finished Optics gameplay. The launch interface and production analytics were developed separately. The release uses the same gameplay art and simulation. A deterministic [operator](tools/eclipse/takes.ts) starts from canonical campaign entrances or preview states. The expansion pilot starts with successful rescue flags. The operator issues game controls. This is a directed playthrough with the HUD hidden, not a live speedrun.

- The world advances twice at 1/120 s per displayed frame. Mouse deltas are [split across those steps](tools/eclipse/shutter.ts). The camera stays in the suit. The preflight [replays inputs and checks turn rates](tools/eclipse/check.ts), accounting for the Archive’s change of basis. Maximum adjacent direction change inside any take was 0.972° at the reported precision. Hard cuts are excluded.
- Each take gets nine warm-up draws. The mirror shot also visits the original recording window so the game has a memory to replay. The default capture reads one actual WebGL canvas per frame, with no extra exposure blend. Every frame is checked for WebGL context loss, errors and flat colour. The recorder compares entrance, selected still and exit states with the rehearsal.
- Capture used Chromium on Linux, ANGLE and Mesa llvmpipe at **3840 × 2160** with Cinematic detail. Software rendering can take seconds per frame. The output cadence says nothing about live performance. [Runtime measurements](PERFORMANCE.md)
- The same timeline records **338 sound events** and **624 receiver samples**, including boundary and reset records. The [browser audio pass](tools/eclipse/foley.mjs) replays the suit graph into a stereo OfflineAudioContext. The trailer omits dialogue. An [edit of seven in-game recordings](tools/eclipse/score.py) carries across cuts. The wave’s reversal, the split and the last gift determine the musical edits. The mix has 4,128,000 samples per channel at 48 kHz, exactly 800 per displayed frame. The 24-bit mix before AAC measured −14.9 LUFS integrated and −1.8 dBTP. The shorter edits have independent cue replays and mixes.
- The 4K master joins the native H.264 takes without another picture encode. The [delivery script](tools/eclipse/extended-release.py) makes a 1080p60 review copy, two 60 fps shorts, and a 1080p30 upload copy for the [X web limits](https://help.x.com/en/using-x/x-videos). That version selects alternate source frames. Every cut is on an even frame. Five silent clips repeat with a cut at the loop boundary.

## Reproduce the edit

The game builds without these optional tools. For the film use Linux, matching Chromium, Python 3.11+, Python Playwright, NumPy, SciPy, FFmpeg with libx264 and ebur128 and ffprobe. Install Node packages with `npm ci`. Run `npm run dev` on loopback port 4173 in another terminal. Use an empty artifacts directory. Do not expose the instrumented server.

```sh
node --import tsx tools/eclipse/check.ts cuts reveal alcyone extended extended-highlights extended-teaser
node tools/eclipse/stage.mjs artifacts/stage extended
(
  cd artifacts/stage
  for i in $(seq 1 26)
  do
    python3 render.py film --edit extended --shots "$i" --width 3840 --software --prime 9 \
      --threads 3 --preset faster --crf 16 --peak-mbps 70 --out ../negative
  done
)
for cut in extended extended-highlights extended-teaser
do
  d="artifacts/eclipse/$cut"
  node tools/eclipse/foley.mjs "$d/flight.json" "$d/suit.wav"
  python3 tools/eclipse/score.py "$d"
done
for job in audit master web highlights teaser loops x
do
  python3 tools/eclipse/extended-release.py "$job"
done
python3 tools/eclipse/verify-film.py artifacts/movies/EXTENDED-4K60.mp4 \
  tools/eclipse/extended.json --width 3840 --out artifacts/movies/inspection.json
```

Set `CHROME` for a nondefault Chromium path in the Node audio pass and use `--browser` for Python. The capture can be split at shot boundaries. On this build, the browser process used the recorder’s direct mode. The script also supports a Playwright-controlled browser. The same inputs and timings should reproduce the cut. Shader precision, drivers, audio decoding and encoder versions can change pixels and compressed bytes. A different edit needs its own checked timings and score.

[Full edit](tools/eclipse/extended.json) · [30-second edit](tools/eclipse/extended-highlights.json) · [15-second edit](tools/eclipse/extended-teaser.json) · [Media permissions](MEDIA.md)
