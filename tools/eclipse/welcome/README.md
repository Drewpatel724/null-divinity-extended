# Offline start page

> **Earlier edition.** These are historical production notes. Some instructions use recordings, packaging layouts or artifacts from that edition. To build EXTENDED, see [Build provenance](../../../BUILD-PROVENANCE.md) and [Capture and edit](../../../TRAILER.md).

Open `START-HERE.html` in the extracted edition. The page includes its own fonts, artwork, controls and gallery. The links open local files relative to the page. Select **View stills** to browse by swipe, arrow key or button. Select **Full size** to open the original JPEG.

The **Changes** link and **Before and after** panel open `Changes.html` for paired images and stereo comparisons. Select **Light age** to open the separate `Light-Age.mp4` film. In the game, open **Fly Penumbra** and press E or tap the diamond before flying toward the receiver to try the sweep.

## Rebuild

Run from the repository root. Set `D` to the edition folder, `T` to the production working directory and `CHECK` to a separate folder for verification. The builder uses Python 3.10 or later and FFmpeg with WebP support. It obtains the fonts, notices and title mark from the web build.

```sh
WEB_OUTPUT="$T/web" python3 tools/eclipse/welcome/build.py "$D"
node tools/eclipse/welcome/verify.mjs "$D" "$CHECK/welcome"
```

The builder writes only `START-HERE.html`. It reads `Stills/01.jpg` through `Stills/10.jpg` in order. Use the Aster greeting with sealed visors for the lead, then the ocean, Archive, Eater, black hole, sails, frozen split, paired mirrors, paper bird and morning. Rebuild after replacing the stills or adding or removing the optional `Passage.mp4`.

For the revised edition, build [the comparison page](../compare/README.md) first. The builder reads the matching split frames and light sweep from that page for the two previews. It includes the film links when `Light-Age.mp4` is present or has been reserved in the comparison page. Place the film beside both pages before verifying. The original edition without `Changes.html` still builds without these links.

Run the verifier after assembling the full edition. It checks the local links, seven game launch URLs, all ten stills, the comparison and sweep previews, keyboard focus, touch controls, short landscape screens and the version without JavaScript. It checks that movie files exist without playing them. Use the Screening Room verifier for its films and verify the standalone sweep separately.

The default test uses Chromium with network access disabled. With Playwright WebKit installed, add a direct file URL test.

```sh
OFFLINE=1 node tools/eclipse/welcome/verify.mjs "$D" "$CHECK/welcome"
```

Reports and screenshots go in `$CHECK/welcome/web` and `$CHECK/welcome/disk`.
