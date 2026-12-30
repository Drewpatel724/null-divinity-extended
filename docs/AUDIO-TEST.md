# Live Web Audio check

> **Production archive · The Second Hand · 2.0 series**  
> Package names, test results and films in these notes belong to that milestone. [Current edition](../README.md) · [Flight manual](../GAMEPLAY.md) · [Verification](../TESTING.md)

Use an existing local diagnostic build served over HTTP. Run from the project root with Chromium, Playwright Core and the game dependencies installed. The script uses the common browser launcher. It leaves the served files alone.

```sh
LP_NUM_THREADS=2 TEST_URL=http://127.0.0.1:4173/ \
  OUT=/tmp/null-divinity-audio node tools/audio-check.mjs
```

The full test takes roughly seven minutes. Set `QUICK=1` to run just the opening, preview, cache and pause checks. Both modes write `report.json` to `OUT`, which defaults to `/tmp/null-divinity-audio`. A failed check exits nonzero. The launcher accepts `CHROME` and `ANGLE`.

A clean Chromium page begins without an AudioContext. A trusted Enter press activates the suit. The test follows the game's HTTP responses into Chromium's decoder and tracks each decoded AudioBuffer by identity. It observes the actual sources, filters, delay taps, stereo panners, scheduled starts and compressor output. Weak maps let obsolete recordings and ended sources be collected. The test saves aggregate numbers only.

The opening check verifies that the spoken warning starts and measures M mute, M unmute and pause. A deliberately delayed Ocean response arrives after switching to Eater. A late recording must never take over or stay in the cache. Returning to the paused flight must restore its room response and suit pressure. A second preview interrupts the opening stasis. Returning must recover the 380 Hz music cutoff and 0.165 gain without replaying the freeze sound. The five direct preview launches must each play the correct loop.

| Chapter | HTTP score | Area |
| --- | --- | --- |
| The Second Hand | spring | 7 |
| The Ocean Above | strata | 8 |
| The Archive of Dead Gods | ledger | 9 |
| The Eater of Light | heart | 10 |
| The First Morning | east | 11 |

The full run starts from The Second Hand preview and follows the ordinary pilot through all five chapters to the mortal sunrise. Chromium's running AudioContext sets the pace. Each 1/60-second simulation tick dispatches its actual cues. The diagnostic build skips per-frame graphics work during this check. For rendered chapter samples and save compatibility, use the [campaign check](FLIGHT-TEST.md).

The report records the two-score prefetch ceiling at crossings and single-score residency during steady play. Outgoing loops must overlap the incoming loops and retire after fading. It also checks water immersion, the archive return level, gill attenuation, stasis, both pan directions, sweep automation, rear filtering, travel time, Doppler shift, the delayed impact reflection and the dawn cue. The measured memory figure covers PCM stored in the clip cache. The browser can separately retain an outgoing crossfade, decoded temporary buffers and two short suit loops.

Level arrays list left output, right output and the music bus in that order. Peak and RMS values are linear. The two output probes branch after the compressor. The music probe is upstream of the stasis filter and speech ducking. The analyser reads 2,048-sample windows during playback. Overlapping windows and gaps are possible. `maxQuietWindows` counts consecutive windows with both output peaks at or below 0.00001. Room and hull filter extrema exclude the first 0.95 seconds of each chapter to let reflections from the previous space decay.

These checks detect missing channels, non-finite samples, sampled output above full scale and mute leakage. They cannot establish exact integrated loudness, intersample peaks, perceived quality, hardware latency or speaker balance. `maxTimingError` compares a spatial source's scheduled start with the expected propagation delay from its simulation cue, in seconds. `maxLag` measures how much simulated time a browser callback had to process to catch up with Web Audio.

The separate fast simulation tests cover preview routing, resuming continuous telemetry, the physical medium boundaries, direction under headset rotation and a two-way water crossing at 20 and 60 Hz.

```sh
./node_modules/.bin/tsx --test tests/audio-verification.test.ts
```
