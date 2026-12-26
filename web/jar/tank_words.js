// What the Jar tells of what is made of flat glass (web/jar/vessels.js): the two tanks, the Wardian case and the greenhouse hold the same six plants as the jar, so it is mostly told in the same words (web/jar/words.js), with
// each one's own name for things, and what is different there. The aquarium has a lid, too. The other tank opens at the front, and its vents always let some air through. In the case a part of the roof opens, in the greenhouse a
// vent in it. The many-sided one is a small open terrarium with the open bowl's plants, and so has its words. Where the facts come from: README, Jar Garden.
//   set: the jar's words; bowl: the open bowl's; onAuto: as in words.js; SOIL: the soil's number among the parts
function makeJarTankWords(set, bowl, onAuto, SOIL) {
  // Everything that is told, through say: texts, lists of them and what gives them; numbers, and what decides whether a fact fits, stay as they are
  const told = (x, say, deep = false) => typeof x === 'string' ? say(x) : Array.isArray(x) ? x.map(y => typeof y === 'function' ? y : told(y, say, true)) : typeof x === 'function' ? (deep ? x : (...how) => told(x(...how), say, true)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, told(y, say)])) : x;
  const named = what => text => text.replace(/\bjar\b/g, what), upTo = (top, text) => text.replace(/\b(at|reaches|to) the lid\b(?! until)/g, `$1 the ${top}`), tank = named('tank'), door = text => upTo('top', tank(text)).replace(/\blid is ajar\b/g, 'door is open').replace(/\blid\b/g, 'door');
  const opens = (what, part) => text => upTo('roof', named(what)(text)).replace(/\blid is ajar\b/g, `${part} is open`).replace(/\blid\b/g, part), missed = what => ['While you were away', `The ${what} went on growing. This is what you missed, day by day.`, ''];
  const own = (say, more, what = 'tank') => { const { NAMES, PARTS, TROUBLE, NOW, EVENTS, GROWING, FACTS, START } = set; const all = told({ PARTS, TROUBLE, NOW, EVENTS, GROWING, FACTS, START }, say); return { ...all, NAMES, what, watered: 'misted', say, ...more(all) }; };
  const AQUARIUM = own(tank, all => ({
    AWAY: ['While you were away', 'The tank went on growing. This is what you missed, day by day.', ''],
    EVENTS: { ...all.EVENTS, ajar: ['The lid is pushed back', ...all.EVENTS.ajar.slice(1)],
      shut: ['The lid is shut', 'Now hardly any water gets out. What the leaves breathe out runs back into the soil.', '', SOIL],
      water: ['Auto mists the tank', 'The soil was nearly dry. The lid only lies on the glass, so a little damp air always gets out.', '', SOIL] },
    START: [['Six plants in a fish tank', 'Under its glass lid it is almost a small world of its own: the water goes round and round inside.'], all.START[1]],
  }));
  const VENTS = ['Vents under the door', 'Room air comes in through them, rises and leaves through the mesh at the top. That keeps the glass mostly clear.', null];
  const TANK = own(door, all => ({
    AWAY: ['While you were away', 'The tank went on growing. This is what you missed, day by day.', ''],
    EVENTS: { ...all.EVENTS,
      clear: ['The glass clears', 'Daylight warms the glass, the drops turn back into vapor, and the vents let some of it out.', '', null],
      shut: ['The door is shut', 'The air inside gets damp again. A little of it always leaves through the vents.', '', SOIL],
      water: ['Auto mists the tank', 'The soil was nearly dry. Some damp air always leaves through the vents, so this tank wants a few sprays about once a month.', '', SOIL],
      extra: ['A little extra water', 'The soil had enough already. This tank wants a few sprays about once a month.', '', SOIL] },
    FACTS: [VENTS, ...all.FACTS.filter(([title]) => title !== 'Its own rain')],
    START: [['Six plants behind a door', 'This tank opens at the front. Vents under the door and mesh at the top keep its glass mostly clear.'], all.START[1]],
  }));
  const CASE = own(opens('case', 'roof'), all => ({
    AWAY: missed('case'),
    EVENTS: { ...all.EVENTS, shut: ['The roof is shut', 'Now hardly any water gets out. What the leaves breathe out runs back into the soil.', '', SOIL] },
    FACTS: [['It began with a moth', 'In 1829 the London doctor Nathaniel Ward kept a moth\u2019s chrysalis in a bottle of damp soil. A fern came up in there, so he had a glass case built.', null],
      ['Ferns at sea', 'In 1833 two such cases, full of British ferns and grasses, sailed to Sydney for several months. The plants were still in good condition.', null],
      ['Tea in glass cases', 'In the 1840s, 20,000 tea plants traveled from China to India in Wardian cases. The glass kept the salt spray off and the water in.', null], ...all.FACTS],
    START: [['Six plants in a Wardian case', 'In the 19th century, cases like this stood in many drawing rooms. Shut, their water goes round and round inside.'], all.START[1]],
  }), 'case');
  const HOUSE = own(opens('greenhouse', 'vent'), all => ({
    AWAY: missed('greenhouse'),
    EVENTS: { ...all.EVENTS,
      clear: ['The glass clears', 'Daylight warms the glass and the drops turn back into vapor. A little of it leaves between the many small panes.', '', null],
      shut: ['The vent is shut', 'The air inside gets damp again. A little of it always leaves between the panes.', '', SOIL],
      water: ['Auto mists the greenhouse', 'The soil was nearly dry. Some damp air always leaves between the small panes, so it wants a few sprays about every ten days.', '', SOIL],
      extra: ['A little extra water', 'The soil had enough already. This greenhouse wants a few sprays about every ten days.', '', SOIL] },
    FACTS: [['A window in the roof', 'Warm air rises, so a vent in the roof does more than one in the side. In the sun, a shut greenhouse soon gets too hot.', null],
      ['Wax opens windows', 'In many large greenhouses the vents open by themselves: wax in a cylinder swells as it gets warm, and pushes them up.', null],
      ...all.FACTS.filter(([title]) => title !== 'Its own rain').map(f => f[0] === 'Soft light is best' ? [f[0], 'Bright light without direct sun suits all six plants. In the sun, the glass keeps the heat in.', ...f.slice(2)] : f)],
    START: [['Six plants in a greenhouse', 'White steel, many small panes and a vent in the roof. Shut, it keeps the air damp, as these plants like it.'], all.START[1]],
  }), 'greenhouse');
  // (the open bowl's words. What it was called there, and where its strings of pearls hang)
  const round = text => text.replace(/\bbowl\b/g, 'terrarium').replace(/\b(over|hang over) the rim\b/g, '$1 the edge'), theirs = Object.fromEntries(Object.entries(bowl).map(([k, x]) => [k, k === 'NAMES' || k === 'hot' || k === 'gnats' || typeof x === 'string' ? x : told(x, round)]));
  const MANY = { ...theirs, what: 'terrarium', say: round, AWAY: missed('terrarium'),
    PARTS: theirs.PARTS.map(p => p.name === 'Air' ? { ...p, text: 'One of its sides is open, so its plants live in the room\u2019s own air.' } : p),
    FACTS: [['Twelve sides', 'This shape is a dodecahedron: twelve faces, all the same, with five edges each. One of them is left out, so that air gets in.', null],
      ['Open or shut', 'Open terrariums suit succulents, because damp air can leave. Plants from the rainforest do better in a shut one.', null], ...theirs.FACTS.filter(([title]) => title !== 'A garden in a dish')],
    START: [['Six plants behind eleven panes', 'The twelfth side is open. The plants store water in thick leaves and stems, and like much light and soil that dries out.'], theirs.START[1]] };
  return { aquarium: AQUARIUM, tank: TANK, case: CASE, greenhouse: HOUSE, geometric: MANY };
}
if (typeof module !== 'undefined') module.exports = { makeJarTankWords };
