// Everything the game remembers, in localStorage on this phone only.
// The browser may clear it (clearing site data, or uninstalling the app); that only costs scores.
import { GOLD, MISSIONS, PLANES } from "./rules.js";

const KEY = "pilot-commander.v1"; // the working name; changing it would lose everyone's saved games
const BOARD_SIZE = 10;

const DEFAULTS = {
  player: null,    // { initials }: who plays on this phone
  sound: true,
  effects: true,   // every sound but the music, and the music, can each be turned off by themselves
  music: true,
  board: [],       // this phone's top 10, [{ initials, score, mission, at }], best first
  totals: { coins: 0, pilots: 0, runs: 0 },
  reached: 1,      // the furthest mission flown, from 1
  plane: "hero",   // the plane picked in the hangar
  levels: {},      // { hero: { guns: 2, … }, … }: levels bought for each plane
  upgrades: {},    // levels bought when they were still shared: every plane keeps them
  medals: [],      // the missions (from 0) won in the right plane
  extra: false,    // has the extra mission been opened?
  winners: [],     // the initials of everyone who has won it, on this phone
  spent: 0,        // coins spent in the hangar
  challenge: null, // { initials, score } from a dare link, until it is played
};

let cache = null;

function load() {
  if (cache) return cache;
  try {
    cache = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    cache = { ...DEFAULTS };
  }
  return cache;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Storage full or blocked (private window): keep playing, just without saving.
  }
}

export function get(name) {
  return load()[name];
}

export function set(name, value) {
  load()[name] = value;
  persist();
}

export function setInitials(initials) {
  const data = load();
  data.player = { initials };
  persist();
}

export function board() {
  return load().board;
}

export function topScore() {
  return Math.max(0, ...load().board.map((r) => r.score));
}

// The furthest mission flown (scores saved by an older version count too).
export function reached() {
  return Math.max(load().reached, ...load().board.map((r) => r.mission));
}

export function reach(mission) {
  if (mission > reached()) set("reached", mission);
}

// The furthest mission that can be picked, from 1. (After the last one they repeat, tougher.)
export function furthest() {
  return Math.min(MISSIONS.length, reached());
}

// A medal for winning a mission (from 0; past the last one they repeat) in the right plane. → is it new?
export function winMedal(mission) {
  const m = mission % MISSIONS.length;
  const { medals } = load();
  if (medals.includes(m)) return false;
  set("medals", [...medals, m]);
  return true;
}

export const allMedals = () => load().medals.length >= MISSIONS.length;

// The whole game is won: a crown for these initials, and one more plane for this phone.
export function winGame() {
  const { winners, player } = load();
  if (!winners.includes(player.initials)) set("winners", [...winners, player.initials]);
}
export const planes = () => (load().winners.length ? [...PLANES, GOLD] : PLANES);

// Coins left to spend: every coin ever collected, less what's been spent.
export function wallet() {
  return (load().totals.coins || 0) - load().spent;
}

// The levels a plane has, as { guns: 2, … }.
export function levelsOf(plane) {
  if (plane.maxed) return { ...plane.levels, [plane.special.key]: plane.special.values.length };
  const { levels, upgrades } = load();
  const own = { ...levels[plane.key] };
  for (const [key, most] of Object.entries(plane.levels)) own[key] = Math.max(own[key] ?? 0, Math.min(most, upgrades[key] ?? 0));
  return own;
}

export function buy(plane, key, cost) {
  const data = load();
  if (wallet() < cost) return false;
  const own = levelsOf(plane);
  data.spent += cost;
  data.levels = { ...data.levels, [plane.key]: { ...own, [key]: (own[key] ?? 0) + 1 } };
  persist();
  return true;
}

// Keeps what a run has collected so far, so it can be spent between missions. Returns the run, marked with
// how much of it is kept, so nothing counts twice.
export function bank(run) {
  const data = load();
  const { coins = 0, pilots = 0, banked = { coins: 0, pilots: 0 } } = run;
  const t = { ...DEFAULTS.totals, ...data.totals };
  data.totals = { ...t, coins: t.coins + coins - banked.coins, pilots: t.pilots + pilots - banked.pilots };
  persist();
  return { ...run, banked: { coins, pilots } };
}

// Saves a finished run's score. Its coins and pilots are kept by bank(). mission: the one it ended on, from 1.
// → { rank (1-10, or 0 if it missed the board), previousTop }
export function recordRun(score, mission) {
  const data = load();
  const previousTop = topScore();
  const entry = { initials: data.player.initials, score, mission, at: Date.now() };
  if (score > 0) {
    data.board = [...data.board, entry].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, BOARD_SIZE);
  }
  const t = { ...DEFAULTS.totals, ...data.totals };
  data.totals = { ...t, runs: t.runs + 1 };
  persist();
  return { rank: score > 0 ? data.board.indexOf(entry) + 1 : 0, previousTop };
}
