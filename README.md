<a href="https://null-divinity-extended.vercel.app/"><img width="100%" src="media/extended/hero.jpg" alt="A second cyan image of a light pulse curls over the accretion disk. The suit's hands and watch are visible in the foreground."></a>

# NULL//DIVINITY — EXTENDED

**[Play now](https://null-divinity-extended.vercel.app/)** · [Start at Chapter 16](https://null-divinity-extended.vercel.app/?chapter=16) · [Fly Penumbra](https://null-divinity-extended.vercel.app/?preview=penumbra) · [Watch the reveal and get the offline game](https://github.com/Drewpatel724/null-divinity-extended/releases/tag/v3.0.0)

At the end of NULL//DIVINITY, you could save 2,048 families. I wanted you to meet one.

Fly up to a ship called Aster. Stop the harbor clock. Through the glass, a child raises her hand.

**You can wave back.**

## Choose your starting point

| From the title screen | Key | Where you’ll start |
| --- | --- | --- |
| Begin campaign | **Enter** | Chapter 1 of the full 20-chapter story |
| Play extended | **Y** | Chapter 16, *The Second Hand*, immediately after the original ending |
| Fly Penumbra | **U** | A standalone rescue around a spinning black hole |
| Showcases | **O** | Six scenes you can explore without changing your campaign save |

<a href="https://null-divinity-extended.vercel.app/?preview=penumbra"><img width="49%" src="media/extended/arc.webp" alt="One pulse takes two routes around a rotating black hole in Penumbra."></a>
<a href="https://null-divinity-extended.vercel.app/?chapter=16"><img width="49%" src="media/extended/window.webp" alt="A parent and child appear behind the window of a moving launch in a frozen port."></a>

*Two excerpts from the [gameplay capture](TRAILER.md). The second path of light in Penumbra, and the second hand in the harbour.*

## Try this in the first minute

At the title press **Y** for **Play extended**. Look at Aster’s window. Press **F** when prompted and wait for the child’s hand to rise. Tap **E** to wave back. Now look out at the harbour. A mechanism still has to move to set that launch free.

**U** opens Penumbra. Send a pulse with **E**, then hold **I**. Watch the band cross the disk and listen to the watch. Hit **F** and the light stops mid-flight.

**Continue** appears once there’s another saved entrance. **Showcases** opens all six new starting points, even on the first visit. These flights use their own history and leave your campaign log alone. Saves stay on this site in this browser. A different domain has a separate log.

| Fly | Change the world | Suit |
| --- | --- | --- |
| WASD + mouse or arrows | **F** stasis · **R** reverse · **T** accelerate | **I** lift watch |
| Space / C rise and dive | **1 / 2 / 3** Past, Present, Future | **P** controls and graphics |
| **Shift** boost · **G** follow | **E** use · right mouse or **X** grip, release to throw | **L** fullscreen · **M** mute |
| **B** coast · **N / J** roll | Left mouse or **Z** fire | **V** HUD |

[Touch, controller, comfort settings and flight manual](GAMEPLAY.md) · [Privacy and measurement](ANALYTICS.md)

Use a recent browser with WebGL 2. For lower-end devices select **Performance**. The game contains flashing lights and rapid camera motion. **Reduced motion** is available. A keyboard, mouse and headphones make a good first flight. No installation, login, API key or remote GPU is needed.

## Beyond the original ending

| Direct flight | An experiment to try |
| --- | --- |
| [16 · The Second Hand](https://null-divinity-extended.vercel.app/?chapter=16) | Hold a shock front still and lend a clock to a winch. |
| [17 · The Ocean Above](https://null-divinity-extended.vercel.app/?chapter=17) | Make the flood run backwards, then divert two streams toward a basin. |
| [18 · The Archive of Dead Gods](https://null-divinity-extended.vercel.app/?chapter=18) | Go through a blue gate. Turn back and check what happened to your velocity. |
| [19 · The Eater of Light](https://null-divinity-extended.vercel.app/?chapter=19) | Use a moving moon to bend your shot. Follow it inside the animal. |
| [20 · The First Morning](https://null-divinity-extended.vercel.app/?chapter=20) | Make a choice on the pier. Stay for sunrise and test your watch. |
| [Independent flight · Penumbra](https://null-divinity-extended.vercel.app/?preview=penumbra) | Split a seed inside the ergosphere. Save the boat, then send the same gesture down two different paths through time. |

The [original](https://null-divinity.vercel.app/) runs through Chapter 15. This edition continues from that ending, brings the early rescues forward, revises the flight response and suit, and adds a separate rescue and an optional puzzle. The six showcase shortcuts are part of the game. [See what changed](WHATS-NEW.md) · [Version history](CHANGELOG.md) · [Original source](https://github.com/Drewpatel724/null-divinity)

## Under the glass

| Reproducible measure | Original | EXTENDED |
| --- | ---: | ---: |
| Numbered chapters | 15 | 20 |
| Playable settings, including independent flights | 8 | 13 |
| GLSL source files, including shared code | 105 | 152 |
| GLSL stage definitions, including distinct inline bodies | 171 | 235 |
| Bundled project assets before build | 18 | 36 |
| Individually steered evacuation skiffs | 2,048 | 2,048 |

[Measurement report and counting rules](VERIFIED-STATISTICS.md) · [Frame pacing and memory](PERFORMANCE.md) · [What we tested](TESTING.md)

The game is written in TypeScript. Three.js handles the scene and WebGL 2 resources. The simulation and renderer can run independently. The same flight and contact rules drive keyboard play, the automated pilots and the trailer. A browser can use an optional WebGPU calculation. Playback works without it.

- **[Time](PHYSICS.md)**. The suit gets its own time step. A signed world step, reversible histories and local exceptions let a player fly around a frozen harbour. The Ocean tracks water over 2,405 cells. The gill aiming aid and live projectile share a 180 Hz integrator.
- **[Light](RENDERING.md)**. The renderer combines procedural architecture, packed visibility fields, optical lookup tables and real-time effects. A delayed signal in Penumbra determines both an image on Alcyone’s glass and something you can hear.
- **[Consequence](ARCHITECTURE.md)**. A versioned entrance log carries the earlier passengers, the paper bird and five new decisions. The Archive can address 7,429 variations. Four are authored stops on the main path.
- **[Process](HOW_IT_WAS_BUILT.md)**. The creative brief, the changes that survived playtesting and the role of Astra 6.3 in Codex, Voyager, Blender and Sound. Read the [original and expansion prompts](PROMPTS.md) or follow the [build record](BUILD-PROVENANCE.md).

## Build and run

Use Node 24 and npm 11. Run from a clean checkout with the included lockfile.

```sh
git clone https://github.com/Drewpatel724/null-divinity-extended.git
cd null-divinity-extended
git checkout v3.0.0
npm ci
npm run check
npm test
npm run build
python3 -m http.server 3000 --directory dist --bind 127.0.0.1
```

Open [the local game](http://127.0.0.1:3000/). The static build works without any cloud integrations. The same build produces `NULL-DIVINITY.html` for offline play. For development, `npm run dev` builds the instrumented game and serves it on loopback port 4173. Restart that command to rebuild. Keep that build local.

```sh
npm run test:flight
npm run test:expansion
npm run test:choices
npm run test:cut
sha256sum --check release.sha256
```

[More checks and optional dependencies](TESTING.md) · [Source archive and build reproducibility](BUILD-PROVENANCE.md)

## Credits and rights

Created for [Astra Games](https://astra-games.ycombinator.com/). Original code and documentation are available under the [MIT license](LICENSE). See [media permissions and credits](MEDIA.md) for the artwork, audio, models and gameplay footage. Fonts and libraries retain their [own notices](THIRD-PARTY-NOTICES.txt).
