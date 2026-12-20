// HOLOTYPE: invented binomials. The genus grows from the specimen's kind,
// the epithet from its style, so a name hints at the form: a worm in bands
// might be "Vermulella vittata". Pure, no DOM.

// genus roots per AGAR kind (Latin and Greek stems for the shape)
export const ROOTS = {
  blobs: ['Glob', 'Glom', 'Bull', 'Tuber'],
  arms: ['Brach', 'Actin', 'Chel', 'Dactyl'],
  star: ['Aster', 'Stell', 'Sider', 'Radi'],
  ring: ['Anul', 'Cycl', 'Circ', 'Torqu'],
  amoeba: ['Amoeb', 'Rhiz', 'Plasm', 'Prot'],
  colony: ['Coen', 'Greg', 'Soci', 'Sporad'],
  worm: ['Verm', 'Nemat', 'Lumbr', 'Helm'],
  shard: ['Clast', 'Schist', 'Lamin', 'Spic'],
  cloud: ['Nebul', 'Nimb', 'Vapor', 'Fum'],
  pill: ['Capsul', 'Bacill', 'Fab', 'Ov'],
  disc: ['Disc', 'Orb', 'Numm', 'Scut'],
};
// a linking syllable keeps names off real genera
const INFIX = ['ul', 'er', 'an', 'il', 'or', 'ac', 'yl', 'en', 'ot', 'im', 'ar', 'eth'];
// genus endings and their grammatical gender (the epithet agrees with it)
const SUFFIX = [
  ['ella', 'f'], ['ina', 'f'], ['aria', 'f'], ['ula', 'f'], ['opsis', 'f'], ['ia', 'f'],
  ['ium', 'n'], ['idium', 'n'], ['ema', 'n'],
  ['ops', 'm'], ['ites', 'm'], ['oides', 'm'],
];
const ENDING = { m: 'us', f: 'a', n: 'um' };

// epithet stems per AGAR style (first and second declension adjectives)
export const STEMS = {
  bands: ['vittat', 'zonat', 'taeniat', 'cingulat'],
  halo: ['coronat', 'nimbat', 'halonat', 'circumdat'],
  lit: ['lucid', 'nitid', 'fulgid', 'splendid'],
  glow: ['candid', 'igne', 'luminos', 'flamme'],
  topo: ['lineat', 'strigos', 'sulcat', 'gyrat'],
  spots: ['maculat', 'guttat', 'ocellat', 'punctat'],
  mosaic: ['tessellat', 'variegat', 'musiv', 'areolat'],
  lace: ['reticulat', 'cribros', 'fenestrat', 'cancellat'],
  stripes: ['striat', 'virgat', 'fasciat', 'lineolat'],
  halftone: ['punctulat', 'granulat', 'pulverat', 'atomari'],
};

// Real genera these parts could spell, and letter runs to avoid. Not exhaustive:
// the infix already keeps most names off real ones.
export const BLOCK = new Set([
  'Globularia', 'Globulina', 'Asterina', 'Asteroides', 'Stellaria', 'Discina', 'Orbulina', 'Circaea',
  'Nebularia', 'Bacillaria', 'Actinella', 'Ovularia', 'Cyclopsis', 'Nummularia', 'Fumaria', 'Spicaria',
  'Laminaria', 'Rhizina', 'Capsularia', 'Tuberaria', 'Vermilia', 'Helminthia', 'Scutellaria',
]);
const BAD_RUNS = ['anus', 'penis', 'shit', 'fuck', 'cunt', 'nazi', 'rape', 'slut'];

export const MAX_GENUS = 13, MAX_EPITHET = 15;

// One name from a random source r(), or null when it breaks a rule.
export function makeName(r, kind, style, gilded) {
  const pick = (list) => list[Math.floor(r() * list.length)];
  const [suf, gender] = pick(SUFFIX);
  let genus = pick(ROOTS[kind]) + pick(INFIX) + suf;
  // no doubled vowel at the joins ("Torqu" + "ul" → "Torqul…", "Radi" + "ia" → "Radia")
  genus = genus.replace(/uu/g, 'u').replace(/ii/g, 'i').replace(/aa/g, 'a');
  let epithet = pick(STEMS[style]) + ENDING[gender];
  if (gilded) epithet = 'aureo' + epithet; // gold leaf shows in the name too
  const whole = (genus + ' ' + epithet).toLowerCase();
  if (genus.length > MAX_GENUS || epithet.length > MAX_EPITHET) return null;
  if (BLOCK.has(genus) || BAD_RUNS.some((b) => whole.includes(b))) return null;
  return `${genus} ${epithet}`;
}
