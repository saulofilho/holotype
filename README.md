# HOLOTYPE

**A collection of 9,999 generated specimens, one for each number.** In botany a holotype is the single specimen that defines a species. Here every number from 1 to 9,999 is one: its form, inks, rarity and invented Latin name all come from the number, and they are always the same.

Status: **phase 2.** One page draws card No. N, front and back, and turns it over on a click. Each card has a unique invented name, and its frame shows its rarity. A Node check guards all 9,999 cards. See [PLAN.md](PLAN.md) for the phases ahead: daily packs, an album kept on the device, PNG export and shareable albums.

## Run

Plain HTML and ES modules, no build step, no dependencies. Serve the folder:

```bash
python3 -m http.server 9133 --bind 127.0.0.1 --directory holotype
```

Open <http://127.0.0.1:9133/?n=42>.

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

`tools/ladder.html` shows one card of each rarity, plus a strip of album-size thumbnails.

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
| `index.html` | the card page, `?n=` picks the card |
| `tools/check.mjs` | checks all 9,999 cards (see above) |
| `tools/ladder.html` | the four rarities, full size and album size |
| `tools/golden.txt` | one hash per card, plus a total |
| `vendor/agar.js` | the specimen engine from [AGAR](https://github.com/saulofilho/AGAR), an unchanged copy pinned at commit `2fbc145` |
| `tools/sync-agar.sh` | copies `agar.js` again from the sibling folder and prints its commit |

The specimens come from AGAR because its engine returns ink *indices* per cell and an offset per plate, so one ink, two inks and off register are just different ink maps over the same shape. The copy is pinned because a number must keep its card: re-syncing AGAR is a deliberate change (see "Stability" in the plan).
