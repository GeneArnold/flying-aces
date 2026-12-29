// Every number in the game: missions, enemies, bosses and the plane.

export const PLANE = {
  drag: 1.35, // the plane moves a little further than the thumb
  hp: 5,
  safe: 1.1, // seconds of safety after a hit
  fireEvery: 0.14,
  shotSpeed: 900,
  loopTime: 0.95, // seconds of the loop, when nothing can touch the plane
  loopEvery: 5,
  bombs: 2,
  maxBombs: 4,
  bombDamage: 26,
  repairBetween: 1, // hits mended between missions
};

// Shots at each gun level: [sideways offset, degrees]
export const GUNS = [
  [[-8, 0], [8, 0]],
  [[-11, 0], [0, 0], [11, 0]],
  [[-8, 0], [8, 0], [-18, -7], [18, 7]],
  [[-12, 0], [0, 0], [12, 0], [-20, -8], [20, 8]],
  [[-12, 0], [0, 0], [12, 0], [-18, -7], [18, 7], [-24, -15], [24, 15]],
];

// ---- the hangar ----
// Every plane is good at one kind of mission (COURSES), has its own upgrades with its own limits, and one
// special that no other plane can get. Parachuters caught, over all your runs, unlock planes.
// A plane's numbers replace PLANE's. body: how big a target it is, next to the first plane. power: how hard
// each shot hits. small: how much harder it hits little planes. levels: how far each upgrade goes. special: what each level of it is worth.
const FAN = [
  [[-8, -7], [0, 0], [8, 7]],
  [[-14, -11], [-4, 0], [4, 0], [14, 11]],
  [[-16, -16], [-9, -8], [0, 0], [9, 8], [16, 16]],
  [[-18, -20], [-12, -10], [-4, 0], [4, 0], [12, 10], [18, 20]],
  [[-20, -26], [-15, -17], [-9, -8], [0, 0], [9, 8], [15, 17], [20, 26]],
];
export const PLANES = [
  { key: "hero", name: "THE DANDELION", pilots: 0, best: "dogfights", weak: "nothing much",
    levels: { guns: 4, armor: 3, loop: 3, bombs: 2, magnet: 3 },
    special: { key: "leader", name: "SQUADRON LEADER", about: ["Two wingmen who hunt aces", "Four wingmen", "Lost wingmen come back"], values: [1, 2, 3] } },
  { key: "hummingbird", name: "THE HUMMINGBIRD", pilots: 60, best: "bullet storms", weak: "taking a hit",
    hp: 4, loopEvery: 3.5, loopStep: 0.3, drag: 1.65, body: 0.55, bombs: 1,
    levels: { guns: 4, armor: 2, loop: 3, bombs: 1, magnet: 4 },
    special: { key: "razor", name: "RAZOR LOOP", about: ["LOOP slices what it touches", "Slices deeper", "Slices nearly anything"], values: [12, 26, 45] } },
  { key: "bathtub", name: "THE BATHTUB", pilots: 150, best: "long hauls", weak: "steering and loops",
    hp: 8, loopEvery: 6, drag: 1.15, body: 1.1,
    levels: { guns: 3, armor: 4, loop: 1, bombs: 2, magnet: 2 },
    special: { key: "bubble", name: "BUBBLE SHIELD", about: ["Soaks up a hit every 18 s", "Every 13 s", "Every 9 s"], values: [18, 13, 9] } },
  { key: "porcupine", name: "THE PORCUPINE", pilots: 300, best: "swarms", weak: "bosses", guns: FAN, small: 4,
    levels: { guns: 5, armor: 3, loop: 2, bombs: 1, magnet: 2 },
    special: { key: "quills", name: "HOMING QUILLS", about: ["Quills chase planes", "More quills", "Quills everywhere"], values: [1.1, 0.7, 0.42] } },
  { key: "thunderbox", name: "THE THUNDERBOX", pilots: 500, best: "heavy metal", weak: "crowds",
    hp: 5, bombs: 3, bombDamage: 36, fireEvery: 0.36, power: 2.8,
    levels: { guns: 2, armor: 2, loop: 1, bombs: 3, magnet: 2 },
    special: { key: "lightning", name: "LIGHTNING BOMBS", about: ["Bombs set off lightning", "More lightning", "A proper storm"], values: [2, 4, 6] } },
];
// The prize for the extra mission. It comes with everything already on it.
export const GOLD = { key: "golden", name: "THE GOLDEN GOOSE", pilots: 0, best: "everything", weak: "being modest", maxed: true,
  loopEvery: 4, drag: 1.5, body: 0.8,
  levels: { guns: 5, armor: 5, loop: 3, bombs: 2, magnet: 5 },
  special: { key: "leader", name: "SQUADRON LEADER", about: ["Two wingmen who hunt aces", "Four wingmen", "Lost wingmen come back"], values: [1, 2, 3] } };

