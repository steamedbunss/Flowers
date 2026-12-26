// The Jar's light (makeJarClimate): where the sun stands outside the window, how much of it the blinds let in, what the lamp on the table
// adds, and what both do on Auto. Then its air (makeJarAir): warmth, fog and water. Only numbers, no drawing, so
// checks/check_jar.py can run it in node.
//
// Angles are radians. open: 100 slats flat (the most light), 0 shut. The slats turn with their room edge up,
// so turning them first takes the direct sun away and only then the soft light of the sky.
function makeJarClimate() {
  const RAD = Math.PI / 180, clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const SLAT = 0.108, PITCH = 0.1;            // a slat's depth and the distance between two (room units)
  const SHUT = 80 * RAD;                      // how far a shut slat is turned
  const RISE = 5.0, SET = 19.0;               // hours: the sun is up between them
  const HIGHEST = 34 * RAD, SIDEWAYS = 52 * RAD;   // its height at noon; how far to the side it rises and sets
  const DIRECT_OK = 0.22;                     // Auto: at most this much direct sun on the table (1: all of a clear noon's)
  const DIRECT_BOWL = 0.45;                   // and for the open bowl's plants, which like more of it: a jade plant wants some hours of it a day
  const LEAST_OPEN = 35;                      // Auto by day: never darker than this
  // The lamp: an LED one for plants. At full it gives them 0.6 of the brightest soft light: about 150 of the 250 µmol/m²s that a bright window
  // does (University of Minnesota Extension: lamps of 10 to 20 watts), and no warmth to speak of. By day Auto turns it on when hardly any light comes in, so that
  // the plants have their 12 to 14 hours of light (the same source, for leafy houseplants); at night it is off.
  const LAMP = 0.6, LAMP_HOURS = [7, 20], LAMP_AUTO = 80, DIM = 0.22, ENOUGH = 0.32;   // LAMP_AUTO: how bright it is then, %; DIM, ENOUGH: with less light from outside it goes on, with more it goes off again
  // The hour each time of day stands for when it was chosen by hand (the clock is not running the light then).
  const HOUR_OF = { dawn: 6.8, day: 11.0, dusk: 17.4, night: 0.0 };

  const tiltOf = open => SHUT * (1 - clamp01(open / 100));
  function sunAt(hour) {  // {up, el: its height, az: to the side (- left, + right)}
    const h = ((hour % 24) + 24) % 24, k = (h - RISE) / (SET - RISE);
    return { up: k > 0 && k < 1, el: HIGHEST * Math.sin(Math.PI * k), az: SIDEWAYS * (2 * k - 1) };
  }
  // What the hour and the Garden's weather make of it: strength, the sun's (0 behind clouds or down), and
  // daylight, how bright it is outside (0 night, 1 a clear day).
  const ease = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  function outside(hour, amounts, gloom) {
    const sun = sunAt(hour);
    const strength = ease(0.02, 0.22, sun.el) * clamp01(1.1 * (amounts.sun || 0)) * (1 - 0.92 * (amounts.overcast || 0)) * (1 - 0.7 * (amounts.mist || 0));
    return { sun, strength, daylight: ease(-0.16, 0.36, sun.el) * (1 - 0.5 * gloom) };
  }
  // The share of direct sun that passes between the slats: each slat's shadow across the gap to the next.
  function through(open, sun) {
    if (!sun.up) return 0;
    const slope = Math.atan(Math.tan(sun.el) / Math.cos(sun.az));   // its height, seen from the side
    return clamp01(1 - SLAT * Math.abs(Math.sin(tiltOf(open) + slope)) / (PITCH * Math.cos(slope)));
  }
  const gap = open => Math.max(0.03, clamp01(1 - SLAT * Math.sin(tiltOf(open)) / PITCH));   // and of the sky's soft light
  const lightIn = (open, sun, strength, daylight) => ({ direct: strength * through(open, sun), soft: daylight * gap(open) });
  function autoBlinds(sun, strength, daylight, set = 0) {   // set: which plants (web/jar/plants.js):  // as open as it can be without too much direct sun; shut at night
    if (daylight < 0.12) return 0;
    for (let open = 100; open > LEAST_OPEN; open -= 5) if (strength * through(open, sun) <= (set ? DIRECT_BOWL : DIRECT_OK)) return open;
    return LEAST_OPEN;
  }
  const lampLight = level => LAMP * clamp01((level || 0) / 100);   // level: how bright it is, 0 off .. 100
  const autoLamp = (hour, { direct, soft }, was) => hour >= LAMP_HOURS[0] && hour < LAMP_HOURS[1] && direct + soft < (was > 0 ? ENOUGH : DIM) ? LAMP_AUTO : 0;   // was: its level until now
  function describe({ direct, soft }) {
    if (direct > 0.3) return 'direct sun';
    if (direct + soft > 0.75) return 'bright light';
    if (direct + soft > 0.3) return 'soft light';
    return direct + soft > 0.08 ? 'dim light' : 'dark';
  }
  return { SLAT, PITCH, DIRECT_OK, DIRECT_BOWL, LEAST_OPEN, HOUR_OF, LAMP, LAMP_HOURS, LAMP_AUTO, tiltOf, sunAt, outside, through, gap, lightIn, lampLight, autoLamp, autoBlinds, describe };
}

