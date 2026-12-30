# Kerr Observatory

> **Earlier edition.** These are historical production notes. Some instructions use recordings, packaging layouts or artifacts from that edition. To build EXTENDED, see [Build provenance](../../../BUILD-PROVENANCE.md) and [Capture and edit](../../../TRAILER.md).

Open `Observatory.html` from the extracted edition. The seven experiments run inline with the game’s photon solver, Canvas 2D and embedded fonts. The map plots coordinate positions. Its rotation changes only the viewing direction. No game camera or save data is involved.

Choose **07 Twins** or open `Observatory.html#twins`. The clock starts at the returning blue ray’s second disk entry. Select **A north** and **B north** to compare the two earlier entries. Choose **Fit** to see both complete paths, then **Fire both** to replay. **Inspect the numbers** includes the constants of motion and CSV export. The CSV adds a time-ordered sample for each detected disk entry, marked `north` or `south` in the last column.

The paired launches in Twins, Escape edge and Probe the edge have a 192 map second budget. An edited launch uses the ordinary 96 second budget. Both stop at 2,048 samples. A limit leaves the final outcome open. The game records at most two disk entries per ray. Map time marks the crossing itself, before an observer sees its light.

## Reproduce

Run from the repository root with the installed Node dependencies and an existing web build. Set `T` to the production directory, `D` to the edition and `CHECK` to a scratch directory.

```sh
node_modules/.bin/tsx tools/eclipse/observatory/check.ts
WEB_OUTPUT="$T/web" node tools/eclipse/observatory/build.mjs "$D"
FILE=webkit node tools/eclipse/observatory/verify.mjs "$D/Observatory.html" "$CHECK/observatory"
```

The solver check replays the first 144 frames of `tools/eclipse/fan.ts` with two simulation steps per frame. It compares every knot and all disk entries with the emitted sextant pair. It also checks the Last Orbit arrivals against independent reference values and tests the analytic capture boundary at 56 sources.

The UI check needs Chromium and Playwright WebKit. Set `CHROME` and `WEBKIT` for alternate executable paths. Both run offline. Engines listed in `FILE` open the document directly. Others load the same bytes with Playwright’s `setContent`. Results and screenshots go to the scratch directory.