export const planeFor = (key) => [...PLANES, GOLD].find((p) => p.key === key) ?? PLANES[0];

// Coins buy upgrades, for one plane at a time.
export const UPGRADES = [
  { key: "guns", name: "FASTER GUNS", about: "Shoot more often" },
  { key: "armor", name: "TOUGHER PLANE", about: "One more health" },
  { key: "loop", name: "QUICKER LOOP", about: "LOOP is ready sooner" },
  { key: "bombs", name: "BOMB RACK", about: "One more bomb" },
  { key: "magnet", name: "BIG MAGNET", about: "Pulls in coins and pilots" },
];
const COSTS = [20, 40, 65, 95, 130];
const SPECIAL_COSTS = [60, 130, 220];
// What a plane's upgrade costs at each level.
export const costsOf = (plane, key) => (key === plane.special.key ? SPECIAL_COSTS : COSTS.slice(0, plane.levels[key]));

// The numbers a plane flies with, once its upgrades are on.
export function flier(plane, levels = {}) {
  const at = (key) => levels[key] ?? 0;
  const f = { guns: GUNS, body: 1, power: 1, loopStep: 0.5, ...PLANE, ...plane };
  const bombs = f.bombs + at("bombs");
  const special = plane.special.values[at(plane.special.key) - 1] ?? 0;
  return {
    ...f,
    hp: f.hp + at("armor"),
    fireEvery: f.fireEvery * (1 - 0.06 * at("guns")),
    loopEvery: f.loopEvery - f.loopStep * at("loop"),
    bombs,
    maxBombs: bombs + 2,
    magnet: 130 + 60 * at("magnet"),
    leader: 0, razor: 0, bubble: 0, quills: 0, lightning: 0,
    [plane.special.key]: special,
  };
}
// Catch this many parachuters in a run and the crew patches up the plane.
export const CREW = 8;

// size: half the width and height that a shot can hit. fire: [seconds between shots, chance to carry on]
export const ENEMIES = {
  scout: { hp: 1, points: 50, size: [22, 18], fire: 2.6 },
  red: { hp: 1, points: 100, size: [22, 18], fire: 0 },
  ace: { hp: 7, points: 300, size: [26, 22], fire: 1.3, coins: 2 },
  bomber: { hp: 26, points: 800, size: [58, 34], fire: 1.7, coins: 5 },
  gunboat: { hp: 9, points: 250, size: [18, 40], fire: 2.1, coins: 2, sea: true },
  destroyer: { hp: 32, points: 900, size: [24, 78], fire: 1.5, coins: 6, sea: true },
  stinger: { hp: 3, points: 200, size: [22, 20], fire: 0 }, // takes aim, then dives at you
  slipper: { hp: 4, points: 200, size: [22, 26], fire: 0 }, // Mother throws these
  mine: { hp: 10, points: 250, size: [26, 34], fire: 0, coins: 1 }, // bursts into a ring of shots
  sub: { hp: 16, points: 500, size: [20, 60], fire: 1.6, coins: 4, sea: true }, // can't be hit while it's under
  bunker: { hp: 10, points: 300, size: [22, 22], fire: 1.9, coins: 2, sea: true },
};

