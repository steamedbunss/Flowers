// What the Jar tells: a few lines about each of its parts, for their labels (web/jar/labels.js), and its "What's
// happening" card: which message shows, and when. Only words and rules, no page, so checks/check_jar.py can run it in
// node. The facts and where they come from: README, Jar Garden.
//   A message: {key, kind (start, trouble, better, action, event, fact: the card's colour), title, text, note, part}
//   n, how things are: {now (as for makeJarCare's step), care, air (makeJarAir's), guests (makeJarGuests'), hours: how many went by so far, days: the
//     jar's age, day: the daylight 0..1, weather, lid: ajar?, lamp: how bright it is, 0..100, switched: how often that was done by hand, grown: 0..1, filled: how much of the jar the plants fill, up: whether the plants stand, seed, mists, trims, shakes: how
//     many so far, levels: how often it was shaken to level the soil, rough: how uneven that lies (cm), untidy: whether turning it left anything to tidy up, trimming: whether that is being done, rooted: how many broken pieces have grown on, rim: how hard it is being turned (makeJarSpin), mine: whether the last was by hand, auto: {blinds, lamp, ac, lid, mist, trim}, touch, pass: 'lapse', 'skip' or
//     'away' while many days go by at once, or null, passed: what the last of these brought (main.js)}, a new one each time
// The open bowl has other plants and is cared for otherwise: its words are in web/jar/bowl_words.js; those of what is made of flat glass are in tank_words.js; of(n) are those that fit (n.vessel: what they stand in).
function makeJarWords(CARE, AIR) {
  const SOIL = 6, PEBBLES = 7, MOLD = 8, AIRY = 9, GNATS = 10;   // the parts: the six plants in their order, then these
  const MANY = 4;   // so many gnats are told as trouble
  const ROUGH = 0.7;   // a turn that pulls this hard at the plants, in weights, is told as rough
  const PARTS = [
    { name: 'Lemon button fern', text: 'A small fern, rarely over 30 cm tall, with round leaflets like buttons. Brushed gently, it can smell faintly of lemon.', note: 'Likes damp air and soft light.' },
    { name: 'Nerve plant', text: 'It creeps over the floor of South American rainforests, where it is dim, warm and damp. Its white, pink or red veins gave it the name.', note: 'Likes damp soil, warmth and soft light.' },
    { name: 'Spike moss', text: 'Not a moss at all: it is a cousin of the ferns and has real roots. It spreads into a low, feathery mat.', note: 'Likes shade and damp soil. Direct sun scorches it.' },
    { name: 'Baby\u2019s tears', text: 'A tiny member of the nettle family, from Corsica and Sardinia. Its thin stems grow roots as they creep, so it spreads fast.', note: 'Likes damp soil. Trim it before it covers the others.' },
    { name: 'Creeping fig', text: 'A real fig from East Asia. Its stems grow small, sticky roots that hold on to walls and bark, and here to the glass.', note: 'Likes bright, soft light. Trim it when it reaches the lid.' },
    { name: 'Cushion moss', text: 'A true moss, so it has no real roots. Clear cells in its leaves store water; when they dry out, the cushion turns pale.', note: 'Likes steady dampness and no direct sun.' },
    { name: 'Soil', text: 'It holds the jar\u2019s water. The roots drink it, the leaves breathe it out, and it runs back down the glass.', note: 'Darker soil is wetter.' },
    { name: 'Pebbles', text: 'Water the soil can\u2019t hold ends up here, because the jar has no hole at the bottom. The mesh on top keeps the soil from sinking in.', note: '' },
    { name: 'Mold', text: 'Mold lives on dead leaves and wood. In a jar it shows up when the air stays wet and still.', note: 'Open the lid until the glass is clear.' },
    { name: 'Air', text: 'By day the leaves take in CO\u2082 and give off oxygen. At night plants and soil breathe, and the CO\u2082 climbs again.', note: '' },
    { name: 'Fungus gnats', text: 'Small dark flies, about 3 mm long. They lay their eggs in moist soil, where the young live on fungi and rotting leaves.', note: 'Let the soil dry: their eggs and larvae need it moist.' },
  ];
  const count = (k, one, more) => k === 1 ? one : `${k} ${more}`;
  function age(days) {   // in words: '12 days', '5 months', '2 years, 3 months'
    const months = Math.floor(days / 30.42 + 0.01), years = Math.floor(months / 12);
    return days < 1 ? 'less than a day' : days < 61 ? count(Math.floor(days), '1 day', 'days') : years < 1 ? count(months, '1 month', 'months') : count(years, '1 year', 'years') + (months % 12 ? ', ' + count(months % 12, '1 month', 'months') : '');
  }
  function brief(days) {   // the same for the panel: '12 days', '5 months', '2 y 3 mo'
    const months = Math.floor(days / 30.42 + 0.01); return days < 1 ? 'Day 1' : months < 12 ? age(days) : months % 12 ? `${Math.floor(months / 12)} y ${months % 12} mo` : age(days);
  }
  const dayOf = days => String(Math.floor(days + 1e-6) + 1).replace(/\B(?=(\d{3})+$)/g, ',');   // which day of its life it is: the first is Day 1
  const ppm = co2 => String(Math.round(co2 / 10) * 10).replace(/\B(?=(\d{3})+$)/g, ',');
  const gases = air => `CO\u2082 ${ppm(air.co2)} ppm \u00b7 O\u2082 ${air.o2.toFixed(1)} %`;

  const NAMES = CARE.NAMES, plain = i => NAMES[i].replace(/^The /, 'the ').replace(/^(Spike|Baby|Creeping|Cushion)/, w => w.toLowerCase());
  const onAuto = (on, auto, hand) => on ? auto : hand;

  // Trouble and getting over it, by what CARE.state calls it: [title, text, what to do].
  const TROUBLE = {
    dead: (i, n) => [`${NAMES[i]} has died`, 'It was in trouble for too long and used up its reserves. Dead leaves feed mold, so it should come out.', onAuto(n.auto.trim, 'Auto takes it out and plants a young one.', 'Press Trim in Plants: a young one takes its place.')],
    dark: (i, n) => ['Too dark to grow', 'Without light the leaves can\u2019t feed the plants. They live on their reserves for some weeks, then they die.', onAuto(n.auto.lamp || n.auto.blinds, n.auto.lamp ? 'Auto turns on the lamp by day.' : 'Auto opens the blinds by day.', 'Open the blinds, or turn on the lamp.')],
    dry: (i, n) => [`${NAMES[i]} is thirsty`, i === 1 ? 'It shows dry soil before the others do: without water its leaves go limp and flop.' : 'The soil has too little water left. Stems and leaves go soft and hang.', onAuto(n.auto.mist, 'Auto is misting. It stands up again within hours.', 'Mist the jar. It stands up again within hours.')],
    cold: (i, n) => [`${NAMES[i]} is cold`, 'It comes from warm rainforests, so its leaves hang when the jar gets this cool.', onAuto(n.auto.ac, 'Auto will warm the room by day.', 'Set the air con a few degrees higher.')],
    up: i => [`${NAMES[i]} is picking up`, 'Its roots are bringing water back to the leaves, and they stand up again.', ''],
    mold: (i, n) => ['White mold', 'Its spores are always there, in the soil and in every room\u2019s air. Where it stays wet for days, they grow into white threads.', onAuto(n.auto.lid, 'Auto will open the lid.', 'Open the lid until the glass is clear.')],
    drying: () => ['The mold is drying up', 'The damp air leaves through the open lid, and mold can\u2019t grow without it.', ''],
    sun: (i, n) => [`${NAMES[i]} is scorched`, i === 2 ? 'It grows wild in the shade. Direct sun bleaches its leaves; bright light without sun is fine.' : 'Direct sun burns leaves, and behind glass the heat builds up as well.', onAuto(n.auto.blinds, 'Auto is turning the blinds.', 'Close the blinds a little, or put them on Auto.')],
    heat: (i, n) => ['Too hot in the jar', `Glass lets light in and keeps the heat. ${NAMES[i]} is the first to turn brown.`, onAuto(n.auto.ac && n.auto.lid, 'Auto is cooling the jar down.', 'Cool the room, close the blinds or open the lid.')],
    air: (i, n) => [`${NAMES[i]}\u2019s tips turn brown`, 'The air in the jar has become too dry for it. The tips of the leaves dry out first.', onAuto(n.auto.lid, 'Auto will shut the lid.', 'Shut the lid: the air soon gets damp again.')],
    soil: (i, n) => ['The leaves turn brown', 'The soil is bone dry, and the leaves dry out from the tips.', onAuto(n.auto.mist, 'Auto is misting.', 'Mist the jar a few times.')],
    yellow: (i, n) => ['The leaves turn yellow', 'The soil is soaked. Roots need air as well as water, and now there is hardly any left between the crumbs.', onAuto(n.auto.lid, 'Auto keeps the lid open until the soil has dried a little.', 'Don\u2019t mist. Open the lid and let the soil dry a little.')],
    both: (i, n) => ['Two plants need a trim', 'Baby\u2019s tears covers its neighbours, and creeping fig is up at the lid. The others get less light.', onAuto(n.auto.trim, 'Auto is getting the scissors.', 'Press Trim in Plants, or use the scissors on the table.')],
    tears: (i, n) => ['Baby\u2019s tears is taking over', 'It roots wherever a stem touches the soil. Left alone, it grows over its neighbours.', onAuto(n.auto.trim, 'Auto is getting the scissors.', 'Press Trim in Plants, or use the scissors on the table.')],
    fig: (i, n) => ['Creeping fig is up at the lid', 'Leaves pressed against the glass stay wet, and wet leaves fall ill more easily.', onAuto(n.auto.trim, 'Auto is getting the scissors.', 'Press Trim in Plants, or use the scissors on the table.')],
    over: (i, n) => ['Overgrown', 'Nobody trims them, so the plants fight for light. Old shoots die, and new ones fill the gaps.', onAuto(n.auto.trim, 'Auto is getting the scissors.', 'Watch it, or press Trim in Plants to make it tidy again.')],
    shaded: (i, n) => [`${NAMES[i]} fades in the shade`, 'The others have grown over it and take its light. It turns pale and loses leaf after leaf.', onAuto(n.auto.trim, 'Auto is getting the scissors.', 'Press Trim in Plants to give it light again.')],
    fallen: (i, n) => i === 4 ? ['Creeping fig hangs off the glass', 'Its small roots tore off the glass when the jar was turned. New shoots climb again, and not always in the same place.', onAuto(n.auto.trim, 'Auto will cut off what hangs.', 'Press Trim in Plants to cut off what hangs.')]
      : [`${NAMES[i]} has come loose`, i === 5 ? 'It has no roots to hold on with, so it is the first to slide when the jar is turned too fast.' : 'The jar was turned too fast. Its finest roots, which drink most of its water, are the first to tear.', onAuto(n.auto.trim, 'Auto will press it in where it lies.', 'Press Trim in Plants to press it in where it lies.')],
    crooked: (i, n) => i === 4 ? ['Creeping fig hangs a little', 'The top of it came off the glass when the jar was turned. New shoots climb again.', 'Trim cuts off what hangs.']
      : [`${NAMES[i]} leans and grows on`, i === 5 ? 'It slid and tipped over. New shoots grow up from it, toward the light.' : 'Its tips bend up toward the light within days. The older part of a stem keeps its bend.', 'It stays where it landed.'],
    litter: (i, n) => ['Broken leaves', 'Some parts broke off when the jar was turned too fast. On damp soil a few pieces take root. The rest rots, and mold feeds on it.', onAuto(n.auto.trim, 'Auto will pick up the leaves.', 'Press Trim in Plants to pick up the leaves.')],
    rooting: i => [`${NAMES[i]} is taking root`, i === 5 ? 'It has no real roots. It only has to settle on the damp soil again.' : 'It roots where it lies now. Until it has new root hairs it drinks less, may hang, and hardly grows.', 'That takes some weeks. Keep the soil moist.'],
    brown: () => ['Brown leaves', 'A burnt leaf doesn\u2019t turn green again. New leaves slowly take its place.', 'Trim them off, or wait some weeks.'],
    new: () => ['New leaves are coming', 'The damaged leaves are off. The plants grow fresh ones over the next weeks.', ''],
  };
  const NOW = { dead: 'Now: dead. Trim takes it out and plants a young one.', dark: 'Now: living on its reserves. It needs light.', dry: 'Now: thirsty, so it droops. Mist the jar.', cold: 'Now: cold, so it droops. Warm the room.', up: 'Now: picking up again.', sun: 'Now: scorched. Keep the direct sun out.', heat: 'Now: too hot. Cool the jar down.',
                air: 'Now: its tips are brown from dry air. Shut the lid.', soil: 'Now: drying out. Mist the jar.', yellow: 'Now: yellow from too much water. Let the soil dry.', tears: 'Now: it covers its neighbours. Trim it.',
                fig: 'Now: it is up at the lid. Trim it.', brown: 'Now: some leaves are brown. Trim them off, or wait.', new: 'Now: growing new leaves.',
                fallen: 'Now: torn loose. Trim presses it in where it lies.', crooked: 'Now: leaning. Its tips bend up to the light.', rooting: 'Now: taking root where it lies. Keep the soil moist.', shaded: 'Now: fading, because the others take its light.', gone: 'Now: it died and has rotted away. Trim plants a young one.',
                wild: 'Now: growing on, because nobody trims it.', wild0: 'Now: its runners have made new ferns around it.', wild3: 'Now: it piles up over its neighbours.', wild4: 'Now: it covers the glass and hangs down from the top.' };
  // The same for the air alone, before a plant shows it.
  function airTrouble(n) {
    const s = n.air;
    if (n.care.set) return s.air > 29 ? BOWL.hot(n) : null;
    if (s.air > 29) return ['hot', 'The jar is getting hot', 'Glass lets light in and keeps the heat, so a jar in the sun is soon much warmer than the room.', onAuto(n.auto.lid && n.auto.ac, 'Auto is cooling it down.', 'Close the blinds, cool the room or open the lid.')];
    if (s.fog > AIR.HEAVY) return ['heavy', 'Heavy fog on the glass', 'More water rises from the soil than the air can hold. If it stays like this, mold follows.', onAuto(n.auto.lid, 'Auto lets the damp air out.', 'Open the lid for some hours.')];
    return null;
  }
  const gnatTrouble = n => ['gnats', 'Fungus gnats', 'They came in through the open lid and breed in the moist soil. A few do no harm; many larvae eat at the roots.', onAuto(n.auto.mist && n.auto.lid, 'Auto keeps the soil drier until they are gone.', 'Don\u2019t mist, and open the lid until the soil is nearly dry.')];

  // What happens, as it happens: [title, text, note, part].
  const EVENTS = {
    fog: ['Fog on the glass', 'The glass cools down at night. Water from the damp air settles on it in small drops, as on a cold bottle.', 'It clears by noon.', null],
    chill: ['The cool room fogs the glass', 'The glass is now colder than the damp soil, so water from the air settles on it.', 'It clears when the room is warmer again.', null],
    clear: ['The glass clears', 'Daylight warms the glass and the drops turn back into vapor. With the lid shut, the jar uses the same water again and again.', '', null],
    night: ['The blinds close for the night', 'The plants have had their light for today. In the dark they rest, and the jar cools down with the room.', '', null],
    sun: ['Direct sun on the jar', 'The bright stripes are sunlight between the slats. A short while does no harm; hours of it scorch the leaves, spike moss first.', 'Auto turns the blinds against it.', 2],
    lit: ['The lamp is on', 'Leaves can live on lamp light as they do on daylight. An LED lamp gives off little heat, so the jar stays cool.', 'Leafy houseplants want 12 to 14 hours of light a day.', null],
    helps: ['Auto turns on the lamp', 'Hardly any daylight comes in now. The lamp gives the leaves the rest of their 12 to 14 hours of light.', 'It goes off at eight in the evening.', null],
    unlit: ['The lamp is off', 'Most plants need some hours of darkness, too. More than 16 hours of light a day is too much.', '', null],
    airing: ['Time for fresh air', 'Once a week Auto opens the lid for an hour. The leaves dry off and the air changes.', '', null],
    airOut: ['Auto opens the lid', 'It was too damp or too warm inside. The wet air leaves, and the glass clears.', 'Auto shuts it again when that is done.', null],
    ajar: ['The lid is ajar', 'Damp air and gnats can leave. Room air comes in, with mold spores in it, and now and then a gnat.', 'The soil dries, too: in a week or two the plants get thirsty.', null],
    shut: ['The lid is shut', 'Now no water gets out. What the leaves breathe out runs back into the soil.', '', SOIL],
    water: ['Auto mists the jar', 'The soil was nearly dry. A few sprays last for months, because the shut jar loses hardly any water.', '', SOIL],
    needed: ['That was needed', 'The soil was drying out. The roots can drink again.', '', SOIL],
    extra: ['A little extra water', 'The soil had enough already. A shut jar loses hardly any, so it needs mist only now and then.', '', SOIL],
    much: ['That is a lot of water', 'The jar has no hole to drain. The extra water stays in the soil and among the pebbles.', 'Open the lid for a while, and stop misting.', PEBBLES],
    trim: ['Trimmed', 'Cut stems branch out, so the plants come back denser instead of longer.', 'The scissors took off brown leaves, too.', null],
    shaken: ['That was too fast', 'Plants tip over and slide, parts break off, and the soil runs to the side. None of it goes back: the jar grows on from where everything lands.', 'Press Soil to shake it level again. A slow turn does no harm.', null],
    leveled: ['Shaken level', 'Each time the jar swings aside, the soil gives way where it slopes and runs downhill, until the heaps have spread out.', 'The plants stay where they are, and mixed layers stay mixed.', SOIL],
    partly: ['Not level yet', 'Each time the jar swings aside, the soil gives way where it slopes, and a little more of it runs downhill.', 'Press Soil again: the longer it is shaken, the flatter it gets.', SOIL],
    swirl: ['Gently', 'This time everything held. Any faster and the moss would slide first: it has no roots to hold on with.', 'A slow turn does no harm.', 5],
    righted: ['Pressed in again', 'The plants stay where they landed, only firmer. Broken leaves are out and the glass is wiped. The soil stays as it fell.', 'Press Soil to shake it level.', null],
    rooted: ['A broken piece has taken root', 'Spike moss, baby\u2019s tears and nerve plants root along their stems. A piece that lands on damp soil can become a new plant.', '', null],
    anew: ['A young one is planted', 'The dead plant is out, and a young one of the same kind has its place. It needs months, or years, to catch up.', '', null],
    filling: ['The gaps are closing', 'Baby\u2019s tears and spike moss root as they creep, so they are quick. The fern and the moss take years.', '', 3],
    full: ['Nearly full', 'Baby\u2019s tears covers the ground and creeping fig has climbed the glass. Only the slow ones still have room: the fern, the nerve plant and the moss.', 'So from now on the jar fills slowly.', 4],
    year: ['The jar is a year old', 'The quick plants have filled their places. The fern, the nerve plant and the moss go on growing.', '', null],
    gnat: ['A gnat has come in', 'Fungus gnats look for moist soil to lay their eggs in. In three to four weeks the young fly, too.', 'In dry soil their eggs and larvae fail.', GNATS],
    gone: ['The gnats are gone', 'A gnat lives for only about a week, and in soil this dry their eggs and larvae fail.', '', null],
  };
  const RARELY = { over: 2160, shaded: 1080 };   // the hours before these are told once more: they last
  const AGAIN = 96;   // the hours before what happens by itself (fog, night ...) is told once more

  // While all is well: about the plants and the jar, in turn; some only when they fit: [title, text, part, when].
  const GROWING = [   // how quick they are; also while a time-lapse runs
    ['Creeping fig climbs', 'Its young shoots grow up to 30 cm a year, so from the soil to the lid it needs about a year.', 4],
    ['Baby\u2019s tears is quick', 'It roots wherever a stem touches the soil. In a garden it spreads half a meter to a meter in two to five years.', 3],
    ['The fern takes its time', 'It needs five to ten years to reach its full size. In the jar it goes on growing when all the others are done.', 0],
    ['Spike moss spreads', 'In a garden it reaches its full size in one to two years.', 2],
    ['Moss grows in millimeters', 'We found no measurements of cushion moss. Other mosses grow about 1 to 35 mm a year.', 5],
    ['The nerve plant branches', 'It reaches its full size in two to five years. Cut, it grows new side shoots, so trimming makes it bushier.', 1],
  ];
  const FACTS = [
    ...[1, 0, 5, 4, 2, 3].map(i => [PARTS[i].name, PARTS[i].text, i]),
    ['Breathing in, breathing out', PARTS[AIRY].text, AIRY],
    ['Oxygen hardly changes', 'A fifth of the air is oxygen, but only about 0.05 % is CO\u2082. The breath that doubles the CO\u2082 is hardly noticed in the oxygen.', AIRY],
    ['Thin air by day', 'In sealed dishes of seedlings, CO\u2082 fell below 200 ppm by day and rose above 600 at night. Leaves grow slower when it runs low.', AIRY, n => n.day > 0.5],
    ['Spores are everywhere', 'Mold spores float in the air of every room and lie in its dust. They only grow where they land on something wet.', null],
    ['Real time', 'The jar ages by the calendar, also while this page is closed. Come back in a month and it will have grown.', null],
    ['Touch keeps them short', 'Plants that are rubbed or shaken every day grow shorter and thicker. Left alone, they are back at their usual pace in a few days.', null],
    ...GROWING,
    ['Never pruned', 'A bottle garden that David Latimer planted in 1960 was never pruned, its owner says. It has grown to the limits of the bottle.', null, n => n.care.wild && n.care.wild.some(w => w > 0.25)],
    ['Its own rain', 'Water rises from the soil and the leaves, settles on the glass and runs back down. That is why a shut jar needs so little.', SOIL],
    ['Roots at the glass', 'Turn the jar and look at the soil from the side: the pale threads are roots.', SOIL],
    ['Under the soil', PARTS[PEBBLES].text, PEBBLES],
    ['Soft light is best', 'Bright light without direct sun suits all six plants. In the sun, a shut jar warms up like a small greenhouse.', null, n => n.day > 0.5],
    ['Grey light', 'The clouds spread the light evenly, so there is no sun to keep out. The blinds can stay wide open.', null, n => n.day > 0.4 && ['rain', 'storm', 'fog', 'snow'].includes(n.weather)],
    ['Cold outside, warm inside', 'The snow stays behind the window. The room keeps the jar at the temperature the plants know.', null, n => n.weather === 'snow'],
    ['Six plants, one climate', 'They share the jar because they like the same things: damp soil, damp air and soft light.', null],
  ];

  const START = [['Six plants in a jar', 'A shut jar is almost a small world of its own: its water goes round and round inside.'],
                 ['Freshly planted', 'Six young plants in fresh soil. They grow at their real pace, so it takes about a year until the jar looks full.', 'Press Lapse to watch a year go by.']];
  const JAR = { NAMES, PARTS, TROUBLE, NOW, EVENTS, GROWING, FACTS, START, what: 'jar', watered: 'misted' }, theirs = (typeof makeJarBowlWords !== 'undefined' ? makeJarBowlWords : require('./bowl_words.js').makeJarBowlWords)(CARE.SETS[1].NAMES, onAuto, [SOIL, PEBBLES, GNATS]);
  const BOWL = { ...theirs, NAMES: CARE.SETS[1].NAMES, TROUBLE: { ...TROUBLE, ...theirs.TROUBLE }, NOW: { ...NOW, ...theirs.NOW }, EVENTS: { ...EVENTS, ...theirs.EVENTS }, what: 'bowl', watered: 'watered' };
  // (what they share with the jar, with their own names)
  for (const k of ['dead']) BOWL.TROUBLE[k] = (i, n) => { const m = TROUBLE[k](i, n); return [`${BOWL.NAMES[i]} has died`, ...m.slice(1)]; };
  const TANKS = (typeof makeJarTankWords !== 'undefined' ? makeJarTankWords : require('./tank_words.js').makeJarTankWords)(JAR, BOWL, onAuto, SOIL);
  const SETS = [JAR, BOWL, ...Object.values(TANKS)], of = n => TANKS[n.vessel] || SETS[n.care.set || 0];

  const MIN = 2.5, WAIT = 12, FACT = 16, LIT = 5;   // seconds: a message's least time, how long one waits for its turn, each fact's time, how long its part is lit
  const span = days => { const d = Math.round(days); return d === 7 ? 'A week' : d >= 30 && d <= 31 ? 'A month' : d >= 364 && d <= 367 ? 'A year' : d < 1 ? 'Some hours' : age(days).replace(/^1 /, 'One '); };
  // While many days go by at once, and what they brought.
  const PASSING = { lapse: ['A year in a minute', 'One picture a day, always taken at eleven in the morning. Watch which plants are quick and which take their time.', 'Press Lapse again to stop.'],
                    away: ['While you were away', 'The jar went on growing. This is what you missed, day by day.', ''] };
  function brought(n) {
    const { NAMES, what, watered } = of(n), p = n.passed, wet = n.care.set ? p.poured : p.mists, times = k => k === 1 ? 'once' : k === 2 ? 'twice' : k + ' times', did = [p.airings && `aired it ${times(p.airings)}`, wet && `${watered} it ${times(wet)}`, p.trims && `trimmed it ${times(p.trims)}`].filter(Boolean);
    const most = p.grew.reduce((k, v, i) => v > p.grew[k] ? i : k, 0), died = [...new Set(p.died)];
    const text = (did.length ? `Auto ${did.length > 1 ? did.slice(0, -1).join(', ') + ' and ' + did[did.length - 1] : did[0]}. ` : '') + (died.length > 1 ? `${died.length} of the plants died.` : died.length ? `${NAMES[died[0]]} died.` : p.grew[most] > 0.01 ? `${NAMES[most]} grew most.` : 'The plants have hardly grown.');
    return messageOf('passed', p.why === 'away' ? 'event' : 'action', p.why === 'away' ? 'While you were away' : `${span(p.days)} later`, text, `The ${what} is ${age(n.days)} old and ${Math.round(100 * (n.filled ?? n.grown))} % full.`, null);
  }
  const holdOf = m => m.kind === 'fact' ? (m.quick ? 7 : FACT) : Math.min(11, Math.max(4, 1.5 + 0.05 * (m.title.length + m.text.length + m.note.length)));
  const messageOf = (key, kind, title, text, note, part) => ({ key, kind, title, text, note: note || '', part: part ?? null });

  class Story {
    constructor() { this.now = null; this.age = 0; this.next = null; this.was = null; this.told = {}; this.facts = this.grows = 0; this.foggy = false; this.shut = 0; this.passing = null; this.dead = 0; this.anew = this.untidy = false; this.shakes = this.helped = 0; }   // next: what waits for its turn; helped: for how many seconds Auto has had the lamp on; told: when each was last shown, in the jar's hours
    show(m, n) { this.now = m; this.age = 0; this.hold = holdOf(m); this.told[m.key] = n.hours; return m; }
    lately(key, hours, n) { return n.hours - (this.told[key] ?? -1e9) < hours; }
    start(n) {
      const how = `${n.touch ? 'Tap' : 'Click'} a plant to read about it.`;
      return n.up ? messageOf('start', 'start', ...of(n).START[0], how) : messageOf('start', 'start', ...of(n).START[1]);
    }
    happens(key, n, byHand = false) {   // (what you did comes first; what happens by itself isn't told again too soon)
      if (!byHand && (this.lately(key, AGAIN, n) || (this.next && this.next.m.kind === 'action'))) return;
      this.next = { m: messageOf(key, byHand ? 'action' : 'event', ...of(n).EVENTS[key]), age: 0 };
    }
    grew(n) {   // what takes weeks and months: told also while many days go by at once
      const w = this.was, gnats = g => Math.round(g.gnats); if (!w) return;
      if (w.grown < 0.60 && n.grown >= 0.60) this.happens('filling', n);
      if (w.grown < 0.82 && n.grown >= 0.82) this.happens('full', n);
      if (w.days < 365 && n.days >= 365) this.happens('year', n);
      if (n.rooted > w.rooted) this.happens('rooted', n);
      if (n.guests.came > w.guests.came && gnats(n.guests) < MANY) this.happens('gnat', n);
      if (w.guests.gnats + w.guests.larvae > 0 && n.guests.gnats + n.guests.larvae === 0 && n.up) this.happens('gone', n);
    }
    watch(n, dt = 0) {   // what has changed since the last look
      this.grew(n);
      const dead = n.care.dead.reduce((a, b) => a + b); if (dead < this.dead) this.anew = true; this.dead = dead;
      const w = this.was, s = n.air, fog = s.fog, shut = this.shut;   // (shut: for how long the lid was, before it opened)
      this.was = n; if (!n.lid) this.shut = s.shut;
      if (!w) { this.foggy = fog > 0.3; return; }
      this.untidy = n.untidy || (this.untidy && n.trimming);
      if (n.shakes > w.shakes) this.happens('shaken', n, true); else if (n.levels > w.levels) this.happens(n.rough < 0.4 ? 'leveled' : 'partly', n, true);
      if (w.rim >= ROUGH && n.rim < ROUGH && n.shakes === this.shakes && n.up) this.happens('swirl', n);
      if (n.rim === 0) this.shakes = n.shakes;
      if (w.day >= 0.12 && n.day < 0.12 && n.auto.blinds) this.happens('night', n);
      if (!this.foggy && fog > 0.3) { this.foggy = true; this.happens(n.day > 0.3 && s.room < 20 ? 'chill' : 'fog', n); }
      else if (this.foggy && fog < 0.1) { this.foggy = false; if (!n.lid) this.happens('clear', n); }
      if (w.now.direct <= 0.3 && n.now.direct > 0.3 && !n.auto.blinds) this.happens('sun', n);
      if (n.switched > w.switched) this.happens(n.lamp > 0 ? 'lit' : 'unlit', n, true);
      if (!(n.auto.lamp && n.lamp > 0)) { this.helped = 0; if (this.next && this.next.m.key === 'helps') this.next = null; } else if (this.helped < 3 && this.helped + dt >= 3) this.happens('helps', n);   // (not while the hours only rush past)
      if (n.auto.lamp && n.lamp > 0) this.helped += dt;
      if (!w.lid && n.lid) { if (!n.auto.lid) this.happens('ajar', n, true); else this.happens(shut > 160 && fog <= AIR.HEAVY && s.air < 29 && s.soil < 82 ? 'airing' : 'airOut', n); }
      if (w.lid && !n.lid && !n.auto.lid) this.happens('shut', n, true);
      if (n.mists > w.mists) { const [dry, full] = n.care.set ? [AIR.BOWL.dry + 1, AIR.BOWL.moist + 2] : [AIR.DRY, 72]; if (n.mine) this.happens(w.now.soil < dry ? 'needed' : w.now.soil < full ? 'extra' : 'much', n, true); else this.happens('water', n); }
      if (n.trims > w.trims) { this.happens(this.anew ? 'anew' : w.righting ? 'righted' : 'trim', n, n.mine || this.anew || w.righting); this.anew = false; }
      n.righting = this.untidy;
    }
    matter(n) {   // what is wrong now, or on the mend (that is told once a day): a message, or null
      const it = n.up ? CARE.state(n.care, n.now) : null;
      if (it) {
        const [what, i] = it, good = CARE.GOOD.includes(what), key = what + (i === null ? '' : ' ' + i);
        if (!good || this.now.key === key || !this.lately(key, RARELY[what] || 24, n)) {
          const [title, text, note] = of(n).TROUBLE[what](i, n);
          return messageOf(key, good ? 'better' : 'trouble', title, text, note, what === 'mold' || what === 'drying' ? MOLD : what === 'new' ? null : i);
        }
      }
      if (n.up && Math.round(n.guests.gnats) >= MANY) { const [key, ...said] = (of(n).gnats || gnatTrouble)(n), [title, text, note] = said.map(of(n).say || (x => x)); return messageOf(key, 'trouble', title, text, note, GNATS); }
      const air = n.pass ? null : airTrouble(n);
      return air ? messageOf(air[0], 'trouble', ...air.slice(1, 4).map(of(n).say || (x => x))) : null;
    }
    nextFact(n) {
      const { GROWING, FACTS, PARTS } = of(n);
      if (n.pass) { const [title, text, part] = GROWING[this.grows++ % GROWING.length]; return { ...messageOf('fact', 'fact', title, text, '', part), quick: true }; }
      for (;;) {
        const [title, text, part, when] = FACTS[this.facts++ % FACTS.length];
        if (!when || when(n)) return messageOf('fact', 'fact', title, text, part !== null && title === PARTS[part].name ? PARTS[part].note : '', part);
      }
    }
    update(dt, n) {   // every frame, dt seconds on: the message to show
      if (!this.now || this.was.seed !== n.seed) { this.next = this.was = null; this.watch(n); return this.show(this.start(n), n); }
      this.age += dt;
      if (n.pass !== this.passing) {   // many days begin to go by, or have
        const was = this.passing; this.passing = n.pass; this.next = null;
        if (n.pass && n.pass !== 'skip') { this.was = n; return this.show(messageOf(n.pass, n.pass === 'away' ? 'event' : 'action', ...(n.pass === 'away' && of(n).AWAY || PASSING[n.pass])), n); }
        if (was && !n.pass) { this.grew(n); this.next = null; this.was = n; this.foggy = n.air.fog > 0.3; this.shut = n.air.shut; return this.show(brought(n), n); }
      }
      if (n.pass) { this.grew(n); this.was = n; } else this.watch(n, dt);
      if (this.next && (this.next.age += dt) > WAIT) this.next = null;
      const now = this.now, due = this.age >= this.hold, may = this.age >= MIN, next = this.next && this.next.m, matter = this.matter(n), wrong = !!matter && matter.kind === 'trouble';
      if (next && (next.kind === 'action' || (!wrong && (due || (may && now.kind === 'fact'))))) { this.next = null; return this.show(next, n); }
      if (matter && matter.key !== now.key) {   // (sooner, unless the card tells of other trouble or of what you just did)
        if (due || (may && (now.kind === 'trouble' ? !wrong : now.kind !== 'action'))) return this.show(matter, n);
      } else if (matter && (wrong || !due)) {   // (trouble stays while it lasts; what to do about it changes with Auto)
        if (matter.note !== now.note) this.now = matter;
        return this.now;
      }
      return due || (may && !matter && now.kind === 'trouble') ? this.show(this.nextFact(n), n) : now;
    }
    lit() { return this.now && this.age < LIT ? this.now.part : null; }   // the part to light up now, or null
  }
  function card(i, n) {   // part i's card: [title, text, note, whether something is the matter with it]
    const { PARTS, NOW } = of(n), p = PARTS[i], it = i < 6 && n.up ? CARE.state(n.care, n.now, i) : null;
    if (i === AIRY) return [p.name, p.text, 'Now: ' + gases(n.air).replace(' \u00b7 ', ', ') + '.', false];
    if (i === GNATS) return [p.name, p.text, p.note, Math.round(n.guests.gnats) >= MANY];
    return [p.name, p.text, it ? NOW[it[0] + it[1]] || NOW[it[0]] : p.note, !!it && !CARE.GOOD.includes(it[0])];
  }
  const lies = cm => cm < 0.4 ? 'Level' : cm < 0.8 ? 'Rough' : 'Hilly';   // how the soil lies (makeJarSpin's rough)
  return { SETS, of, PARTS, lies, SOIL, PEBBLES, MOLD, AIRY, GNATS, MANY, FACTS, GROWING, EVENTS, TROUBLE, NOW, PASSING, Story, card, age, brief, dayOf, gases, brought, gnatTrouble };
}
if (typeof module !== 'undefined') Object.assign(module.exports, { makeJarWords });
