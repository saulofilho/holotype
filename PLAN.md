# HOLOTYPE: plan

A collection of 9,999 generated specimens, one for each number from 1 to 9,999. In botany a holotype is the single specimen that defines a species. Here every number is one: its form, inks, rarity and invented Latin name all come from the number, and they never change.

Plain HTML and ES modules, no build step, no dependencies, no server state. Everything is computed in the browser from the number.

## Source engine

The specimens come from **AGAR** (`../agar/agar.js`). The alternatives were read and set aside:

| project | why not the base |
| --- | --- |
| DITHER FLORA | 26 hand-made kinds in a fixed palette; there are no separate plates, so "one ink", "two inks" and "off register" have nothing to work on |
| MISPRINT | has plates (Y/C/K/R), but its inks are fixed process colours that multiply into mixes, so a one-ink specimen loses most of what makes it MISPRINT |
| PORE | raymarched 3D, too slow to draw a pack or an album page of 30+ cards at once |
| **AGAR** | `generate(seed, opts)` is pure and fast. It returns a grid of ink *indices* and a per-ink offset rather than colours. It has `remap` to swap inks and `slip` to force or forbid misregistration. That is the whole rarity ladder already. |

**Reuse decision: vendor one file, pinned.** HOLOTYPE is its own repo on its own Pages site, so it can't import `../agar/agar.js` at run time: the sibling folder doesn't exist on Pages. A submodule would be heavy for one file. So `vendor/agar.js` is an unchanged copy of `agar.js` at AGAR commit **2fbc145**, and `tools/sync-agar.sh` copies it again and prints the new commit. HOLOTYPE never edits the vendored file: card colours, frames and names live in HOLOTYPE's own modules, which read only `g`, `off`, `kind` and `style` from AGAR.

A pinned copy matters for one more reason: **a number must always give the same card.** If AGAR changes a kind later, re-syncing would change thousands of cards. So a sync is a deliberate, versioned act (see "Stability" below).

## Fixed facts

- Numbers: 1 to 9,999, shown as `No. 0042`.
- Seed: `seed(n) = hashSeed(n, SALT)`; every other choice hashes `n` with its own salt, so changing one part (names, say) never changes another (form).
- Palette: paper `#f2ead8`, blue `#1d3b8f`, red `#e0452e`, green `#2f7a4a`, gold `#e8c547`.
- Rarity is an **exact** ladder, not a die roll: a seeded shuffle of 1…9,999 gives the first 100 numbers *gilded*, the next 700 *rare*, the next 2,200 *uncommon* and the remaining 6,999 *common*. So there are exactly 100 gilded cards in existence, and the counts can be printed on the site.

| rarity | share | count | frame metal | specimen |
| --- | --- | --- | --- | --- |
| common | 70% | 6,999 | pewter `#8a8a8a` | one ink |
| uncommon | 22% | 2,200 | copper `#c27a3a` | two inks |
| rare | 7% | 700 | silver `#c9c9d6` | two or three inks, plates off register |
| gilded | 1% | 100 | gold leaf `#e8c547` | gold leaf plus one dark ink, off register |

- Ink mapping: AGAR's inks in a specimen are ranked from dark to light. With one ink, the ranks alternate *ink, paper, ink…*, so contour bands survive as stripes instead of collapsing into a silhouette. With two inks they alternate *A, B, A…*. AGAR white always prints as bare paper.

## Phases

Each phase ends with the README updated in the same commit, a check in the preview, and the user's OK before the next one.

### Phase 0: proof (done)

- `index.html?n=42` draws card No. 42, front and back, from the vendored AGAR engine.
- Draft rarity, ink mapping, frame metal and name, enough to judge the look.

### What the proof found (input to phase 1)

Measured over all 9,999 cards in Node (about 1 ms a card):

- The rarity counts are exact: 100 / 700 / 2,200 / 6,999.
- **904 cards are nearly blank** (under 3% of the well inked). Two causes: AGAR kinds that are small by nature (`colony`, `pill`), and the one-ink rule, which turns every other band to paper. No. 0001 (a `pill` in `stripes`) keeps only two specks. Fix in phase 1: a coverage floor that falls back to "all dark inks → ink" and pins a larger `span` for small kinds.
- **249 uncommon cards print one ink**, and 75 rare ones too, because their AGAR specimen used only one ink. Fix: split a single AGAR ink by a Bayer threshold on its distance field, so it still gives two plates.
- Names: 9,962 unique of 9,999 with the draft syllables. Phase 2 must make them all unique.
- Gilded is the strongest look already. The pewter frame of a common card is close to the silver of a rare one at thumbnail size, so phase 2 needs more contrast between them.

### Phase 1: seeded generator → card renderer (done)

