# HOLOTYPE

**A collection of 9,999 generated specimens, one for each number.** In botany a holotype is the single specimen that defines a species. Here every number from 1 to 9,999 is one: its form, inks, rarity and invented Latin name all come from the number, and they are always the same.

Status: **phase 0, a proof.** One page draws the front and back of card No. N. See [PLAN.md](PLAN.md) for the phases ahead: daily packs, an album kept on the device, PNG export and shareable albums.

## Run

Plain HTML and ES modules, no build step, no dependencies. Serve the folder:

```bash
python3 -m http.server 9133 --bind 127.0.0.1 --directory holotype
```

Open <http://127.0.0.1:9133/?n=42>. Use the arrows to step through numbers, or **Random**.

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
| `render.js` | `drawFront(ctx, card, scale)` and `drawBack(ctx, scale)` on a 75 × 110 cell grid |
| `index.html` | the proof page, `?n=` picks the card |
| `vendor/agar.js` | the specimen engine from [AGAR](https://github.com/saulofilho/AGAR), an unchanged copy pinned at commit `2fbc145` |
| `tools/sync-agar.sh` | copies `agar.js` again from the sibling folder and prints its commit |

The specimens come from AGAR because its engine returns ink *indices* per cell and an offset per plate, so one ink, two inks and off register are just different ink maps over the same shape. The copy is pinned because a number must keep its card: re-syncing AGAR is a deliberate change (see "Stability" in the plan).
