# The full crossing

One trip from the title through all twenty chapters. The pilot uses the game's ordinary controls. It takes 66,913 frames at 60 Hz, or 18 minutes 35.2167 seconds. Frame zero follows the first input. The last frame is 66,912. The pilot stays another four seconds once The First Morning completes. Penumbra remains a separate flight.

## Prepare the stage

From the project root, use the same instrumented build for all passes. With a current Eclipse stage and matching test build, only the last command is needed.

```sh
export OUT=artifacts/eclipse TEST_OUTPUT=test-web
node tools/build.mjs --test
node --import tsx tools/eclipse/check.ts
node tools/eclipse/stage.mjs artifacts/stage
node tools/eclipse/marathon-stage.mjs artifacts/stage "$OUT"
```

The last step runs both the expedition and the film rehearsal. It writes the expected telemetry, chapter starts, phase changes, poses and sound events under `$OUT/campaign`, including a WebVTT chapter track. The stage gets a separate browser driver, the comparison data and a Python runner. The retail game stays unchanged.

## Measure the flight

The stage needs Python 3 and Chromium. Only recording requires FFmpeg and FFprobe. The server listens on loopback and each run gets a clean browser profile. Use separate output folders. Set `--browser` for a specific executable. Use `--software` only for local functional checks. The default rejects a software renderer.

```sh
cd artifacts/stage
python3 marathon.py audit --out proof
python3 marathon.py soak --pace queue --require-timer --limit 240 --out probe
python3 marathon.py soak --pace raf --out paced
python3 marathon.py soak --pace queue --out throughput
```

- **Audit** runs every input, both 120 Hz physics steps and the normal event dispatcher. It skips campaign draws. It checks simulation and storage.
- **Paced** requests a draw on each animation callback. The wall intervals include the browser's scheduler. The display can cap this rate. A slow frame stretches wall time while simulation time stays fixed.
- **Queue** submits in batches of four frames with bounded GPU fences and no display wait. Read this as throughput. Batch intervals can alternate between very short and long. Neither soak mode reads back the framebuffer.
- **Film** copies each WebGL frame once with the HTML controls and HUD hidden. Both soak modes keep HUD updates enabled. Film throughput includes transport and compression. Use the other modes for rendering performance.

Each complete pass checks the held controls, clock, era, speed, loans, decisions and phase order against the rehearsals. It compares poses at phase changes, checks actual saves in browser storage, then reopens every entrance in a fresh game after timing ends. The expected outcome includes zero deaths, 2,048 families, the paper bird, all five carried decisions and the mortal ending. A prefix made with `--limit` reports partial coverage.

Use the same browser, driver, viewport and quality for comparisons. Keep the machine idle, record its power state and run the same pass several times. Compare the median run and report the range. Defaults are fixed Cinematic quality at 1920 × 1080. Use `--quality auto` with paced mode for adaptive resolution. In a fresh process, the first appearance of each environment includes shader compilation. Keep those spikes visible.

`report.json` records the renderer, stage hashes, input proof, heap and resource samples, distributions per chapter, longest run above 20 ms, and the slowest intervals. The overall figures include startup inside the flight. A second summary excludes the first two seconds. Frame intervals exclude the terminal queue drain. Throughput includes that drain. The flight renderer must submit triangles every frame. The timing pass alone cannot diagnose an incorrect colour or a blank image.

`frames.csv.gz` retains the measurements per frame. The interval runs to the next submission, with the final drain in the last row. CPU covers input through draw submission. Render submission includes dispatch and HUD work. WebGL timer queries bracket only the draw call and its GPU commands. A negative GPU sample means unavailable, invalid or discarded during a disjoint interval. Inspect the query counts before comparing percentiles. If the device lacks the extension, omit `--require-timer` and report only measured wall and submission times.

## Preserve the sound

Serve the matching test build locally with `python3 -m http.server 4173 --bind 127.0.0.1 --directory test-web`. In another shell at the project root, render the ordinary score, speech and effects in one continuous Web Audio context.

```sh
dir=artifacts/eclipse/campaign
node tools/eclipse/foley.mjs "$dir/flight.json" "$dir/campaign.wav" --campaign
python3 tools/eclipse/marathon-audio.py "$dir/campaign.wav" "$dir/campaign.m4a" --fade 0.75
```

The WAV contains 53,530,400 stereo sample frames at 48 kHz. Audio scheduling runs ahead in twelve-second groups. No context reset or cut occurs between groups. The packaging step measures loudness, reduces gain only for peak headroom, encodes AAC at 256 kb/s and verifies the sample count. Omit `--fade` to leave the final level unchanged. Keep `campaign.audio.json` with the measurement report.

## Record a single take

In the stage directory, test a brief prefix before running the full flight. Supply the AAC file locally to mux it without re-encoding. Omit `--audio` for picture only.

```sh
python3 marathon.py film --limit 128 --audio ../eclipse/campaign/campaign.m4a --out sample
python3 marathon.py film --out archive --audio ../eclipse/campaign/campaign.m4a
python3 ../../tools/eclipse/verify-film.py archive/campaign.mp4 campaign.json --width 1920 --height 1080 --out archive/verification.json
```

The optional `--nvenc` uses FFmpeg's H.264 NVENC encoder. Test that option on the prefix too. The default uses libx264. The default 13 Mbit/s peak with a two-second buffer targets under 1.9 GB including sound. Confirm the resulting size. Use `--rate 0` for uncapped quality. Raw RGBA frames move through a local pipe without a frame sequence on disk. Allow space for the compressed movie.

The pilot and camera never restart. The renderer takes one sample per displayed frame with the game's temporal effects intact. There is no additional shutter pass. The encoder flips the bottom-up canvas and converts to limited-range Rec. 709. Verify the picture and timestamps independently. In a single uninterrupted shot the portal transitions, stasis flashes and era changes can trigger visual diagnostics. Compare those frames with the event list and chapter marks.