// ---- the kinds of mission ----
// Each suits one plane. Finish a mission in the right one and its coins count for half as much again.
// more: how many more small planes come. little: the health of the small ones. fire: how much more often enemies shoot. tough: health of the big ones.
// armor: how much of a light shot gets through to the big ones. boss: its health here. tricks: how it fights
// here, before its own tricks (the King always fights his own way).
export const COURSES = {
  dogfight: { name: "DOGFIGHT", about: "Aces everywhere. They dodge bombs.", plane: "hero", pic: "ace", boss: 0.8, tricks: ["aces", "planes", "stingers"] },
  storm: { name: "BULLET STORM", about: "They shoot and shoot. Be small.", plane: "hummingbird", pic: "orb", fire: 2.1, boss: 1.1, tricks: ["ring", "spiral", "fans", "wall"] },
  long: { name: "LONG HAUL", about: "It goes on and on. Be tough.", plane: "bathtub", pic: "cloud", boss: 1.1 },
  swarm: { name: "SWARM", about: "Little planes by the dozen.", plane: "porcupine", pic: "scout", more: 2, little: 2.4, boss: 0.7, tricks: ["planes", "behind", "stingers"] },
  extra: { name: "FAMILY BUSINESS", about: "There is no right plane for this.", plane: null, pic: "slipper", boss: 1 },
  heavy: { name: "HEAVY METAL", about: "Thick armor. Light shots bounce off.", plane: "thunderbox", pic: "bomber", tough: 1.2, armor: 0.65, boss: 1 },
};
// What gets through when a bomb goes off near these: they dodge.
export const BOMB_DODGE = { ace: 0.25, stinger: 0.25 };
export const RIGHT_PLANE_BONUS = 0.5;

// A boss's guns are its life: shots bounce off the rest of it, and it goes down with its last gun.
// Each gun lost slows its attacks. gunHp: the health of each. guns: where each sits, from the boss's middle. sea: it's a ship, so it can't be flown into.
// face: where its face is as it flies, and how wide, in its picture's own size. paint: the colours of the bits that fly off.
// tricks: its special attacks, in turn. It uses the first two at first, and one more every four missions.
export const BOSSES = {
  duchess: { name: "THE RUSTY DUCHESS", line: '"MIND THE PAINT!"', gunHp: 50, points: 5000, size: [52, 165], y: 280, sea: true, face: [0, 110, 62], paint: [0x7c4433, 0xa98a5e, 0x8b98a3],
    tricks: ["ring", "planes", "fans", "wall", "mines", "spiral"], guns: [[0, -54], [-30, -8], [30, -8], [0, 58], [0, 112]] },
  barn: { name: "THE FLYING BARN", line: '"WIDE LOAD COMING THROUGH!"', gunHp: 58, points: 6000, size: [150, 62], y: 215, face: [0, 34, 76], paint: [0xa5402f, 0xf3ead8, 0x7f2e22],
    tricks: ["planes", "wall", "stingers", "fans", "ring", "mines"], guns: [[-112, 4], [-58, 10], [58, 10], [112, 4]] },
  windbag: { name: "OLD WINDBAG", line: '"I COULD GO ON FOR HOURS!"', gunHp: 70, points: 7000, size: [62, 150], y: 272, face: [0, 96, 82], paint: [0xe2d3ea, 0xb9a3c9, 0x8b3f8f],
    tricks: ["spiral", "planes", "ring", "mines", "wall", "stingers"], guns: [[-44, -40], [44, -40], [-44, 50], [44, 50], [0, 118]] },
  trolley: { name: "THE TEA TROLLEY", line: '"ONE LUMP OR TWO?"', gunHp: 77, points: 8000, size: [60, 165], y: 280, sea: true, face: [0, 112, 70], paint: [0x5a4a66, 0x7a7f86, 0xf3ead8],
    tricks: ["planes", "stingers", "fans", "behind", "ring", "wall"], guns: [[-46, -54], [46, -54], [-46, 70], [46, 70]] },
  soggy: { name: "THE SOGGY BOTTOM", line: '"GLUB GLUB, SUCKER!"', gunHp: 77, points: 9000, size: [46, 160], y: 285, sea: true, dives: true, face: [0, 118, 58], paint: [0x3b6e63, 0x58948a, 0x8fbf5a],
    tricks: ["fans", "ring", "spiral", "behind", "wall", "stingers"], guns: [[0, -60], [0, 28], [0, 100]] },
  king: { name: "KING SOURPUSS", line: '"THAT\'S MY SKY!"', gunHp: 84, points: 25000, size: [185, 66], y: 225, face: [0, 20, 86], paint: [0x4a3a7a, 0xf2b632, 0x5d4a96],
    tricks: ["wall", "stingers", "spiral", "planes", "fans", "mines", "ring", "behind"], guns: [[-150, 22], [-98, 10], [-48, 0], [48, 0], [98, 10], [150, 22]] },
  // rest: longer between tricks. mends: she drops a repair with this many guns left. line: what she says as she arrives; says: and when this many of her guns are left
  mother: { name: "MOTHER SOURPUSS", line: '"WHO MADE MY BOY CRY?"', gunHp: 56, points: 50000, rest: 1.25, mends: [5, 2], size: [215, 72], y: 240, all: true, face: [0, 8, 92], paint: [0xd8689a, 0xfff4f8, 0xee9cc0],
    says: { 7: '"MY GOOD WING!"', 5: '"WAIT TILL YOUR FATHER HEARS!"', 3: '"I JUST HAD THIS CLEANED!"', 1: '"YOU ARE SO GROUNDED!"' },
    tricks: ["slippers", "ring", "wall", "aces", "spiral", "slippers", "mines", "fans", "behind"], guns: [[-198, 20], [-148, 12], [-98, 4], [-52, -2], [52, -2], [98, 4], [148, 12], [198, 20]] },
};

