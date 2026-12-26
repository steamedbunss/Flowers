// What comes into the Jar through the open lid, and goes out again: mold spores and fungus gnats. Only numbers, no
// drawing, so checks/check_jar.py can run it in node; the gnats are drawn by web/jar/gnats.js. The facts: README, Jar Garden.
//   Spores float in every room. A few are in the soil from the start and more come in with the room's air; they only grow where it stays
//   wet (makeJarCare's mold). With the lid shut they settle and most of them die.
//   Now and then a gnat finds its way in through the open lid, drawn by moist soil, and lays its eggs in the soil's surface:
//   3 to 6 days to a larva, one to two weeks to a pupa, 4 or 5 days more to a gnat, which lives for about a week. In dry soil
//   they fail. The larvae live on fungi and rotting leaves; only many of them harm the roots.
//   spores  0..1      eggs, larvae, pupae, gnats  how many of each      wait  how many more hours the lid can be open before the next comes      came  how many have
function makeJarGuests() {
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, STEP = 0.25, DAY = 24;
  const SOIL_SPORES = 0.25, BLOW_IN = 40, SETTLE = 45 * DAY;   // the soil's own; hours with the lid open until there are as many as in the room, and with it shut until few are left
  const RARE = 200;                       // open hours between two gnats, on average, while the soil is wet enough to draw them
  const EGG = 4.5 * DAY, LARVA = 11 * DAY, PUPA = 4.5 * DAY, GNAT = 7 * DAY, LAID = 8 / DAY;   // hours each stage takes; eggs a gnat lays an hour (half of them are females)
  const FOOD = 3.2, LEAVE = 30;           // how many larvae the soil feeds well; hours with the lid open until most gnats have flown out
  const draw = (seed, k) => { let x = Math.imul((seed ^ (0x6d2b79f5 * (k + 1))) >>> 0, 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return -Math.log(1 - ((x ^ (x >>> 16)) >>> 0) / 4294967296) * RARE; };   // (the same jar, the same visitors)
  const fresh = (seed = 0) => ({ spores: SOIL_SPORES, eggs: 0, larvae: 0, pupae: 0, gnats: 0, wait: draw(seed, 0), came: 0 });

  // On by h hours. now: {lid: 0..1, soil: %, mold, rot: 0..1, seed}
  function step(v, h, now) { for (let left = h; left > 1e-9; left -= STEP) one(v, Math.min(left, STEP), now); }
  function one(v, h, { lid, soil, mold = 0, rot = 0, seed = 0 }) {
    const open = lid > 0.5 ? 1 : 0, moist = clamp01((soil - 38) / 9);
    v.spores += open ? (1 - v.spores) * (1 - Math.exp(-h / BLOW_IN)) : (Math.max(SOIL_SPORES, mold) - v.spores) * (1 - Math.exp(-h / SETTLE));
    v.wait -= h * open * (0.04 + 0.96 * clamp01((soil - 30) / 14));
    if (v.wait <= 0) { v.gnats += 1; v.came++; v.wait = draw(seed, v.came); }
    const laid = v.gnats * LAID * moist * h, hatch = v.eggs * h / EGG, spin = v.larvae * h / LARVA, fly = v.pupae * h / PUPA;
    const dryEggs = v.eggs * (1 - moist) * 0.6 * h / DAY, starve = v.larvae * (0.35 * v.larvae / (FOOD * (1 + mold + rot)) + 0.5 * (1 - moist)) * h / DAY;
    v.eggs = Math.max(0, v.eggs + laid - hatch - dryEggs);
    v.larvae = Math.max(0, v.larvae + hatch - spin - starve);
    v.pupae = Math.max(0, v.pupae + spin - fly);
    v.gnats = Math.max(0, v.gnats + fly - v.gnats * h * (1 / GNAT + open / LEAVE));
    if (v.gnats < 0.35 && v.eggs + v.larvae + v.pupae < 1.5) v.gnats = v.eggs = v.larvae = v.pupae = 0;   // (the last one)
  }
  const many = v => Math.round(v.gnats), pest = v => v.gnats + 0.3 * (v.larvae + v.pupae) + 0.1 * v.eggs;   // how many there are to see; for the Autos, with their brood
  return { fresh, step, many, pest };
}
if (typeof module !== 'undefined') Object.assign(module.exports, { makeJarGuests });