- `holotype.js`: `card(n)` returns `{ n, seed, rarity, inks, name, el }` and is pure (runs in Node).
- `render.js`: `drawFront(ctx, card, scale)` and `drawBack(ctx, scale)`, one card size (a 75 × 110 cell grid, drawn at any integer scale).
- Front: specimen on its paper well, the metal frame with a dithered bevel, the number in mono, the name in italic serif, a small plate key (one swatch per ink).
- Back: the same for every card, a herbarium-sheet pattern: ruled label, collector's box, a stamp.
- Flip on click (CSS 3D, with a still fallback for `prefers-reduced-motion`).
- `tools/check.mjs`: renders the data of all 9,999 cards in Node, asserts that the counts per rarity are exact, that no card is blank or nearly blank, and that `card(n)` is identical across two runs. It writes a hash of all 9,999 cards to `tools/golden.txt`.

Result:

- Zoom: when a specimen fills too little of the well it's drawn again at span 0.84, then 0.68, then 0.56, stopping before ink touches the well's edge. Of the 9,999, 8,797 keep span 1.04.
- The one-ink alternation is kept only when it holds at least 45% of the form.
- One AGAR ink on a multi-ink card is split into depth bands, or mixed by stochastic dither when the form is too thin. Bayer aliased with the 2-cell lattice of dotted `topo`.
- Every uncommon card now has 2 inks, every rare card 2 or 3, and every gilded card gold plus a dark ink. No card is under 2% inked or smaller than 30% of the well. The 50 cards under 4% are thin worms and contour lines, and they read clearly.
- Golden total `7c1b2f06`. The page turns the card over in 3D on a click or `F`.
- Not done here, moved to phase 2: frame contrast (pewter and silver), unique names.

### Phase 2: rarity and names (done)

- Final rarity look: gold leaf as its own plate with a fine stochastic sheen, silver with a cooler highlight. The frame reads at a glance even in the album at thumbnail size.
- Names: an invented two-part binomial, genus plus epithet, built from Latin-sounding syllables. The genus leans on the kind (worm-like, star-like…) and the epithet on the style (banded, dotted…), so names hint at the form. A blocklist and a check for real-word collisions. Every name is unique across the 9,999 (the check enforces it).
- Optional author line in the herbarium manner (`Holot. 2026`).

Result:

- Names: genus = root from the kind + a linking syllable + an ending with its gender; epithet = a stem from the style, agreeing in gender; gilded cards add *aureo-*. Kind and style come from AGAR's first two draws, so all names are settled in one pass of about 20 ms, in number order, redrawing on a clash. 9,999 unique names, 5,096 genera.
- Frames: pewter darker and matte, copper brushed, silver bright with glints, gold with sparkle, a second hairline and corner rosettes. Corner marks grow with rarity. `tools/ladder.html` shows that they read apart at 34 × 50 px.
- The check now also covers names (unique, fitting, not blocked, *aureo-* on gilded only) and confirms the shortcut that predicts kind and style. Golden total `2a1fb81c`: every card changed, because every name changed (allowed before 1.0).
- Gold leaf was already its own plate with a stochastic sheen in phase 1. On gilded cards the dark ink takes only the darkest AGAR rank, so the specimen reads as mostly gold with dark accents. That was kept on purpose.
- Skipped: the author line. The footer already says HOLOTYPE, and the edition mark (see Stability) will go there instead.

### Phase 3: pack and album (done)

- **Daily pack:** 4 cards, seeded by the local date (`YYYY-MM-DD`), always at least one uncommon or better. Opened with a fan animation; the same day always gives the same 4 cards on every device.
- **Album:** saved in `localStorage` (a 9,999-bit set, about 1.25 KB). Pages of 30 slots; empty slots are hatched and show only the number; filled slots show a thumbnail with its frame metal. Filters by rarity and "missing only", and a count per rarity.
- Past packs: you can open today's pack and (optionally) any missed day of the last 7, so a collection grows by at most 4 a day. Decided in this phase.
- A card page: `card.html?n=42` with front, back, name, rarity and when it entered the album.

Result:

- Pages: `index.html` is now the pack, `album.html` the album, `card.html` one card. An old `index.html?n=42` link forwards to `card.html?n=42`. Shared `style.css`, `ui.js`, nav with the album count.
- Pack: `pack.js`, pure. 4 different numbers drawn evenly from 1..9,999 by the date; if all are common, the last card is redrawn from uncommon or better; sorted so the best card is turned over last. The pack is a sealed paper envelope; opening deals 4 cards face down into a fan. Each one turns over on a click; the reduced-motion setting drops the animation.
- **Past packs, decided:** the last 7 days, today included, can be opened. A collection grows by at most 4 cards a day, and missing a day or two costs nothing. Opened days show their cards again.
- Album storage: not the bit set the plan named. It keeps `{ got: { n: [first day, times] }, opened: [days] }`, because the card page shows when a card arrived and the album marks repeats. That is about 20 bytes a card. The bit set comes in phase 4, for sharing only.
- Album: pages of 30, empty slots hatched with their number, ×N for repeats, filters by rarity and every / have / missing, jump to a number, a tally per rarity. State lives in the URL.
- Check: ten years of packs (3,653 days) pass the rules. Shares: common 63.6%, uncommon 26.4%, rare 8.8%, gilded 1.2%, with 7,667 different cards seen. Opening a day twice changes nothing. The golden is unchanged (`2a1fb81c`).
- No anti-cheat: packs follow the device clock. There's no server to check against, and none is planned.

