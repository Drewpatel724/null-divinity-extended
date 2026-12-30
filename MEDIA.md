# Media, credits and scope of permissions

The [MIT license](LICENSE) applies to the project's original code and accompanying written documentation, including my creative prompts, to the extent I control those rights. It does not cover the media folders, brand marks, referenced works or third-party components.

## Game assets and presentation media

For project assets in `assets/`, `media/` and `art/`, the project contributors grant permission, to the extent they hold the rights, to copy, adapt and redistribute those files as part of this game, its forks and remixes, and to use the images and gameplay footage to demonstrate or discuss the project. Keep this notice with redistributions and credit NULL//DIVINITY. Standalone distribution of the music, voices or effects as a sample library requires separate permission. The title and marks identify this project. No right to suggest endorsement is granted.

- The models, materials, hand articulation and effects are built in code. The [star field generator](tools/firmament.cpp) produces the distant sky. The supplied WebP is the build input. The three `molt-*.webp` files are responsive stills from the game's renderer. The [capture utility](tools/curtain.mjs) shows the process.
- The 19 MP3 files are the game's mastered score, voice and effects assets. The project used generated audio from OpenAI's Sound tool as well as [procedural sound](src/chime.ts). The game plays the bundled files locally. No voice or audio API is called during play.
- The cover uses the game's own title drawing and opening scene. The stills and silent animated excerpt are from the gameplay reveal. The [development account](HOW_IT_WAS_BUILT.md) describes how the footage was captured.

## The Second Hand

Five new instrumental recordings were made with OpenAI Sound. The [score briefs](tools/score-briefs.json) retain the original directions, durations, seeds and section notes where supplied. The [loop preparation](tools/score.py) overlap-fades new WAV recordings into the downloadable masters. Those source sessions are unnecessary to play or build the game. Only the finished project assets are included.

| Score file | Chapter | Decoded loop in seconds |
| --- | --- | ---: |
| spring.mp3 | The Second Hand | 48.79 |
| strata.mp3 | The Ocean Above | 94.36 |
| ledger.mp3 | The Archive of Dead Gods | 85.07 |
| heart.mp3 | The Eater of Light | 101.20 |
| east.mp3 | The First Morning | 77.67 |

The earlier Second Hand film uses game sound events and these recordings. Its caption and chapter files accompany the [camera and edit record](docs/REVEAL.md). The stills in `media/second-hand-*.jpg` are smaller references from that capture. No generated movie or external game footage substitutes for the engine.

The original Nautilus counterweight is included as [a Blender scene](art/Nautilus.blend), [an eight-material GLB](art/Nautilus.glb) and a packed in-game mesh. The [generator](tools/voyager/nautilus.py) authors both detail levels. The web build adds animated material response, baked visibility and case lighting. The editable references are project media. The [GPU bake sources](tools/voyager/) also generate the water, spray and atmospheric lookup assets.

## EXTENDED

The current [reveal](TRAILER.md), gameplay photographs and short silent demonstrations are recordings from this project. The README uses two animated WebP excerpts of the new 4K takes, reduced to 512 × 288 and sampled at 20 fps. The card and hero are two crops of one Penumbra frame. These demonstration materials follow the game media terms above.

The project includes all 18 unchanged assets from the first public release. Its [release comparison](VERIFIED-STATISTICS.md) inventories the additions alongside the [optics report](docs/PENUMBRA-GPU.md). The air, spray, refraction and swell textures are numerical fields. Plasma and two distant shoreline layers are precomputed visual inputs. The three small Aster and Alcyone tables hold surface visibility. The other two tables hold returning energy and transit delays. Their source generators live in [voyager](tools/voyager/) and [eclipse](tools/eclipse/). The compressed Blender scene retains both original editable levels. The exchange file contains its single exported mesh. Clearing inactive file-browser and output paths in the editable scene leaves vertex positions, polygon topology, material assignments and transforms unchanged.

The five additional tracks above came from project-directed Sound generations. The original game, the creative prompts and the scene sources supplied the provenance for this edition. This repository does not claim exclusivity in generated material or permission to extract a standalone soundtrack. NASA reference links in the development notes point to research material. No NASA photograph, commercial movie frame, external game model, broadcast audio or reference artwork is included as a game asset. No rights in those external works are conveyed.

## Runtime components

| Component | Version | License |
| --- | --- | --- |
| Three.js | 0.180.0 | MIT |
| Space Grotesk through Fontsource | 6.0.0 | SIL Open Font License 1.1 |
| Oxanium through Fontsource | 6.0.0 | SIL Open Font License 1.1 |
| IBM Plex Mono through Fontsource | 6.0.0 | SIL Open Font License 1.1, reserved name Plex |
| @vercel/analytics | 2.0.1 | MIT |
| @vercel/functions | 4.0.9 | Apache-2.0 |
| @vercel/blob | 3.0.1 | Apache-2.0 |

The [full notices](THIRD-PARTY-NOTICES.txt) travel with the static site and are embedded in the portable HTML. The build reads them from the installed packages. Keep them with redistributed builds. Respect reserved font names if modifying font files. Development dependencies are described in [package-lock.json](package-lock.json) and retain their individual licenses.