// Missions are put together from these pieces. A piece is a list of waves:
// [seconds until the next one, enemy, flight, how many, x from 0 (left) to 1 (right)].
// Flights: vee, line, weave, left, right (sweep across from that side), loop, hover, dive, behind, sail.
// A red squadron drops a power-up when you get all of them. In a mission, "~" flips a piece left to right.
const PIECES = {
  patrol: [[1.9, "scout", "vee", 3, 0.3], [1.9, "scout", "vee", 5, 0.65], [2, "scout", "left", 5]],
  snakes: [[1.5, "scout", "weave", 6, 0.3], [2.4, "scout", "weave", 6, 0.7]],
  pincer: [[0.5, "scout", "left", 6], [2.6, "scout", "right", 6]],
  loops: [[1.3, "scout", "loop", 6, 0.3], [2.4, "scout", "loop", 6, 0.7]],
  reds: [[2.2, "red", "right", 5]],
  redloop: [[2.2, "red", "loop", 5, 0.4]],
  redvee: [[0.8, "red", "vee", 5, 0.35], [2, "scout", "weave", 5, 0.75]],
  boats: [[1.4, "gunboat", "sail", 1, 0.3], [2.2, "gunboat", "sail", 1, 0.72], [1.6, "scout", "vee", 3, 0.5]],
  convoy: [[1.6, "gunboat", "sail", 2, 0.5], [2.2, "destroyer", "sail", 1, 0.5], [2, "gunboat", "sail", 2, 0.5]],
  warship: [[1.4, "destroyer", "sail", 1, 0.25], [2, "scout", "vee", 5, 0.65], [1.6, "scout", "right", 5]],
  fleet: [[1.2, "destroyer", "sail", 2, 0.5], [1.8, "ace", "hover", 1, 0.5], [2, "gunboat", "sail", 3, 0.5]],
  nest: [[1.8, "bunker", "sail", 1, 0.28], [2, "scout", "right", 5]],
  nests: [[2.4, "bunker", "sail", 1, 0.25], [1.6, "bunker", "sail", 1, 0.75], [1.8, "scout", "weave", 5, 0.5]],
  ace: [[1.8, "ace", "hover", 1, 0.5], [2, "scout", "vee", 5, 0.6]],
  aces: [[2.2, "ace", "hover", 2, 0.5], [2, "scout", "left", 5]],
  flock: [[2.6, "ace", "hover", 3, 0.5], [1.6, "scout", "weave", 5, 0.4]],
  bomber: [[2, "bomber", "line", 1, 0.4], [2.2, "scout", "left", 5]],
  bombers: [[2.4, "bomber", "line", 2, 0.5], [2, "scout", "vee", 5, 0.5]],
  escort: [[0.8, "bomber", "line", 1, 0.5], [2.6, "ace", "hover", 2, 0.5], [2, "scout", "loop", 6, 0.3]],
  stings: [[1.8, "stinger", "dive", 2, 0.5], [2, "stinger", "dive", 3, 0.5]],
  swarm: [[1.2, "stinger", "dive", 3, 0.3], [1.2, "stinger", "dive", 3, 0.7], [2.2, "scout", "weave", 6, 0.5]],
  party: [[1.6, "mine", "line", 2, 0.5], [2.2, "scout", "right", 5]],
  bigparty: [[1.6, "mine", "line", 3, 0.5], [1.6, "mine", "line", 2, 0.5], [2, "stinger", "dive", 2, 0.5]],
  subs: [[1.6, "sub", "sail", 1, 0.3], [1.8, "sub", "sail", 1, 0.7], [2, "scout", "loop", 5, 0.5]],
  wolfpack: [[1.8, "sub", "sail", 3, 0.5], [2, "stinger", "dive", 3, 0.5]],
  sneaky: [[2.4, "scout", "behind", 3, 0.3], [2, "scout", "vee", 5, 0.6]],
  ambush: [[0.4, "scout", "behind", 3, 0.25], [2.2, "scout", "behind", 3, 0.75], [2, "ace", "hover", 2, 0.5]],
};
const flip = ([gap, kind, flight, count, x = 0.5]) => [gap, kind, { left: "right", right: "left" }[flight] ?? flight, count, 1 - x];
const waves = (pieces) => pieces.split(" ").flatMap((p) => (p.endsWith("~") ? PIECES[p.slice(0, -1)].map(flip) : PIECES[p]));

