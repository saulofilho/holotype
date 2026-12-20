# HOLOTYPE

![HOLOTYPE: three cards fanned beside the rarity ladder](assets/og.png)

**A collection of 9,999 generated specimens, one for each number.** In botany a holotype is the single specimen that defines a species. Here every number from 1 to 9,999 is one: its form, inks, rarity and invented Latin name all come from the number, and they are always the same.

Open a pack of 4 cards a day and keep them in an album on your device. You can look up any card by number, save cards and packs as PNG, share an album as a link, and earn seals as it grows. Each card has a unique invented name, and its frame shows its rarity. A Node check guards all 9,999 cards. [PLAN.md](PLAN.md) has the phases and the decisions behind them.

**Live:** <https://saulofilho.github.io/holotype/> (once GitHub Pages is on)

![Today's pack, opened: four cards fanned, with their rarity and name](assets/readme/pack.jpg)

## Run

Plain HTML and ES modules, no build step, no dependencies. Serve the folder:

```bash
python3 -m http.server 9133 --bind 127.0.0.1 --directory holotype
```

Open <http://127.0.0.1:9133/>.

## Pages

| page | what it does |
| --- | --- |
| **Pack** (`index.html`) | today's pack, sealed. **Open the pack** fans out 4 cards face down; click each to turn it over, or **Turn them all over**. New cards are marked NEW. **Save pack PNG** saves the four in a fan. Below, the last seven days: a pack keeps for a week, so a missed day can still be opened, and an opened day shows its cards again. |
| **Album** (`album.html`) | every number in pages of 30. Cards you have show their front, with ×2 when you've opened a card more than once; empty slots are hatched and show only the number. Filter by rarity, show every slot, only your cards or only the missing ones, and jump to a number. The tally shows how many of each rarity you have. Page and filters live in the URL. **Share my album** makes a link to it. |
| **Card** (`card.html?n=42`) | any card by number, front and back, with its name, rarity, inks and the day it entered your album. PNG of the front, the back, or both. |

### PNG export

| what | size | file |
| --- | --- | --- |
| a card, front or back | 1200 × 1760 (16 px per cell: 4× the screen size) | `holotype-0042-front.png` |
| a card, both sides | 2784 × 2016, side by side on the page's dark ground | `holotype-0042-both.png` |
| a day's pack | 2400 × 1500, the four fanned out on ruled paper, with the date and numbers | `holotype-pack-2026-12-20.png` |

### Seals

Twelve seals mark a growing album. They appear on the album page, and a pack that earns one stamps it in after its cards are turned over. Seals are worked out from the album itself: which numbers you hold, and which days' packs you opened. Nothing extra is stored, so a seal can't drift from the album it describes.

| seal | mark | earned by |
| --- | --- | --- |
| First specimen | I | opening a pack |
| A week of packs | XXVIII | holding 28 different cards |
| Centuria | C | holding 100 different cards |
| Millenaria | M | holding 1,000 different cards |
| Copper | Cu | finding an uncommon card |
| Silver | Ag | finding a rare card |
| Gold leaf | Au | finding a gilded card |
| A full page | XXX | filling all 30 slots of one album page (the last page, Nos. 9,991–9,999, fills at 9) |
| Every form | XI | one card of each of the 11 kinds |
| Every hand | X | one card of each of the 10 styles |
| Seven days | VII | the packs of 7 days in a row; a missed day caught up within the week counts |
| A month of days | XXX | the packs of 30 days in a row |

A seal not yet earned is a hatched outline with its progress (`130 / 1,000`). Hover it to see how it's earned. A shared album shows no seals, because its link carries no days.

### Sharing an album

**Share my album** puts the album in the link's hash, `album.html#a=…`, and copies the link. Only which numbers you have travels: no dates and no counts. A hash never reaches a server.

The link opens a read-only view of that album beside your own. The banner says how many of its cards you have and how many you're missing. Each card is marked green if you have it too and red if you don't. **Show** filters to their cards, the ones you're missing, or the ones you share.

The string (`share.js`) is the shorter of two encodings, marked by its first letter:

- `r`: the lengths of the alternating runs over 1…9,999 (absent, present, absent…), as base-128 varints. This suits a small album or a nearly full one.
- `b`: the raw 9,999-bit set, 1,250 bytes. Any album fits in this.

Both are then base64url. Lengths in characters:

| album | empty | 1 card | 28 (a week) | 120 | 400 | 2,000 or more | full |
| --- | --- | --- | --- | --- | --- | --- | --- |
| hash | 4 | 7 | 105 | 355 | 1,040 | 1,668 | 5 |

![The album: the tally, twelve seals, and a page of 30 cards](assets/readme/album.jpg)

### The daily pack

- 4 different numbers, drawn evenly from 1 to 9,999 by a seed made from the date (`YYYY-MM-DD`, local time). The same date gives the same pack on every device.
- If all four are common, the last card is drawn again from uncommon or better. Every pack has at least one.
- The cards are sorted from common to gilded, so the best one is turned over last.
- Over ten years of dates, packs come out 63.6% common, 26.4% uncommon, 8.8% rare and 1.2% gilded. The rule above moves some commons up from the collection's 70%.
- Packs use the device's clock, and there is no server. Moving the clock gives other days' packs. The collection is for fun, not a contest.

### The album

Kept in `localStorage` under `holotype.album.v1`, and it never leaves the browser:

```json
{ "v": 1, "got": { "438": ["2026-12-20", 1] }, "opened": ["2026-12-20"] }
```

For each card: the day it first came out of a pack, and how many times it has come out. `opened` lists the days already opened, so a day can't be opened twice. A damaged entry starts a fresh album rather than breaking the page.

![The card page: No. 0031, a gilded card, with its details](assets/readme/card.jpg)

### Card page controls

| control | key | what it does |
| --- | --- | --- |
| **← →** | `←` `→` | previous or next number (wraps from 9999 to 1) |
| **Random** | | a random number |
| **Flip** | `F`, or click the card | turns the card over; with reduced motion it swaps sides without the turn |

## How a card is made

1. **Form.** The number is hashed into an AGAR seed. AGAR picks a kind (blob, star, worm…) and a style (bands, topo, lit…) and draws a 57 × 57 grid of ink indices.
2. **Zoom.** Some kinds are small by nature (`colony`, `worm`, thin `topo` lines). If a specimen fills too little of the well, it's drawn again zoomed in (span 1.04 → 0.84 → 0.68 → 0.56). It stops before any ink reaches the edge of the well, so a form is never cut.
3. **Inks.** AGAR's inks are ranked from dark to light and mapped onto the card's plates. A common card alternates *ink, paper, ink…*, so bands stay as stripes, but only when that keeps at least half the form. Otherwise every dark rank takes the ink.
4. **Two plates from one.** If a card should print two or three inks but its specimen has only one, the shape is split into bands by depth: rim first, then inward. A gilded card gets a dark rim and gold leaf inside. A form only a cell or two across can't hold bands, so its plates are mixed by stochastic dither.
5. **Register.** On rare and gilded cards, one plate is shifted by 1 or 2 cells.
6. **Name.** See below.

## Names

Every card has an invented Latin binomial, and all 9,999 are different. The genus grows from the specimen's kind and the epithet from its style, so a name hints at the form:

| | from | parts |
| --- | --- | --- |
| genus | kind | a root for the shape (`worm` → *Verm-, Nemat-, Lumbr-, Helm-*), a linking syllable (*-ul-, -er-, -an-…*), an ending (*-ella, -ium, -ops, -ites…*) |
| epithet | style | an adjective for the inking (`bands` → *vittat-, zonat-…*; `spots` → *maculat-, guttat-…*), agreeing in gender with the genus |
| *aureo-* | rarity | gilded cards only: *Plasmanites aureolucidus* |

For example: No. 1 *Fabacina virgata* (a pill in stripes), No. 158 *Lumbroropsis taeniata* (a worm in bands).

AGAR draws a specimen's kind and style from the first two numbers of its seed, before any shape exists. So the names of all 9,999 cards can be settled in one pass of about 20 ms, without drawing a single specimen. They're drawn in number order, and a name that is already taken is drawn again, so a lower number always keeps the first claim. The linking syllable keeps most names off real genera. `names.js` also blocks a list of real genera these parts could spell, and a few letter runs. The list isn't exhaustive.

## Frames

The frame's metal shows the rarity. The four metals differ in value and in texture, so they read apart even at album size (34 × 50 px):

| rarity | metal | finish | corners |
| --- | --- | --- | --- |
| common | pewter | matte and dark | none |
| uncommon | copper | brushed along the rows | a square |
| rare | silver | bright and cool, diagonal glints | rivets |
| gilded | gold | sparkle, a second gold hairline | rosettes |

`tools/ladder.html` shows one card of each rarity, plus a strip of album-size thumbnails:

![One card of each rarity, and a strip of album-size thumbnails](assets/readme/ladder.jpg)

## Check

```bash
node tools/check.mjs
```

The check builds all 9,999 cards twice. It fails if:

- the two runs differ;
- a rarity count is off;
- a card is nearly blank (under 2% inked, or smaller than 30% of the well);
- a card has fewer inks than its rarity needs, or gold appears off a gilded card;
- the register doesn't match the rarity;
- a name repeats, doesn't fit the card, is blocked, or uses *aureo-* off a gilded card;
- the kind and style that `species(n)` predicts differ from what AGAR drew;
- over ten years of dates, a pack has fewer than 4 different cards, has no uncommon or better, or comes out differently on two calls;
- opening the same day twice changes the album;
- a known album earns the wrong seals (empty, one card, a gilded card, a full page and 29 of 30, the short last page, a 7-day streak with and without a gap, a streak across new year, a full album);
- an album doesn't survive the trip through a share link (empty, one card, the last card, full, and six random sizes), a link isn't URL-safe, or a damaged link is accepted;
- any card differs from `tools/golden.txt`, the stored hash of every card.

After a deliberate change, run `node tools/check.mjs --update` and commit the new `golden.txt` with it.

## Rarity

The ladder is exact: a seeded shuffle of 1…9,999 picks which numbers get each rank, so the counts never drift.

| rarity | share | cards | frame | specimen |
| --- | --- | --- | --- | --- |
| common | 70% | 6,999 | pewter | one ink |
| uncommon | 22% | 2,200 | copper | two inks |
| rare | 7% | 700 | silver | up to three inks, off register |
| gilded | 1% | 100 | gold leaf | gold leaf and one dark ink, off register |

Palette: paper `#f2ead8`, blue `#1d3b8f`, red `#e0452e`, green `#2f7a4a`, gold `#e8c547`.

## Files

| file | what it is |
| --- | --- |
| `holotype.js` | `card(n)`: seed, rarity, ink map, name and the specimen grid. Pure, runs in Node. |
| `names.js` | genus roots, endings, epithet stems and the blocklist |
| `render.js` | `drawFront(ctx, card, scale)` and `drawBack(ctx, scale)` on a 75 × 110 cell grid |
| `pack.js` | `packFor(day)`, `dayKey()`, `recentDays()`. Pure, runs in Node. |
| `album.js` | load, save and open a pack into the album (`localStorage`) |
| `share.js` | `encode(numbers)` and `decode(string)` for album links. Pure, runs in Node. |
| `export.js` | PNG downloads: `cardPNG(n, side)` and `packPNG(day)` |
| `seals.js` | `seals(album)` and `newSeals(before, after)`. Pure, runs in Node. |
| `ui.js` | DOM helpers: a card canvas, a card that turns over, the nav count |
| `style.css` | shared page style and the turn-over card |
| `index.html` | the daily pack (an old `?n=` link goes on to the card page) |
| `album.html` | the album |
| `card.html` | one card by number |
| `tools/check.mjs` | checks all 9,999 cards (see above) |
| `tools/ladder.html` | the four rarities, full size and album size |
| `tools/golden.txt` | one hash per card, plus a total |
| `vendor/agar.js` | the specimen engine from [AGAR](https://github.com/saulofilho/AGAR), an unchanged copy pinned at commit `2fbc145` |
| `tools/icons.mjs` | draws the favicons from card No. 4 (Node, no dependencies) |
| `tools/og.html` | draws the 1200 × 630 share image |
| `tools/demo.html` | fills a demo album for the screenshots; runs only on localhost |
| `tools/shots.sh` | captures the share image and the README images with headless Chrome |
| `assets/` | `icon.svg`, `icon-32.png`, `icon-180.png`, `og.png`, and `readme/` |
| `.nojekyll` | tells GitHub Pages to serve the files as they are |
| `tools/sync-agar.sh` | copies `agar.js` again from the sibling folder and prints its commit |

The specimens come from AGAR because its engine returns ink *indices* per cell and an offset per plate, so one ink, two inks and off register are just different ink maps over the same shape. The copy is pinned because a number must keep its card: re-syncing AGAR is a deliberate change (see "Stability" in the plan).

## Images

The favicon is card No. 4's specimen in a blue frame. The share image and the README images are drawn by the pages themselves. With the server running on port 9133, from the `holotype` folder:

```bash
node tools/icons.mjs
```

```bash
sh tools/shots.sh
```

`shots.sh` uses a throwaway Chrome profile. The pack and album shots load a demo album (the last seven days' packs and the first page of numbers) from `tools/demo.html`, which refuses to run anywhere but localhost. Your own album is never touched. The pack shot shows the pack of the day the script runs.

## Deploying to GitHub Pages

The site is the repository's root, with no build step:

1. Push `main` to `saulofilho/holotype`.
2. In the repository's **Settings → Pages**, set **Source** to *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. The site appears at <https://saulofilho.github.io/holotype/>.

Every link is relative, so the pages work under the `/holotype/` path. The share tags point at `https://saulofilho.github.io/holotype/`. A card, a pack and an album need nothing from a server. An album lives in each visitor's own browser.