// The jar's air and water, by the hour. The air conditioner holds the room; the jar follows the room and
// warms in the sun; its soil follows more slowly. Water goes up from the soil into the air and settles on the glass
// wherever that is colder than the soil: at night, or when the room is cooled quickly. When the glass is the warmer
// one it clears again. With the lid shut hardly any water is lost (the cork is not quite tight); with the lid ajar the
// damp air leaves, and over some weeks the soil dries.
// The air also holds what the leaves live on. The soil's small life, and at night the plants, breathe oxygen in and CO2 out; by day the
// leaves take the CO2 in again. Air is a fifth oxygen but only 0.05 % CO2, so the same breath that doubles the CO2
// hardly shows in the oxygen. (Measured in sealed dishes of seedlings: under 200 ppm by day, over 600 at night; README.)
//   room, air, ground  °C: the room, inside the jar, its soil        damp  the air's water, g/m3
//   fog    water on the glass: 0 clear, 1 heavy with drops           soil  its water, 0..100 %
//   lid    0 shut .. 1 ajar     ajar, shut  hours since it was opened, or closed
//   co2    ppm                  o2  %
// Another container (web/jar/vessels.js): size and mouth, its air and its opening against the jar's. A small one's gases change more quickly, and a narrow mouth lets less out.
// A tank's cover lies on loosely (gap: against the jar's cork), or it has vents which are always open (vent: how wide, against the jar's mouth).
// The open bowl (bare) has no lid at all: over it is the room's own air. Nothing ever settles on its glass, and its gritty soil dries in two to three weeks, sooner in warmth and in bright light. (How fast was not to be found as a number; it follows from how often succulents
// indoors want water: README, Jar Garden.) It is watered on the soil, not sprayed: soaked and then left to dry, which is what its plants want.
function makeJarAir() {
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, STEP = 0.05;   // hours: the longest step at once
  const AC = { low: 16, high: 30, day: 23, night: 18 };          // the air conditioner's range, and its Auto (the nerve plant wants 17 or more)
  const POWER = 7, LEAK = 40;             // °C an hour it can move the room; hours the room takes to follow the air outside without it
  const SUN = 15, SKY = 1.6;               // °C an hour full direct sun, and the brightest soft light, warm the jar
  const WARM = 1.4;                       // °C that bright daylight warms the glass itself, so that fog doesn't last through the day (a cold room takes it away again)
  const FOG_WATER = 2.5;                  // % of the soil's water that a heavy fog holds
  const DRIES = 0.11, SEEPS = 0.09 / 24;  // how fast the soil loses water through the open mouth (against how fast the fog goes), and % an hour past the shut cork
  // The gases, for a jar of about 36 liters: ppm of CO2 an hour that the soil breathes out (fresh soil: more, for some
  // months), that a jar full of leaves does, and that these take in at most; air changes an hour past the cork, and with the lid ajar
  const ROOM = { co2: 500, o2: 20.9 }, SOIL_BREATH = 100, FRESH_BREATH = 200, LEAF_BREATH = 60, LEAF_TAKES = 1100, HALF = 300, SEEP = 0.05, DRAFT = 2.5;
  const MIST = { soil: 7, fog: 0.12 };    // what one misting adds to the soil and to the glass
  const HEAVY = 0.65, CLEARED = 0.12, HOT = 29.5, AIRING = 1, WEEK = 7 * 24, SOAKED = 82;   // the lid's Auto (hours)
  const DRY = 42, MOIST = 56, DRIER = 40; // the mist's Auto: from below DRY up to MOIST; with gnats, up to DRIER

  const BOWL = { dries: 0.050, pour: 11, dry: 11, moist: 32, soil: 27 };   // % of water an hour it loses from soil a quarter full; what one watering adds; its Auto: from below dry up to moist; and what fresh soil has
  const holds = t => 216.7 * 6.112 * Math.exp(17.62 * t / (243.12 + t)) / (273.15 + t);   // the most water air at t °C can hold, g/m3 (Magnus)
  const fresh = (bare = false) => ({ room: 21, air: 21, ground: 21, damp: bare ? 9 : 16, fog: 0, soil: bare ? BOWL.soil : 62, lid: 0, ajar: 0, shut: 0, warm: 0, co2: ROOM.co2, o2: ROOM.o2 });
  const glassOf = (s, out) => 0.6 * s.room + 0.4 * s.air - 0.03 * clamp01((s.room - out) / 30) * 30 + s.warm;   // (a cold window near by cools it)
  const humidity = s => Math.min(1, s.damp / holds(s.air));

  // On by h hours. now: {out: °C outside, direct, soft: the light coming in, lamp: the lamp's (makeJarClimate), target: °C, lid: 0..1;
  // leaf: how much living leaf there is, 0..1, rot: how much dead, days: the soil's age (makeJarCare's leafOf, rotOf)}
  function step(s, h, now) {
    for (let left = h; left > 1e-9; left -= STEP) one(s, Math.min(left, STEP), now);
  }
  function one(s, h, { out, direct, soft, lamp = 0, target, lid, leaf = 0, rot = 0, days = 0, size = 1, mouth = 1, bare = false, vent = 0, gap = Math.sqrt(mouth) }) {
    if (bare) lid = 1; const open = Math.max(lid * mouth, vent);   // (gap: how long the seam round the lid is)
    s.lid = lid; s.warm = WARM * clamp01(soft + 0.5 * direct) * clamp01((s.room - 18) / 4);
    if (lid > 0.5) { s.ajar += h; s.shut = 0; } else { s.shut += h; s.ajar = 0; }
    const by = target - s.room;
    s.room += Math.sign(by) * Math.min(Math.abs(by), POWER * h * Math.min(1, 0.15 + Math.abs(by) / 1.5)) + (out - s.room) * h / LEAK;
    const quick = bare ? 6 : 1.25 + 1.6 * open;       // (an open jar follows the room faster)
    s.air += (s.room - s.air) * (1 - Math.exp(-quick * h)) + (SUN * direct + SKY * soft) * h;
    s.ground += (0.6 * s.air + 0.4 * s.room - s.ground) * (1 - Math.exp(-h / 4.5));
    if (bare) {
      s.damp = 0.5 * holds(s.room); s.fog = 0; const light = direct + 0.8 * (soft + lamp);
      s.soil = Math.max(0, s.soil - BOWL.dries * h * Math.pow(s.soil / 25, 0.8) * (0.7 + 0.8 * light) * Math.pow(2, (s.ground - 21) / 12)); s.co2 += (ROOM.co2 - s.co2) * (1 - Math.exp(-6 * h)); s.o2 += (ROOM.o2 - s.o2) * (1 - Math.exp(-6 * h)); return;
    }
    // the air's water settles between what the soil gives, what the glass takes or gives back, and the open lid
    const up = 1, on = 1.1, away = 1.5 * open, wet = holds(s.ground) * 0.985 * Math.min(1, 0.55 + 0.45 * s.soil / 25), cold = holds(glassOf(s, out)), room = 0.5 * holds(s.room);
    const settle = g => (up * wet + g * cold + away * room) / (up + g + away);
    let g = on, damp = settle(g);
    if (damp < cold) { g = on * Math.min(1, s.fog / 0.08); damp = settle(g); }
    s.damp = damp;
    const RATE = 0.040, run = 0.18 * Math.max(0, s.fog - 0.62) * h;   // (heavy fog gathers into drops that run down to the soil)
    const caught = Math.max(-s.fog, RATE * g * (damp - cold) * (damp < cold ? 1.7 : 1) * h), lost = DRIES * RATE * away * (damp - room) * h;
    s.fog += caught - run;
    s.soil = Math.min(100, Math.max(0, s.soil - FOG_WATER * (caught + lost - run) - SEEPS * gap * h * Math.min(1, s.soil / 10)));
    // what is breathed out, what the leaves take in, and what blows in and out
    const lit = direct + 0.8 * (soft + lamp), warm = Math.pow(2, (s.ground - 21) / 10), was = s.co2, change = (SEEP * gap + DRAFT * open) / size;
    const breath = warm * ((SOIL_BREATH * (1 + 1.5 * rot) + FRESH_BREATH * Math.exp(-days / 60)) * clamp01(s.soil / 30) + LEAF_BREATH * leaf) / size, takes = LEAF_TAKES * leaf * lit / (lit + 0.6) / size;
    s.co2 = (was + h * (breath + change * ROOM.co2)) / (1 + h * (change + takes / (was + HALF)));
    s.o2 += h * change * (ROOM.o2 - s.o2) - (s.co2 - was + h * change * (s.co2 - ROOM.co2)) / 1e4;   // (for each CO2 out, one oxygen in)
  }
  function mist(s, share = 1, bare = false) {  // (share: of one misting)
    if (bare) { s.soil = Math.min(100, s.soil + BOWL.pour * share); return; }
    s.soil = Math.min(100, s.soil + MIST.soil * share); s.fog = Math.min(1.2, s.fog + MIST.fog * share);
  }

  // The Autos: each says what it wants now.
  // With gnats about, the soil is kept drier than they need (web/jar/guests.js): the lid stays open until it is, and the mister waits.
  const autoTarget = hour => hour >= 7 && hour < 20 ? AC.day : AC.night;
  function autoLid(s, hour, mold = 0, gnats = 0, vent = 0) {  // open (true) while the glass is heavy with fog, in great heat, with mold, gnats or soaked soil, and an hour a week for fresh air
    if (s.lid > 0.5) return s.air > HOT - 2.5 || s.fog > CLEARED || s.ajar < AIRING || s.soil > SOAKED - 8 || mold > 0.02 || (gnats > 1 && s.soil > DRIER);
    return s.fog > HEAVY || s.air > HOT || s.soil > SOAKED || mold > 0.12 || (gnats > 3 && s.soil > DRIER + 3) || (!vent && s.shut > WEEK && hour >= 10 && hour < 16);   // (vents change the air by themselves)
  }
  const autoMist = (s, watering, gnats = 0, bare = false) => bare ? s.soil < (watering && gnats < 0.2 ? BOWL.moist : BOWL.dry) : s.soil < (gnats > 0.2 ? (watering ? DRIER : DRIER - 3) : watering ? MOIST : DRY) && s.fog < 0.3;   // watering: it has begun and goes on
  const describe = fog => fog < 0.06 ? 'clear glass' : fog < 0.45 ? 'light fog' : fog < HEAVY ? 'foggy' : 'heavy fog';
  const soilWord = (soil, bare = false) => bare ? soil < 6 ? 'dry' : soil < 12 ? 'nearly dry' : soil < 38 ? 'moist' : soil < 50 ? 'wet' : 'soaked' : soil < 25 ? 'dry' : soil < DRY ? 'nearly dry' : soil < 78 ? 'moist' : soil < 92 ? 'wet' : 'soaked';
  return { AC, BOWL, HEAVY, DRY, MOIST, DRIER, FOG_WATER, MIST, ROOM, holds, fresh, glassOf, humidity, step, mist, autoTarget, autoLid, autoMist, describe, soilWord };
}
if (typeof module !== 'undefined') module.exports = { makeJarClimate, makeJarAir };
