// What the Jar tells of the open bowl and its six plants, which like it dry: the same lists as in web/jar/words.js, which says how they are used; whatever isn't here is told as for the
// jar. The facts and where they come from: README, Jar Garden.
function makeJarBowlWords(NAMES, onAuto, [SOIL, PEBBLES, GNATS]) {
  const PARTS = [
    { name: 'Jade plant', text: 'A small tree from South Africa. Its thick leaves store water. They grow in pairs, each pair at right angles to the last.', note: 'Likes sun: with enough of it, its leaves get red edges.' },
    { name: 'Echeveria', text: 'A rosette from Mexico, no more than 10 cm high. Young ones come up around it, and a fallen leaf can grow into a new plant.', note: 'Likes bright light and soil that dries out.' },
    { name: 'Zebra plant', text: 'It comes from the Eastern Cape of South Africa. Its white stripes are rows of small bumps on the backs of the leaves.', note: 'Likes bright light. Strong sun turns it white or yellow.' },
    { name: 'Stonecrop', text: 'A low mat of tiny, thick, blue-grey leaves, about 10 cm high at most. Pieces that break off take root again.', note: 'Trim it before it covers the others.' },
    { name: 'String of pearls', text: 'Its leaves are the size of peas. Each has a dark, clear stripe, a window that lets light in. The stems can hang down 90 cm.', note: 'Likes bright light, no strong sun. Wet soil rots its roots.' },
    { name: 'Pincushion cactus', text: 'A small cactus from Mexico. Its bumps stand in crossing spirals. Count them: mostly you get Fibonacci numbers, such as 13 and 21.', note: 'Grows very slowly. Likes sun and a dry winter.' },
    { name: 'Soil', text: 'One part potting soil to two parts grit and sand. It dries quickly, so the roots soon have air around them again.', note: 'Darker soil is wetter.' },
    { name: 'Pebbles', text: 'Extra water ends up here, because the bowl has no hole at the bottom. Pebbles don\u2019t replace one, so it must never get too much.', note: '' },
    { name: 'Mold', text: 'Mold lives on dead leaves that stay wet. In an open bowl that is rare.', note: 'Let the soil dry.' },
    { name: 'Air', text: 'The bowl has no lid, so its plants live in the room\u2019s own air.', note: '' },
    { name: 'Fungus gnats', text: 'Small dark flies, about 3 mm long. They lay their eggs in moist soil, so they come when the bowl gets too much water.', note: 'Let the soil dry: their eggs and larvae need it moist.' },
  ];
  const trim = n => onAuto(n.auto.trim, 'Auto is getting the scissors.', 'Press Trim in Plants, or use the scissors on the table.');
  const TROUBLE = {
    dark: (i, n) => ['Too dark to grow', 'Without light the leaves can\u2019t feed the plants. They live on their reserves for some months, then they die.', onAuto(n.auto.lamp || n.auto.blinds, n.auto.lamp ? 'Auto turns on the lamp by day.' : 'Auto opens the blinds by day.', 'Open the blinds, or turn on the lamp.')],
    dry: (i, n) => [`${NAMES[i]} is thirsty`, i === 5 ? 'It has used up the water in its body, so it shrinks and wrinkles.' : 'It has used up the water in its leaves, so they get thin and wrinkle.', onAuto(n.auto.mist, 'Auto is watering. It fills up again within days.', 'Press Water. It fills up again within days.')],
    up: i => [`${NAMES[i]} is filling up`, 'Its roots are drinking again and refill its stores of water.', ''],
    sun: (i, n) => [`${NAMES[i]} is scorched`, i === 2 ? 'Strong sun turns its leaves white or yellow. It likes bright light without it.' : i === 4 ? 'In the wild it grows under bushes and between rocks. Strong sun burns it.' : 'Too many hours of strong sun burn even leaves that like it.', onAuto(n.auto.blinds, 'Auto is turning the blinds.', 'Close the blinds a little, or put them on Auto.')],
    heat: (i, n) => ['Too hot', 'These plants do best at 13 to 24 \u00b0C, and stand about 29.', onAuto(n.auto.ac, 'Auto is cooling the room.', 'Cool the room, or close the blinds a little.')],
    soil: (i, n) => ['The leaves shrivel', 'The soil is bone dry, and the water stored in the leaves is nearly gone.', onAuto(n.auto.mist, 'Auto is watering.', 'Press Water a few times.')],
    yellow: (i, n) => ['Yellow, soft leaves', 'The soil is soaked, so the roots get no air and begin to rot. For these plants, too much water is worse than too little.', onAuto(n.auto.mist, 'Auto waits until the soil is dry.', 'Don\u2019t water again until the soil is dry.')],
    both: (i, n) => ['Two plants need a trim', 'Stonecrop covers its neighbours, and the pearls hang down in a thick curtain.', trim(n)],
    tears: (i, n) => ['Stonecrop is taking over', 'Its stems and broken pieces root where they touch the soil. Left alone, it grows over its neighbours.', trim(n)],
    fig: (i, n) => ['The pearls hang long', 'Their stems can get 90 cm long. By now they are a thick curtain over the rim.', trim(n)],
    over: (i, n) => ['Overgrown', 'Stonecrop has piled up and creeps over the rim, and the pearls trail over the table. What stands low gets too little light.', onAuto(n.auto.trim, 'Auto is getting the scissors.', 'Watch it, or press Trim in Plants to make it tidy again.')],
    shaded: (i, n) => [`${NAMES[i]} lacks light`, i === 1 || i === 2 ? 'The others have grown over it. With too little light its leaves turn pale, and the rosette opens and lies flat.' : 'The others have grown over it. With too little light it turns pale, and what still grows is thin.', onAuto(n.auto.trim, 'Auto is getting the scissors.', 'Press Trim in Plants to give it light again.')],
    fallen: (i, n) => [`${NAMES[i]} has come loose`, 'The bowl was turned too fast. Its finest roots, which drink most of its water, are the first to tear.', onAuto(n.auto.trim, 'Auto will press it in where it lies.', 'Press Trim in Plants to press it in where it lies.')],
    crooked: i => [`${NAMES[i]} leans and grows on`, 'Its tips slowly bend up toward the light. The older part of a stem keeps its bend.', 'It stays where it landed.'],
    litter: (i, n) => ['Broken leaves', 'Some parts broke off when the bowl was turned too fast. Leaves of the echeveria and bits of stonecrop can take root. The rest dries up.', onAuto(n.auto.trim, 'Auto will pick up the leaves.', 'Press Trim in Plants to pick up the leaves.')],
    rooting: i => [`${NAMES[i]} is taking root`, 'It roots where it lies now. Until then it drinks less and hardly grows.', 'That takes some weeks.'],
  };
  const NOW = { dry: 'Now: thirsty, so it wrinkles. Press Water.', up: 'Now: filling up with water again.', heat: 'Now: too hot. Cool the room.', soil: 'Now: shriveling. Press Water.', tears: 'Now: it covers its neighbours. Trim it.', fig: 'Now: a thick curtain. Trim it.',
                fallen: 'Now: torn loose. Trim presses it in where it lies.', rooting: 'Now: taking root where it lies.',
                gone: 'Now: it died and has withered away. Trim plants a young one.', wild0: 'Now: it outgrows its place. Trim cuts it back.', wild3: 'Now: it piles up and creeps over the rim.', wild4: 'Now: it trails over the table.' };
  const hot = n => ['hot', 'It is getting hot', 'These plants do best at 13 to 24 \u00b0C, and stand about 29.', onAuto(n.auto.ac, 'Auto is cooling the room.', 'Cool the room, or close the blinds a little.')];
  const gnats = n => ['gnats', 'Fungus gnats', 'They breed in soil that stays moist. A few do no harm; many larvae eat at the roots.', onAuto(n.auto.mist, 'Auto keeps the soil dry until they are gone.', 'Don\u2019t water again until the soil is dry.')];

  const EVENTS = {
    night: ['The blinds close for the night', 'Now most of these plants open their pores. In the cool of the night they take in CO\u2082 and lose little water.', '', null],
    sun: ['Direct sun on the bowl', 'Most of these plants like some hours of it. The zebra plant and the pearls are the first to burn.', 'Auto lets in some sun, but not all of it.', 2],
    lit: ['The lamp is on', 'Leaves can live on lamp light as they do on daylight. An LED lamp gives off little heat.', 'Indoors, succulents want 10 hours or more of bright light a day.', null],
    helps: ['Auto turns on the lamp', 'Hardly any daylight comes in now, and these plants need a lot of light.', 'It goes off at eight in the evening.', null],
    water: ['Auto waters the bowl', 'The soil had dried out. Now it gets a good drink, and then it dries again for two or three weeks.', '', SOIL],
    needed: ['That was needed', 'The soil had dried out. The roots drink, and the leaves store the water.', '', SOIL],
    extra: ['It could have waited', 'The soil was still moist. These plants do best when it dries out between two waterings.', 'Every two or three weeks is enough.', SOIL],
    much: ['That is a lot of water', 'The bowl has no hole to drain. Roots that stand in wet soil begin to rot.', 'Don\u2019t water again until the soil is dry.', PEBBLES],
    shaken: ['That was too fast', 'Plants tip over and slide, parts break off, and the soil runs to the side. None of it goes back: the bowl grows on from where everything lands.', 'Press Soil to shake it level again. A slow turn does no harm.', null],
    leveled: ['Shaken level', 'Each time the bowl swings aside, the soil gives way where it slopes and runs downhill, until the heaps have spread out.', 'The plants stay where they are, and mixed layers stay mixed.', SOIL],
    partly: ['Not level yet', 'Each time the bowl swings aside, the soil gives way where it slopes, and a little more of it runs downhill.', 'Press Soil again: the longer it is shaken, the flatter it gets.', SOIL],
    swirl: ['Gently', 'This time everything held. Any faster and the first plants would tip over.', 'A slow turn does no harm.', null],
    rooted: ['A fallen piece has taken root', 'Single leaves of an echeveria and small bits of stonecrop can grow into whole plants. Gardeners raise new ones that way.', '', null],
    filling: ['The gaps are closing', 'Stonecrop and the pearls root as they creep, so they are quick. The jade plant and the cactus take many years.', '', 3],
    full: ['Nearly full', 'Stonecrop covers the ground and the pearls hang over the rim. The jade plant, the cactus and the rosettes still have room.', 'So from now on the bowl fills slowly.', 4],
    year: ['The bowl is a year old', 'The quick plants have filled their places. The jade plant, the cactus and the rosettes go on growing.', '', null],
    gnat: ['A gnat has come in', 'Fungus gnats look for moist soil to lay their eggs in. In three to four weeks the young fly, too.', 'In dry soil their eggs and larvae fail.', GNATS],
  };
  const GROWING = [
    ['The pearls are quick', 'A string of pearls reaches its full size in one to two years. Its stems root where they touch the soil.', 4],
    ['Stonecrop spreads', 'It reaches its full size in two to five years, and every bit that breaks off can start a new mat.', 3],
    ['A tree in slow motion', 'A jade plant needs five to ten years to reach its full size. It drops its lower leaves, and a bare trunk is left.', 0],
    ['Echeveria has young ones', 'It reaches its full size in two to five years. Small rosettes come up around its foot.', 1],
    ['The zebra plant makes a clump', 'It takes two to five years, and young plants come up beside it.', 2],
    ['The cactus takes its time', 'It needs five to ten years to reach its full size, and even then its stems are no longer than 20 cm.', 5],
  ];
  const FACTS = [
    ...[0, 4, 5, 1, 2, 3].map(i => [PARTS[i].name, PARTS[i].text, i]),
    ['They breathe at night', 'Most plants open their pores by day. Most of these six do it at night, when it is cool, and so lose far less water.', null],
    ['Named after the jade plant', 'That way of breathing is called CAM. The C stands for Crassulaceae, the jade plant\u2019s family, to which echeveria and stonecrop belong, too.', 0],
    ['A thick name', 'The jade plant\u2019s first name, Crassula, comes from the Latin word for thick. It means the leaves.', 0],
    ['Soak, then wait', 'Indoors, succulents want water about every two to three weeks: a good drink, and then none until the soil is dry.', SOIL],
    ['Red edges', 'With enough light, the edges of a jade plant\u2019s leaves turn red.', 0, n => n.day > 0.5],
    ['Over the edge', 'Grown in a pot, this stonecrop spills over its edge. In a bowl with others it does the same if nobody trims it.', 3, n => n.care.wild && n.care.wild[3] > 0.25],
    ['Real time', 'The bowl ages by the calendar, also while this page is closed. Come back in a month and it will have grown.', null],
    ...GROWING,
    ['Roots at the glass', 'Turn the bowl and look at the soil from the side: the pale threads are roots.', SOIL],
    ['Under the soil', PARTS[PEBBLES].text, PEBBLES],
    ['A garden in a dish', 'Several small plants in a wide, shallow bowl are called a dish garden. They have to like the same soil, light and water.', null],
    ['Grey light', 'Clouds take away much of the light, and these plants want more of it than most. The blinds stay wide open.', null, n => n.day > 0.4 && n.auto.blinds && ['rain', 'storm', 'fog', 'snow'].includes(n.weather)],
    ['Cold outside, warm inside', 'The snow stays behind the window. These plants like it between 13 and 24 \u00b0C.', null, n => n.weather === 'snow'],
    ['Six plants, one habit', 'They share the bowl because they like the same things: much light, gritty soil and long dry spells.', null],
  ];
  const START = [['Six plants in a bowl', 'They store water in thick leaves and stems. They like much light, and soil that dries out between two waterings.'],
                 ['Freshly planted', 'Six young plants in gritty soil. They grow at their real pace: the pearls take about a year, the cactus many.', 'Press Lapse to watch a year go by.']];
  const AWAY = ['While you were away', 'The bowl went on growing. This is what you missed, day by day.', ''];
  return { PARTS, TROUBLE, NOW, EVENTS, GROWING, FACTS, START, AWAY, hot, gnats };
}
if (typeof module !== 'undefined') Object.assign(module.exports, { makeJarBowlWords });
