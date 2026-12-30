# Rebuilding NULL//DIVINITY — EXTENDED

**Release 3.0.0** · [Game](https://null-divinity-extended.vercel.app/) · [Tag and downloads](https://github.com/Drewpatel724/null-divinity-extended/releases/tag/v3.0.0) · [Checksums](release.sha256) · [Tests](TESTING.md)

## What this source represents

The public source starts from the completed Optics working edition, including The Second Hand, Penumbra and the later light-travel and surface work. It keeps the original game within that expanded story. The [public original](https://github.com/Drewpatel724/null-divinity/tree/3368693a49edcf8386f27e70ae2347b0f40f3f5b) is the reference for the comparison. It is independent of this checkout. A new release history avoids carrying working branches and production logs into the distribution.

The 3.0.0 release work covers the title and shortcuts, settings access, startup progress and recovery, sharing metadata, site configuration, opt-out and aggregate measurement, executable tests, documentation, presentation art and capture tooling. [What changed](WHATS-NEW.md) describes the larger difference from the public original. [Creative record](PROMPTS.md) preserves the available briefs. [How it was built](HOW_IT_WAS_BUILT.md) distinguishes requests from shipped behaviour.

## Clean build

Reference environment for file comparison is Linux x86-64, LF checkout, Node.js 24.22.3, npm 11.19.1. Python 3 is only needed for the optional local server. Install the packages in the lockfile without updating them. Do this in a clean checkout so an old hashed file cannot be left in the output.

```sh
git clone --branch v3.0.0 --depth 1 https://github.com/Drewpatel724/null-divinity-extended.git
cd null-divinity-extended
npm ci --no-audit --no-fund
npm run check
npm test
npm run build
sha256sum -c release.sha256
cmp THIRD-PARTY-NOTICES.txt dist/THIRD-PARTY-NOTICES.txt
python3 -m http.server 3000 --directory dist --bind 127.0.0.1
```

For a downloaded source archive, start inside its extracted root at the install step. With macOS, use `shasum -a 256 -c release.sha256` for the manifest. [Open the server](http://127.0.0.1:3000/) or open the built portable HTML without a server. The [continuous integration workflow](.github/workflows/verify.yml) checks builds and flight scenarios on Linux. Reproduction of the static build does not require a deployment, another checkout, Blender, raw recordings, a CUDA device, a training job, access credentials or a remote GPU session.

| Output | Files | Bytes on disk | Behaviour |
| --- | ---: | ---: | --- |
| `dist/` | 39 | 44,885,035 | HTTP build, includes licenses, privacy page and social image |
| `NULL-DIVINITY.html` | 1 | 57,779,111 | Embedded media, fonts, code and notices. Portable playback without telemetry. |

These are sums of file lengths. [Network and pacing measurements](PERFORMANCE.md) separate that footprint from what a first visit downloads. The optional host function is independent of these static files. The manifest includes only the 40 outputs above. It cannot authenticate its own contents. For provenance, compare the manifest with the one in the [release tag](https://github.com/Drewpatel724/null-divinity-extended/tree/v3.0.0).

## Packaging and hosting

- The [builder](tools/build.mjs) creates the title drawing, notices, responsive preloads and two ES2021 builds using the locked esbuild. GPU tables are binary imports. Fonts, sound and images have content-based names for the site. The standalone version embeds those bytes and retains the Pelagos wheel’s separate static culling variant.
- `npm run dev` creates a third build at `test-web/`. It exposes instrument hooks, can run a fixed clock and is for local development only. The web and portable releases omit these hooks. Neither built file is a runtime dependency of the other.
- A static host can serve the contents of `dist/` verbatim at its web root. On Vercel the [release configuration](vercel.json) specifies install, build, output, cache rules and request policy. [The function](api/flight.ts) sits outside the static root. Read [analytics and self-hosting](ANALYTICS.md) before enabling measurement on a new domain.
- Download the source or run this command from a checkout with Git history to make a ZIP from exactly the tag. It excludes ignored build outputs, credentials, untracked files and Git history. Archive bytes can vary with Git’s compression library. For a portable comparison, compare the extracted contents.

  ```sh
  git archive -9 --format=zip --prefix=NULL-DIVINITY-EXTENDED/ \
    --output=../NULL-DIVINITY-EXTENDED-Source-v3.0.0.zip v3.0.0
  ```

## What can be reconstructed

The 36 files in `assets/` are production inputs. [The inventory](docs/measurements/current.json) records their lengths, hashes and available stream details. [Media](MEDIA.md) explains the distinction between original code, project media, typography and runtime dependencies. Source for the optional numerical work is in [tools/voyager](tools/voyager/) and [tools/eclipse](tools/eclipse/). See the [initial expansion report](docs/ENGINEERING.md) and [Penumbra production record](docs/PENUMBRA-GPU.md) for the devices, optical approximations and reference checks used then. Those are historical runs. Re-running a generator under a different math library, GPU, random stream or image encoder can give different pixels.

The supplied editable Nautilus scene and its exported GLB are separate from the packed game mesh. Inactive file-browser and output path fields were cleared from the editable scene. A Blender comparison of both mesh levels found unchanged topology, vertex positions, transforms and face materials. The score files are the game’s finished recordings. Input prompts or seeds alone cannot reproduce a generated recording byte for byte.

[Film methods](TRAILER.md) document a deterministic flight clock and the edit. Different rendering and audio implementations can change compressed video bytes. The test reports document the actual builds used. Archive notes about earlier kits, filenames, hardware or version-specific scripts refer to those earlier editions. Use the commands above for 3.0.0.