### Phase 4: export and sharing (done)

- PNG export of a card (front, back, or both side by side) at 4×.
- Album sharing: the 9,999-bit set, run-length encoded and then base64url, in the URL hash (`album.html#a=…`). A small album is a few dozen characters; a full one compresses to almost nothing. A shared album opens read-only beside your own, and shows which cards you're missing from it.
- Pack PNG: the fanned 4 of the day, for posting.

Result:

- "4×" means 4 times the screen size, which is 16 px per cell, the same scale as DITHER FLORA's PNG. A card is 1200 × 1760, both sides 2784 × 2016, and a pack 2400 × 1500 (cards at 8 px a cell, rotated, on ruled paper with the date and numbers).
- Share link: the shorter of run-length varints (`r`) and the raw bit set (`b`), in base64url. The plan's "a few dozen characters" was optimistic: a week's 28 cards take 105 characters, and any album takes at most 1,668. Gap coding (Rice or Elias) would roughly halve the small ones. Not worth it yet.
- The shared view is read-only, in the same album page: a banner with have / missing counts, green or red marks per card, and filters for theirs, missing and shared. A damaged link says so and falls back to your own album.
- The check covers the round trip for 10 albums, URL safety, and refusal of 5 damaged strings.
- Downloads were checked in the preview by intercepting the link click, so no files were written.

### Phase 5: achievements (done)

- Small seals awarded on the album page: first gilded, a full page of 30, all of one kind, a 7-day streak, 100 cards.
- Computed from the album bits and the open log only, nothing else stored.

Result:

- Twelve seals in `seals.js`: card counts (1, 28, 100, 1,000), one per metal (copper, silver, gold), a full page, every kind, every style, and runs of 7 and 30 days.
- **Changed from the plan:** "all of one kind" was dropped. Each kind has about 900 cards, so at 4 a day that would take years. Instead there are "every form" (one card of each of the 11 kinds) and "every hand" (one of each of the 10 styles).
- A streak counts pack days, not opening days, so catching up a missed day within the week keeps it. This follows the gentle rule from phase 3.
- Seals are rings stamped in one ink: blue for counts, red for copper and silver, gold for gold and days, green for page and variety. One not yet earned is hatched, with its progress. New seals stamp in on the pack page after the cards are turned.
- The check covers nine known albums.

### Phase 6: Pages site (done)

- Home: today's pack, a link to the album, the rarity ladder with exact counts, "pick a number" to see any card.
- Favicons and a 1200 × 630 share image drawn from the engine (like AGAR's `tools/icons.mjs`).
- README with images, English only; repo `saulofilho/holotype`; the user pushes and turns on Pages.

Result:

- The home stays the daily pack, now with a "The collection" section below: what HOLOTYPE is, the ladder with exact counts and shares, and "See any card: No. ___".
- Favicons (`tools/icons.mjs`): card No. 4's banded star, cropped to its ink, in a blue frame on paper. SVG, 32 px and 180 px.
- Share image (`tools/og.html`): the name, "9,999 specimens, one for each number", the ladder with counts, and three cards fanned (Nos. 1, 6 and 31: pewter, silver and gold).
- README images (`tools/shots.sh`): the pack, the album with seals, a card page and the ladder. They're captured with headless Chrome in a throwaway profile. The demo album comes from `tools/demo.html`, which only runs on localhost, so it can never replace a visitor's album.
- Open Graph and Twitter tags on the three pages, `.nojekyll`, and every link relative for the `/holotype/` path.
- Left to the user: turning on Pages (Settings → Pages → `main`, root).

## Stability

A card is a promise: No. 42 must look the same next year. So:

- `tools/golden.txt` holds a hash of every card's data. `tools/check.mjs` fails if any changes.
- A change that alters cards (re-syncing AGAR, a new ink map) bumps a visible edition, `ED. 1` → `ED. 2`, and the old edition stays reachable with `?ed=1`. This is decided before 1.0; until then cards may still change.

## Not doing

- No server, accounts, trading or payments.
- Nothing from MEK's Anchorites: only the general idea of a numbered seeded collection. No code, names, layout or art from it.

## Run

```bash
python3 -m http.server 9133 --bind 127.0.0.1 --directory holotype
```

Open <http://127.0.0.1:9133/?n=42>.
