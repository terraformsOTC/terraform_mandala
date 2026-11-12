# CLAUDE.md

Guidance for Claude Code when working in this repo.

## Commands

```bash
npm run dev      # next dev on :3000
npm run build    # next build
npm start        # next start
```

## Architecture

Single Next.js 15 app (frontend + API routes). Vanilla JS, Tailwind. No separate Express service.

- Browser uses `window.ethereum` (ethers v6 BrowserProvider) for wallet connect.
- Server-side route handlers (`src/app/api/...`) wrap RPC reads (`tokenURI`, `tokenHTML`, `balanceOf`, `tokenOfOwnerByIndex`) so the RPC URL stays out of the client and we cache aggressively.
- Default `RPC_URL = https://ethereum.publicnode.com`. Swap to Alchemy via env var if rate-limits bite.

Terraforms contract: `0x4E1f41613c9084FdB9E34E11fAE9412427480e56`.

## Key files

### Libraries (`src/lib/`)
- `mandala.js` — `generateMandala(params)` → `{ heightmap, grid }` for the patterns (`PATTERNS`) classic (port of d3l33t's mandala-gen2.js), rings (`ringStyle`: concentric, or **wheel** — added 2026-10-29 after parcel #7463's dream: hub, cone, a turning cross and `spokeCount` seeded spokes set `twist` cells off the radius; `spin` right (clockwise) / left (counterclockwise) — the spokes trail the turn like a spiral galaxy's, cross included; #7463 turns left, the default), temple (cathedral / wat / ziggurat) and glyphs (`glyphSet`; fixed drawings in three heights, set freely — `glyphLine` / `glyphEdge` / `glyphGround`, URL `line` / `edge` / `ground`; default 8/6/0, and 9 is an empty cell on-chain, which cuts the lines out of the ground; peak/min are hidden — and `grain` off / on (0 / 1) speckles the ground one height either side, never onto the line or edge height; no symmetry). The glyph sets (`GLYPH_SETS`, each with its glyphs in `GLYPH_FIGURES`, chosen by `figure`; `figureFor(set, figure)` falls back to the set's first): **hieroglyphs** (called `horus` until 2026-11-12 — `glyph=horus` links still open it, and the old `eye=horus|ra` param is read as the figure) — `figure` horus / ra / ankh / moon / frog. The Eye of Horus is the heightmap dreamt by 0x1a86…a0cb, copied cell for cell (`HORUS_DREAM`, 9/6/0 = the dream exactly), a ring style until 2026-11-05 (old `algo=rings&ring=horus` links still open it); the eye's other dreams use lines 3, edges 4 over grounds 0/1/6; Ra = its mirror image; for both the footer credits its dreamer and the terraformexplorer heightmap page. The **Ankh** (`ANKH_DREAM`, the maintainer 2026-11-12, redrawn the same day for finer lines, gradients and perspective) is our own drawing (~/ops/mandala-nazca/ankh2.py `plain`), so no credit: a relief in perspective — front face outlined by a one-cell line and shaded light-to-dark down its length, its depth extruded up and right with side faces darkening as they recede, edged in 6. It uses **ramp digits**: in a glyph dream any digit other than 9/6/0 is a step between ground and line (`glyphHeight`: ground + (line − ground) × d / 8), so the ramps follow the sliders; Horus and Nazca use only 9/6/0. The Ankh's fourth drawing (round 6, ~/ops/mandala-nazca/ankh4/ankh4.py `depth`) is traced from the font Ankh by the moon god's method (shared tracer ~/ops/mandala-nazca/trace.py) and extruded like the earlier relief. The **frog** (`FROG_DREAM`, Gardiner I7 𓆏 U+1318F, frog/frog.py) is traced the same way, fills the width, stretched 1.3× tall, and like the moon god is a line drawing (enclosed spaces ground). The **moon god** (`MOON_DREAM`, Gardiner C22 𓁳 U+13073, the maintainer 2026-11-12; replaced a Sower/A60 tried the same day) is traced from the Noto Sans Egyptian Hieroglyphs glyph (OFL) by ~/ops/mandala-nazca/moon/moon.py (mask.py rasterises in headless Chrome, analyse.py splits the parts), framed like Horus (fills the height, lines 1–2 cells, 6 where a stroke grazes), a line drawing like Horus (enclosed spaces are ground; a version with ramps inside was replaced the same day); ours, no credit. Nazca figures gained ramps in their enclosed areas (round5/nazca_grad.py `fill`). `HIEROGLYPH_DREAMS` maps each hieroglyph to its dream; the Horus credit shows only for horus/ra; `figure=sower` links fall back to the eye of horus. **nazca** — our own drawings of four Nazca geoglyphs (`NAZCA_DREAMS`, `figure` hummingbird / monkey / spider / condor, 2026-11-05), originals, so no credit; the figures pulse with the parcel's animation, so they read much better on some parcels (#5257, #8888, #1) than others (#3333, #7000 nearly vanish at moments). While the wheel is selected the footer credits 0x8477…87a2 (terraformexplorer.xyz/dreamers), the first wallet to commit such a heightmap on-chain (the maintainer, 2026-10-29). **escher** (the maintainer, 2026-11-12) — `escherDesign` + `escherTones`, drawn by `escher.js`. Throws if the output isn't symmetric: D2 (both mirror axes + 180°) for every pattern except the glyphs and escher (fixed drawings / spirals and tessellations, unchecked) and the wheel, which is 4-fold **rotational** with no mirror axis (`isFourFold`) — a spinning wheel has none; one quarter is drawn and turned into the other three, so it is exact by construction.
- `escher.js` — full-canvas designs after M. C. Escher (`ESCHER_DESIGNS` in `ESCHER_CATEGORIES`): spirals — **whirlpools** (default), **path of life**, **droste**; tessellations — **regular division**, and (round 5, 2026-11-12, "be brave and experimental") **penrose rhombs** (de Bruijn pentagrid, equal offsets so five-fold about the centre, each rhomb ramped along its long diagonal), **tumbling cubes** (hexagons split into lit/mid/shaded rhomb faces, only the hexagon outline drawn); alhambra stars and weave were tried and removed the same day (`escher=alhambra|weave` links open whirlpools). Round 5 also: droste back toward its first two-band drawing (one band plain, one ramped with a leading-edge line, corner diagonals gone); whirlpool eye radius 0.9 → 1.2 (the centres fall between cells 0.90 from the nearest, so the eye never drew and its slider did nothing). The tiling designs share `renderTiles` (convex polygons, edges by `segHits`, the diamond rule: a line is drawn through a cell when it crosses the cell's inscribed diamond, keeping it one cell wide at any slope). Round 5 designs are written in JS directly (previews from the site code: ~/ops/mandala-escher/round5/dump.mjs); the original four were ported from escher3.py. the maintainer kept these four of twelve on 2026-11-12 and had them redrawn with fine one-cell lines and ramps of heights instead of flat blocks (each height animates at its own phase, so a ramp makes the animation flow: whirlpools stream, droste zooms). Ported from ~/ops/mandala-escher/escher3.py, which was judged from stills and animated captures on real parcels; identical to it cell for cell. Each design takes 4–6 `tones` — line heights and the ends of its ramps (`ramp` runs either direction) — user-settable because contrast depends on the parcel's palette; 9 is empty (dark). A `tones` list of the wrong length (a link from before the redraw) is ignored; a removed design id opens whirlpools. Drawn in visual units (a row is 1.5 columns tall). Deterministic: the seed is unused.
- `heightmap.js` — port of `initial context import files/heightmap_validate.py`. `validate`, `encode` (→ 16 decimal digit strings), `toCanvasUints` (→ BigInt[16] for the contract), `asciiViz`.
- `commit.js` — the on-chain writes: the commit (`prepareCommit` with all pre-send checks, `sendCommit`, `verifyCommit`), the v2 migration (`*Migrate`) and the return to daydream (`*Dream`). See "Onchain actions".
- `seedrandom.js` — vendored mulberry32 + FNV-1a string hash. No npm dep.
- `contract.js` — ethers `JsonRpcProvider` singleton, ABI fragments, `statusLabel(n)`. Status enum observed on-chain: `0=Daydreaming, 1=Dreaming, 2=Terraformed, 3=Origin` (status 3 seen on token 83 — special parcel).
- `tokenHTML.js` — server-side LRU cache (200 entries, 60s TTL). `fetchTokenHTML(id)` returns the raw on-chain HTML. `extractAnimData(html)` regexes out `colors`, `chars`, `bg`, `seed`, `resource`, `direction`. The cell substitution itself happens client-side in `ParcelPreview.buildPreviewHtml`.

### API routes (`src/app/api/`)
- `wallet/[address]/route.js` — `balanceOf` + `tokenOfOwnerByIndex` enumeration, capped at 200 parcels. Returns `{ tokenId, status, statusLabel }` per parcel.
- `parcel/[tokenId]/animdata/route.js` — calls `tokenHTML`, runs `extractAnimData`, returns the raw HTML (for iframe srcDoc) plus the parsed metadata.

### Components (`src/components/`)
- `ParcelPreview.js` — renders an `<iframe sandbox="allow-scripts">` holding `lib/previewHtml.js`'s output: on v2 this is byte for byte what `tokenHTML` returns once the heightmap is committed, except the `TIME` constant (checked against the renderer's own eth_call 2026-11-05). Height 9 is class j, an empty cell; MODE is the post-commit mode; ANTENNA is the parcel's real one. Keep it that way: the site must show what the chain will. No re-implementation of the on-chain renderer.
- `MandalaDesigner.js` — left panel = controls + inspector; right panel = preview iframe. Recomputes the heightmap synchronously on every params change (1024 cells = no perf concern). Beside the renderer toggle, an **antenna on/off** toggle (v2 only; the maintainer 2026-11-12: v2 parcels without an antenna animate differently): `previewHtml.antennaOf` reads the parcel's `let ANTENNA=0|1`, `withAntenna` rewrites it, and the switched data feeds both the preview and the GIF export (canvasRenderer reads ANTENNA from the same HTML). Defaults to the parcel's own; `antenna=on|off` in the URL; loading another parcel resets it. View only — the real antenna is set on-chain (/antenna).
- `MandalaControls.js` — seed text + dice button, then the **pattern menu** (`PatternMenu`, the maintainer 2026-11-12: the button rows had filled the column): up to three dropdowns, each narrowing the one before — classic › symmetry (2/4/8-fold) · rings › concentric/wheel · temple › cathedral/wat/ziggurat · glyphs › hieroglyphs › eye of horus/eye of ra/ankh/moon god/frog, › nazca › figure · escher › spirals/tessellations › design; picking a level resets the ones under it. Then the sliders for the chosen pattern (escher: one height slider per tone), grain and spin toggles.
- `HeightmapInspector.js` — symmetry checks, ASCII viz, copyable `uint256[16]` array + raw 1024-char string.
- `ParcelGrid.js` — owned-parcel grid. Thumbnails come from Estimator's public CDN-cached `/image/:id` endpoint.
- `Header.js`, `ErrorBoundary.js`, `shared.js` — forks/trims of Estimator equivalents.

## State machine (page.js)

```
phase: idle → walletConnected → parcelSelected
walletAddress, parcels, selectedTokenId, animData, params, error
```

Knob changes update `params`, which trigger a memo'd `generateMandala()` and update the URL via `history.replaceState`. URL params: `?token=<id>&seed=<str>&variance=<1-4>&peak=<1-9>&start=<0-9>&order=<2|4|8>&min=<0-9>&algo=<classic|temple|rings|glyphs>&ring=<concentric|wheel>&rings=<2-20>&terraces=<2-12>&style=<cathedral|wat|ziggurat>&spokes=<1-5>&twist=<0-5>&spin=<cw|ccw>&glyph=<hieroglyphs|nazca>&line=<0-9>&edge=<0-9>&ground=<0-9>&figure=<horus|ra|ankh|moon|frog|hummingbird|monkey|spider|condor>&grain=<0|1>&escher=<design id>&tones=<h1,h2,…>&renderer=<v0|v2>&antenna=<on|off>` (`algo` also takes `escher`; `glyph=horus` and `eye=` are read for old links only; `figure` is written only when it isn't its set's first, `tones` only when they differ from the design's defaults). Only non-default values are written to the URL, so a missing parameter must read as its default (`paramsFromUrl`'s `num` — until 2026-10-29 it read as 0, which opened every link at start value 0).

`accountsChanged` listener mirrors the Estimator's pattern.

## Encoding (the load-bearing technical detail)

Heightmap is 1024 chars (digits 0–9), arranged as 32 rows × 32 cols (row-major). Each `uint256` covers 2 consecutive rows, read as one **64-digit DECIMAL number**, top-left first; the renderer recovers cells by repeated mod 10 over the zero-padded digits, so leading zeros may vanish from the number harmlessly. `encode()` returns the 16 digit strings; `toCanvasUints()` turns them into BigInts.

**Not hex.** An earlier version of this file said each digit was a hex nibble and to prefix `0x`; that is wrong and decodes to a different heightmap. Verified 2026-10-04 three ways: the contract source comment (`TerraformsDreaming.sol`), the stored canvas of committed parcels #117/#871 (clean digit rows in decimal, noise in hex), and a round trip of a random asymmetric heightmap through both renderers' `tokenHeightmapIndices` (1024/1024 cells; the hex form fails). The copy box was always correct because it shows the bare digits, which Etherscan reads as decimal.

## TODO

(currently empty)

## Onchain actions

Exactly one, added 2026-10-04 at the maintainer's explicit request: committing the current mandala with `Terraforms.commitDreamToCanvas(uint256 tokenId, uint256[16] dream)` (selector `0x502f260c`, from the verified source on Sourcify) via `src/lib/commit.js` and `CommitPanel.js`. The site was read-only before this because of the blast radius if it were ever compromised; this path is kept narrow for that reason — no value is sent, no approvals, nothing that can move a token. Worst case for a compromised site is committing a different heightmap to a parcel the user owns.

Before signing, `prepareCommit` checks: minted id, 1024-digit heightmap, mainnet, owner or authorized dreamer, status % 2 == 1 (the contract's require), that BOTH renderers decode the uints back to the exact heightmap, and a simulated `eth_call` from the user's address. `sendCommit` re-checks chain and signer right before signing, then `assertCommitTransaction` checks the exact transaction handed to the wallet: Terraforms address, selector `0x502f260c`, 548 calldata bytes, no ETH, and arguments that decode to the checked tokenId and uints. That last check matters because Terraforms has a payable `fallback()`: a wrong selector would silently succeed and do nothing, and so would its simulation. `verifyCommit` reads back status and all 16 stored uints.

Audit (2026-10-05): the Sourcify source is an exact creation + runtime match, the contract is not a proxy (EIP-1967 slots empty, no delegatecall), and admin functions (pause, early, mintpass, withdraw) cannot touch commits. commitDreamToCanvas writes only `tokenToDreamer`, `tokenToStatus` (+1) and `tokenToCanvasData`, and emits `Terraformed` — no external calls, no ETH, no transfers, no other token affected. **Second write path, added 2026-10-05 at the maintainer's request: migration to the v2 renderer.** The commit requires the parcel to render with v2 (`tokenToURIAddressIndex[id] == 2`). That mapping is private; it is read from storage slot **11128** (verified on six parcels against which renderer reproduces the contract's own `tokenHTML`). If not on v2, the panel offers `setTokenURIAddress(uint256[] tokens, uint256 index)` (selector `0x29fdf854`) for that ONE parcel with index 2. `prepareMigrate` checks: mainnet, the connected wallet is the actual owner (the contract requires ownerOf; an authorized dreamer is not enough), `tokenURIAddresses(2)` still equals the expected v2 renderer (the contract owner can append renderers), the parcel is not already on v2, and a simulated call. `assertMigrateTransaction` refuses anything but: Terraforms address, that selector, exactly 132 calldata bytes, one tokenId = the parcel, index 2, no ETH. `verifyMigrate` reads the slot back **at the mined block** — that is the decisive check. Comparing the parcel's `tokenHTML` with the v2 renderer's output is best-effort only: generating HTML costs ~9–10M gas for many parcels and >30M for some (#5257), which RPC nodes often refuse for a read, and on 2026-10-05 that made the maintainer's successful #9230 migration look failed. Both read-backs are pinned to the receipt's block (a wallet node a block behind otherwise reads the old state), and a read-back problem after a successful receipt is reported as "succeeded, could not double-check", never as a failure. setTokenURIAddress writes only the renderer index (no ETH, no transfers, reversible).

**Third write path, added 2026-11-10 at the maintainer's request: return to daydream.** Owners who want to replace a drawing (their own mandala, or a non-mandala heightmap from elsewhere) had to call `enterDream` on Etherscan. When the commit checklist finds the parcel Terraformed (2) or Origin Terraformed (4) and the connected wallet is the OWNER, the panel offers `enterDream(uint256 tokenId)` (selector `0xd359fc19`, present in the deployed bytecode) as its own transaction with the same stages (mode `dream`), then reruns the commit checks. Contract behaviour (TerraformsDreaming.sol): owner only (an authorized dreamer is not enough); status 2 -> 1, 4 -> 3; records the block and emits `Daydreaming`; no ETH, no transfers. While dreaming the renderers ignore the stored canvas (every cell reads 0, a blank canvas; checked on #8776 with `tokenHeightmapIndices`), so the confirmation says the drawing stops showing until the next commit. **On a Terrain parcel (0) enterDream is a permanent mode change; the site never offers or sends it there:** `prepareDream` refuses anything but status 2/4, and `sendDream` re-reads the status right before signing and refuses if it changed. `assertDreamTransaction` refuses anything but: Terraforms address, that selector, exactly 36 calldata bytes, tokenId = the parcel, no ETH. `verifyDream` reads the status at the mined block. Tested 2026-11-10: 16 read-only checks against mainnet (refusals for Terrain, Origin Daydream, non-owner, unminted; six tampered transactions) and a full click-through on a Hardhat mainnet fork as #8776's owner (revert, then commit, both verified).

Do not add other write paths (antenna, transfers, enterDream on a Terrain parcel) without an explicit ask; the antenna page still links to Etherscan.

## SEO / OpenGraph

- `src/app/opengraph-image.js` renders a 1200×630 PNG via `next/og` ImageResponse — left side is a static rings mandala in ASCII ramp, right side is the title + tagline. Twitter image re-exports it.
- `src/app/apple-icon.js` renders a 180×180 "TM" mark. `app/icon.svg` is the favicon.
- `src/app/sitemap.js` and `src/app/robots.js` implement Next 14 metadata routes.
- vercel/og constraint: every `<div>` with multiple children needs explicit `display: flex` (or none). Unicode glyphs trigger Google Font fetches that fail in the build sandbox — stick to ASCII inside ImageResponse.

## Out of scope (parking lot)

- Interactive 32×32 grid painter (mirror brush).
- Curated mandala template library (incl. user's existing Heightmap A and B).
- Mode-switching UI beyond a read-only status badge and the return to daydream in the commit panel (no Terrain -> Daydream, which is permanent).
- Mobile designer layout.

## Deployment

Single Vercel deploy. Set `RPC_URL` in Vercel env. No separate backend.