// Six regions of four missions. Reaching a region lets you start there next time.
export const REGION_SIZE = 4;
export const REGIONS = ["CORAL SEA", "STORM COAST", "FROZEN NORTH", "FIRE ISLANDS", "NIGHT WATERS", "SOURPUSS EMPIRE"];
const m = (course, name, note, sea, boss, pieces, more = {}) => ({ course, name, note, sea, boss, waves: waves(pieces), ...more });
export const MISSIONS = [
  m("dogfight", "CORAL BAY", "The Sourpuss Squadron is back.", "blue", "duchess", "patrol reds boats snakes ace reds~ nest ace~ bomber patrol~"),
  m("storm", "PALM ISLANDS", "Guns in the coconuts.", "teal", "barn", "nest boats reds aces nests bomber~ redloop nest~ boats~ aces"),
  m("long", "LAGOON LANE", "Something's under the water.", "teal", "soggy", "loops subs reds~ stings boats~ ace patrol subs~ redvee bomber snakes nests stings~ reds aces pincer"),
  m("swarm", "SUNSET STRAIT", "Pretty. Pretty dangerous.", "sunset", "trolley", "pincer snakes redloop~ sneaky loops patrol reds stings pincer~ swarm"),

  m("storm", "THUNDER ALLEY", "Bring an umbrella.", "storm", "windbag", "aces party reds bombers nests flock redloop bigparty escort subs", { rain: true }),
  m("swarm", "SQUALL POINT", "Mind the floating mines.", "storm", "barn", "party snakes loops redvee swarm pincer reds~ sneaky~ party~ swarm~", { rain: true }),
  m("heavy", "SHIPWRECK SHOALS", "Add to the collection.", "blue", "duchess", "fleet reds convoy bombers warship redloop convoy~ nests bombers fleet~"),
  m("dogfight", "HURRICANE HARBOR", "Hold on to your hat.", "storm", "trolley", "ambush escort redvee~ flock stings aces reds ambush~ escort~ flock~", { rain: true }),

  m("long", "FROSTBITE SOUND", "Mittens on.", "ice", "soggy", "loops wolfpack reds stings nests aces redloop~ subs escort pincer boats bombers redvee swarm fleet party"),
  m("heavy", "ICEBERG ALLEY", "Mind the lumpy bits.", "ice", "windbag", "nests bombers reds~ fleet convoy redvee warship~ bombers~ fleet~ nests~", { snow: true }),
  m("dogfight", "PENGUIN POINT", "The penguins are neutral.", "ice", "barn", "flock aces redloop stings~ escort ambush flock~ reds escort~ aces~"),
  m("storm", "THE BIG CHILL", "Colder than their hearts.", "ice", "duchess", "flock wolfpack reds bigparty nests redvee escort bombers subs flock~", { snow: true }),

  m("heavy", "EMBER ISLES", "The floor really is lava.", "ember", "trolley", "nests fleet reds bombers convoy fleet~ redloop bombers~ nests~ fleet"),
  m("swarm", "CINDER STRAIT", "Smoking permitted.", "ember", "windbag", "ambush swarm redvee pincer snakes swarm~ reds~ loops bigparty pincer~ swarm"),
  m("storm", "MOUNT GRUMBLE", "It's in a mood too.", "ember", "barn", "nests flock redloop~ bombers bigparty nests~ wolfpack reds escort flock~"),
  m("long", "THE FRYING PAN", "Out of it, and into...", "ember", "soggy", "wolfpack nests~ reds swarm fleet escort redvee bigparty flock ambush reds~ convoy stings bombers pincer redloop flock~"),

  m("dogfight", "MIDNIGHT RUN", "Who turned off the lights?", "night", "barn", "flock ambush reds escort stings redloop flock~ ambush~ sneaky escort~"),
  m("heavy", "MOONLESS BAY", "Bring carrots.", "night", "soggy", "wolfpack fleet reds~ bombers convoy wolfpack~ redvee fleet~ bombers~ warship"),
  m("swarm", "THE WITCHING HOUR", "Nothing good happens now.", "night", "windbag", "swarm pincer redloop snakes~ ambush swarm~ reds loops bigparty~ pincer~ swarm", { rain: true }),
  m("storm", "LAST LIGHT", "Breakfast is a long way off.", "night", "trolley", "flock wolfpack redvee~ bigparty escort nests reds bombers flock~ wolfpack~"),

  m("heavy", "SOURPUSS HARBOR", "They're all home. And cranky.", "storm", "duchess", "fleet convoy reds bombers wolfpack fleet~ redloop warship bombers~ fleet", { rain: true }),
  m("long", "GRUMPY GULCH", "No smiling past this point.", "sunset", "soggy", "nests swarm reds~ bombers ambush fleet redvee flock wolfpack escort nests~ redloop swarm~ convoy reds aces bigparty"),
  m("swarm", "THE LONG FROWN", "Nearly there. Sort of.", "ember", "trolley", "swarm ambush redloop pincer snakes swarm~ reds bigparty loops pincer~ swarm"),
  m("dogfight", "THE KING'S TEATIME", "He did not invite you.", "night", "king", "flock escort reds ambush aces escort~ redvee flock~ stings redloop~ ambush~", { rain: true }),
];

