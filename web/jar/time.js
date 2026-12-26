// The Jar's time. It ages by the calendar, an hour an hour, also while the page is closed; it can also run by days or by
// months (web/jar/main.js). This takes the whole jar on by many hours at once, as if it had been watched: the light through the
// blinds and the lamp's, the air, the plants, and what lives with them, with every control as it is set, or doing what its Auto would. A year takes
// about a tenth of a second. Only numbers, no drawing, so checks/check_jar.py can run it in node.
//   j: the jar (main.js's own): {roomy (jarRoominess; none: the jar's), air, care, guests, shaken (makeJarSpin), seed, speeds, days, open and want (the blinds), auto, lamp (how bright, 0..100), lampAuto, ac, acAuto, ajar, lidAuto,
//     mistAuto, watering, rest, trimAuto}; it is changed
//   sky(k): what it is like outside k hours from now: {hour, sun, strength, daylight (makeJarClimate's outside), temp: °C}
function makeJarTime(CLIMATE, AIR, CARE, GUESTS, SPIN) {
  const STEP = 0.25;   // hours: how often the Autos look
  const zero = () => ({ hours: 0, mists: 0, poured: 0, trims: 0, airings: 0, died: [], came: 0 });
  const rotOf = j => Math.min(1, CARE.rotOf(j.care) + 0.5 * SPIN.litterOf(j.shaken));
  // What the air, the plants and the guests need to know of each other and of the light.
  const airNow = (j, q, light) => ({ out: q.temp, direct: light.direct, soft: light.soft, lamp: light.lamp, target: j.ac, leaf: CARE.leafOf(j.care), rot: rotOf(j), days: j.days, ...j.roomy }), wide = j => j.ajar || !!(j.roomy && j.roomy.bare);   // wide: the room's air comes in: the lid is ajar, or there is none
  const careNow = (j, light) => ({ soil: j.air.soil, humid: AIR.humidity(j.air), air: j.air.air, direct: light.direct, soft: light.soft, lamp: light.lamp, fog: j.air.fog, lid: wide(j) ? 1 : 0, co2: j.air.co2, spores: j.guests.spores, larvae: j.guests.larvae, speeds: j.speeds,
                                    lean: SPIN.ALL.map(i => SPIN.leanOf(j.shaken, i)), loose: j.shaken.loose, litter: SPIN.litterOf(j.shaken), upset: j.shaken.upset });
  const guestsNow = j => ({ lid: wide(j) ? 1 : 0, soil: j.air.soil, mold: j.care.mold, rot: rotOf(j), seed: j.seed });

  // The scissors, from their share p to q (0..1): what is brown, dead or broken comes off, what came loose is pressed in where it lies, and young plants take the dead ones' places.
  function tidy(j, p = 0, q = 1) {
    const dead = j.care.dead.slice(); CARE.trim(j.care, p, q); SPIN.tidy(j.shaken, j.care, p, q); dead.forEach((d, i) => { if (d && !j.care.dead[i]) SPIN.renew(j.shaken, i); });
  }
  function run(j, hours, sky, done = zero()) {   // done: what was done meanwhile, and which plants died: it is added to
    SPIN.land(j.shaken, j.care); const { air, care, guests } = j, dead = care.dead.slice(), came = guests.came, open = j.auto ? null : j.want ?? j.open, set = care.set || 0, bare = !!(j.roomy && j.roomy.bare);
    for (let k = 0; k < hours - 1e-9; k += STEP) {
      const h = Math.min(STEP, hours - k), q = sky(k);
      const light = CLIMATE.lightIn(open ?? ((q.blinds ??= [])[set] ??= CLIMATE.autoBlinds(q.sun, q.strength, q.daylight, set)), q.sun, q.strength, q.daylight);
      if (j.lampAuto) j.lamp = CLIMATE.autoLamp(q.hour, light, j.lamp);
      light.lamp = CLIMATE.lampLight(j.lamp);
      if (j.acAuto) j.ac = AIR.autoTarget(q.hour);
      if (j.lidAuto && !bare) { const to = AIR.autoLid(air, q.hour, care.mold, GUESTS.pest(guests), j.roomy && j.roomy.vent); if (to && !j.ajar) done.airings++; j.ajar = to; }
      j.rest = Math.max(0, j.rest - h);
      if (j.mistAuto && j.rest <= 0) { const on = j.watering; j.watering = AIR.autoMist(air, on, GUESTS.pest(guests), bare); if (j.watering) { AIR.mist(air, 1, bare); done.mists++; if (!on) done.poured++; j.rest = 1; } }
      if (j.trimAuto && (CARE.autoTrim(care) || SPIN.autoTidy(j.shaken))) { tidy(j); done.trims++; }
      AIR.step(air, h, { ...airNow(j, q, light), lid: wide(j) ? 1 : 0 });
      CARE.step(care, h, careNow(j, light)); GUESTS.step(guests, h, guestsNow(j)); SPIN.settle(j.shaken, h, care, air);
      care.dead.forEach((x, i) => { if (x && !dead[i]) done.died.push(i); dead[i] = x; });
      j.days += h / 24;
    }
    done.hours += hours; done.came += guests.came - came;
    return done;
  }
  return { run, tidy, zero, wide, airNow, careNow, guestsNow };
}
if (typeof module !== 'undefined') Object.assign(module.exports, { makeJarTime });