// After the last mission they start again, tougher.
export const missionAt = (n) => MISSIONS[n % MISSIONS.length];
// One more, for a run marked extra. It opens with the last medal, and nothing in the game says so beforehand.
export const EXTRA = m("extra", "MOTHER'S DAY", "She heard what you did to her boy.", "ember", "mother", "ambush flock swarm~ reds escort bigparty reds~ flock~");
export const missionOf = (run) => (run.extra ? EXTRA : missionAt(run.mission));
// How much tougher mission n (from 0) is: how fast enemies fly and shoot, and how much health they and the
// bosses have. Health climbs steeply later on, to keep up with upgraded planes.
export const toughness = (n) => 1.05 + n * 0.065;
export const enemyHealth = (n) => 1.05 + n * 0.05 + n * n * 0.005;
export const bossToughness = (n) => 1 + n * 0.03 + n * n * 0.004;
// A hit costs a gun, but never below this level.
export const keepGuns = (n) => Math.min(3, 1 + Math.floor(n / (REGION_SIZE * 2)));

// A fresh start on mission n (from 0): later regions hand you guns and wingmen, so it's a fair fight.
export const startAt = (n) => {
  const region = Math.floor(n / REGION_SIZE);
  return { mission: n, guns: Math.min(3, region), wings: [region > 0, region > 0] };
};
export const startExtra = () => ({ ...startAt(MISSIONS.length - 1), extra: true });

export const POINTS = { coin: 25, pilot: 200, power: 500, mission: 2000 };
// What a finished red squadron drops, in turn.
export const DROPS = ["guns", "bomb", "guns", "wings", "repair", "guns", "bomb", "wings", "repair"];
