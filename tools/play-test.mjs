// node --experimental-websocket tools/play-test.mjs <folder for pictures> <part>
// Parts: screens, moves, end, hangar, specials, missions, extra, bosses, bot (bosses takes a boss number, 1 to 6, and bot a mission number,
// a plane and how many levels of each upgrade it has).
// Plays the test copy in a muted, phone-sized headless Chrome with real touches, and reports errors.
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [, , out, part, extra = "1", plane = "hero", ups = "0"] = process.argv;
const who = ["hero", "hummingbird", "bathtub", "porcupine", "thunderbox", "golden"].indexOf(plane);
mkdirSync(out, { recursive: true });
rmSync(join(out, `chrome-${part}-${extra}-${plane}`), { recursive: true, force: true }); // start as a new phone
const PORT = ["screens", "moves", "end", "bosses", "hangar", "specials", "missions", "extra"].includes(part) ? 9600 + ["screens", "moves", "end", "bosses", "hangar", "specials", "missions", "extra"].indexOf(part) * 10 + Number(extra) : 9680 + Number(extra) + who * 30 + (process.env.GAME_PORT === "8894" ? 200 : 0);
const chrome = spawn("google-chrome", ["--headless=new", "--mute-audio", `--remote-debugging-port=${PORT}`, "--user-data-dir=" + join(out, `chrome-${part}-${extra}-${plane}`),
  "--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist", "--window-size=540,960", "about:blank"], { stdio: "ignore", detached: true });
process.on("exit", () => { try { process.kill(-chrome.pid); } catch {} });
process.on("SIGTERM", () => process.exit(1)); // stopped early: still close Chrome
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 80 && !target; i++) {
  await sleep(250);
  try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page"); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
const errors = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push(JSON.stringify(d.params.args));
  waiting.get(d.id)?.(d);
};
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (e) => {
  const r = (await send("Runtime.evaluate", { expression: `(()=>{const s=game.scene.keys.Play; return ${e}})()`, returnByValue: true })).result;
  if (r?.exceptionDetails) errors.push(e.slice(0, 80) + ": " + r.exceptionDetails.exception?.description);
  return r?.result?.value;
};
const touch = (type, ...points) => send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })) });
const tap = async (x, y) => { await touch("touchStart", [x, y]); await sleep(60); await touch("touchEnd"); };
const shot = async (n) => writeFileSync(join(out, n + ".png"), Buffer.from((await send("Page.captureScreenshot")).result.data, "base64"));
const scene = () => js("game.scene.getScenes(true).map(x=>x.scene.key).join()");
const check = (what, ok, more = "") => { console.log(ok ? "ok  " : "FAIL", what, more); if (!ok) errors.push(what); };
const done = () => { console.log(part, extra, "errors:", errors); process.exit(errors.length ? 1 : 0); };
const goto = async (run) => { await js(`(game.scene.getScenes(true).forEach(x=>x.scene.stop()),game.scene.start("Play",${JSON.stringify(run)}),1)`); await sleep(1300); };

// waits until the first screen is up, however busy the computer is
const loaded = async () => {
  for (let i = 0; i < 80; i++) {
    const r = await send("Runtime.evaluate", { expression: 'typeof game!=="undefined"&&/Name|Title/.test(game.scene.getScenes(true).map(x=>x.scene.key).join())', returnByValue: true });
    if (r.result?.result?.value) break;
    await sleep(250);
  }
  await sleep(1000);
};
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 540, height: 960, deviceScaleFactor: 1, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 3 });
await send("Page.navigate", { url: `http://localhost:${process.env.GAME_PORT || 8803}/` });
await loaded();

if (part === "screens") {
  // the pictures tools/make-icons.py needs
  for (const key of ["hero", "bg-title"]) writeFileSync(join(out, key + ".png"), Buffer.from((await js(`game.textures.get("${key}").getSourceImage().toDataURL().split(",")[1]`)), "base64"));
  check("a new phone asks for initials", (await scene()) === "Name");
  await shot("1-name");
  await tap(270, 660); await sleep(1600);
  check("then the title", (await scene()) === "Title");
  await shot("2-title");
  await sleep(400);
  await tap(270, 870); await sleep(300);
  check("a stray tap does nothing", (await scene()) === "Title");
  // the tip jar: hidden without an address, one quiet link with one
  const jar = () => js('game.scene.keys.Title.children.list.some((o) => /coffee/.test(o.text ?? ""))');
  const setTip = async (url) => {
    await send("Runtime.evaluate", { expression: `import("/js/config.js").then((m) => { m.CONFIG.tipUrl = ${JSON.stringify(url)}; window.open = (...a) => { window.opened = a; }; game.scene.getScene("Title").scene.restart(); })`, awaitPromise: true });
    await sleep(1600);
  };
  await setTip("");
  check("no tip link without an address", !(await jar()));
  await tap(270, 888); await sleep(300);
  check("and nothing to tap there", !(await js("window.opened")));
  await setTip("https://example.com/tip");
  check("a tip link with one", await jar());
  await shot("2-tip");
  await tap(270, 888); await sleep(300);
  check("it opens the tip page in a new tab", (await js("(window.opened ?? []).join()")) === "https://example.com/tip,_blank,noopener");
  check("and the title stays", (await scene()) === "Title");
  await setTip("");
  await tap(358, 552); await sleep(900);
  check("HIGH SCORES opens", (await scene()) === "Board");
  await tap(270, 912); await sleep(1200);
  await tap(270, 455); await sleep(900);
  check("PLAY opens the mission card", (await scene()) === "Day");
  await shot("3-card");
  await tap(270, 888); await sleep(2500);
  check("a tap takes off", (await scene()) === "Play");
  await tap(510, 32); await sleep(500);
  check("the pause button pauses", (await scene()) === "Pause");
  await shot("4-pause");
  const kept = () => js('(d=>[d.sound,d.effects,d.music].join())(JSON.parse(localStorage.getItem("pilot-commander.v1")))');
  await tap(190, 751); await sleep(150); const a1 = await kept();
  await tap(348, 751); await sleep(150); const a2 = await kept();
  await shot("4-quiet");
  await tap(190, 751); await sleep(150); await tap(348, 751); await sleep(150); await tap(270, 665); await sleep(150); const a3 = await kept();
  await tap(270, 665); await sleep(150);
  check("music, effects and all sound can be turned off, and are remembered", [a1, a2, a3, await kept()].join(" ") === "true,true,false true,false,false false,true,true true,true,true", [a1, a2, a3].join(" "));
  await tap(270, 452); await sleep(400);
  check("KEEP PLAYING goes on", (await scene()) === "Play");
  await tap(508, 98); await sleep(250); await shot("4-muted");
  check("the speaker mutes without stopping the game", (await kept()) === "false,true,true" && (await scene()) === "Play" && (await js("s.muteText.text")) === "🔇");
  await tap(508, 98); await sleep(150);
  check("and brings it back", (await kept()) === "true,true,true" && (await js("s.muteText.text")) === "🔊");
  await js("(s.run.score=12345,s.run.coins=40,s.run.pilots=3,1)");
  await tap(510, 32); await sleep(500);
  await tap(270, 562); await sleep(2600);
  check("QUIT shows the results", (await scene()) === "Results");
  await shot("5-results");
  await tap(190, 878); await sleep(500);
  await shot("6-scores");
  check("the score is on the board", (await js('JSON.parse(localStorage.getItem("pilot-commander.v1")).board[0].score')) === 12345);
  await js(`(game.scene.getScenes(true).forEach(x=>x.scene.stop()),game.scene.start("Day",{mission:1,score:9000}),1)`); await sleep(700);
  await shot("7-card2");
  await js(`(localStorage.setItem("pilot-commander.v1",JSON.stringify({player:{initials:"TST"},reached:9})),1)`);
  await send("Page.reload"); await sleep(400); await loaded();
  await shot("8-title");
  await tap(270, 455); await sleep(900);
  check("PLAY starts at the furthest mission", (await js("game.scene.keys.Day.run.mission")) === 8);
  await js(`(game.scene.getScenes(true).forEach(x=>x.scene.stop()),game.scene.start("Title"),1)`); await sleep(1200);
  done();
}
await js('(localStorage.setItem("pilot-commander.v1",JSON.stringify({player:{initials:"TST"}})),1)');
await send("Page.reload");
await sleep(400);
await loaded();

if (part === "moves") {
  await goto({});
  const from = await js("({x:s.plane.x,y:s.plane.y})");
  await touch("touchStart", [200, 800]); await touch("touchMove", [260, 740]); await sleep(300);
  const to = await js("({x:s.plane.x,y:s.plane.y})");
  check("the plane follows the thumb both ways", to.x - from.x > 60 && from.y - to.y > 60, JSON.stringify([from, to]));
  await touch("touchStart", [260, 740], [58, 894]); await sleep(150);
  check("LOOP works while the other thumb flies", await js("s.loopLeft>0"));
  await sleep(300); await shot("loop");
  const hp = await js("(s.orb(s.plane.x,s.plane.y,0,0),s.run.hp)"); await sleep(100);
  check("nothing hits it in a loop", (await js("s.run.hp")) === hp);
  await js("(s.live.orb.forEach(o=>o.setActive(false)),1)");
  await sleep(1100);
  await js("(s.safe=0,s.live.orb.forEach(o=>o.setActive(false)),s.orb(s.plane.x,s.plane.y,0,0),1)"); await sleep(120);
  check("a shot hurts it otherwise", (await js("s.run.hp")) === hp - 1);
  await touch("touchEnd");
  await js("(s.enemies.forEach(e=>s.remove(e,false)),s.waveIn=99,s.addWave('scout','vee',5,0.5),1)"); await sleep(1300);
  await tap(482, 894); await sleep(900);
  check("every plane's gun makes a sound", (await send("Runtime.evaluate", { expression: 'import("/js/audio.js").then(a=>{a.unlock();["hero","hummingbird","bathtub","porcupine","thunderbox"].forEach(p=>a.shoot(p));["hit","nope","launch"].forEach(n=>a.play(n));return "fine"})', awaitPromise: true, returnByValue: true })).result.result.value === "fine");
  check("BOMB clears the sky", (await js("s.enemies.length")) === 0 && (await js("s.run.bombs")) === 1);
  await js("(s.addWave('red','vee',5,0.5),1)"); await sleep(900);
  await js("([...s.enemies].forEach(e=>s.destroyEnemy(e)),1)");
  check("a whole red squadron drops a prize", (await js("s.live.drop.length")) === 1);
  await js("(['guns','guns','guns','guns','guns','wings','repair','bomb'].forEach(k=>s.getPower(k)),s.safe=99,1)"); await sleep(900);
  check("prizes work", await js("s.run.guns===4&&s.run.wings[0]&&s.run.wings[1]&&s.run.hp===5&&s.run.bombs===2"), await js("JSON.stringify(s.run)"));
  await js("(s.enemies=[],s.run.guns=2,s.safe=0,s.hit(),1)");
  check("a hit costs a gun", (await js("s.run.guns")) === 1);
  await js("(s.safe=99,s.shoot=()=>{},s.addWave('stinger','dive',1,0.8),1)"); await sleep(1200);
  await js("s.at.x=100"); await sleep(1300);
  check("a stinger dives at the plane", await js("!s.enemies.length||(s.enemies[0].dive&&s.enemies[0].pic.x<400)"));
  await js("(s.live.orb.forEach(o=>o.setActive(false)),s.addWave('mine','line',1,0.8),1)"); await sleep(1800);
  await js("(s.destroyEnemy(s.enemies.find(e=>e.kind==='mine')),1)");
  check("a mine bursts into shots", (await js("s.live.orb.filter(o=>o.active).length")) >= 8);
  await js("(s.addWave('sub','sail',1,0.5),s.addWave('scout','behind',3,0.3),s.addWave('mine','line',1,0.8),1)"); await sleep(2400);
  await shot("newcomers");
  await sleep(3400);
  check("planes from behind fly off the top", await js("!s.enemies.some(e=>e.flight==='behind')"));
  await js("(s.addWave('destroyer','sail',1,0.3),s.addWave('bunker','sail',1,0.75),s.addWave('bomber','line',1,0.5),s.addWave('ace','hover',2,0.5),s.shoot=()=>{},1)"); await sleep(3300);
  await shot("everyone");
  await js("([...s.enemies].forEach(e=>s.destroyEnemy(e)),1)"); await sleep(60);
  await shot("booms"); await sleep(290);
  await shot("wrecks");
  await sleep(700);
  check("explosions clear away", await js("!s.children.list.some(o=>/^boom/.test(o.texture?.key))"));
  done();
}
if (part === "end") {
  await goto({ hp: 1, score: 500 });
  await js("(s.safe=0,s.orb(s.plane.x,s.plane.y,0,0),1)"); await sleep(400);
  check("the last hit brings it down", (await js("s.phase")) === "down");
  await sleep(3800);
  check("then the results", (await scene()) === "Results");
  await tap(270, 632); await sleep(900);
  check("PLAY AGAIN starts over", (await scene()) === "Day");
  await sleep(300); await tap(270, 888); await sleep(1500);
  check("fresh plane", await js("s.run.hp===5&&s.run.score<400&&s.phase==='fly'&&s.plane.visible"));
  done();
}
if (part === "hangar") {
  const saved = () => js('JSON.parse(localStorage.getItem("pilot-commander.v1"))');
  const visit = async (more) => { // open the hangar with this saved
    await js(`(localStorage.setItem("pilot-commander.v1",${JSON.stringify(JSON.stringify({ player: { initials: "TST" }, ...more }))}),1)`);
    await send("Page.reload"); await sleep(400); await loaded();
    await shot("h-title");
    await tap(180, 552); await sleep(800);
  };
  await visit({ totals: { coins: 105, pilots: 70, runs: 3 } });
  check("the hangar opens, with coins from earlier runs", (await scene()) === "Hangar");
  await shot("h-1");
  await tap(456, 556); await sleep(200);
  let d = await saved();
  check("an upgrade costs coins, for one plane", d.levels.hero.guns === 1 && d.spent === 20 && !d.levels.hummingbird, JSON.stringify([d.levels, d.spent]));
  await tap(456, 486); await sleep(200);
  d = await saved();
  check("a special can be bought", d.levels.hero.leader === 1 && d.spent === 80);
  await tap(456, 486); await sleep(200);
  d = await saved();
  check("not without enough coins", d.levels.hero.leader === 1 && d.spent === 80);
  await shot("h-2");
  await tap(478, 235); await sleep(200); await tap(270, 416); await sleep(300);
  check("an unlocked plane can be picked", (await saved()).plane === "hummingbird");
  await tap(478, 235); await sleep(200); await shot("h-locked"); await tap(270, 416); await tap(456, 556); await sleep(300);
  d = await saved();
  check("a locked one can't, nor be upgraded", d.plane === "hummingbird" && d.spent === 80);
  await tap(270, 918); await sleep(900);
  check("BACK goes to the title", (await scene()) === "Title");
  await goto({});
  check("the plane flies with its own numbers", await js("s.plane.texture.key==='hummingbird'&&s.run.hp===4&&s.fly.fireEvery===0.14&&s.fly.loopEvery===3.5&&!s.run.wings[0]"));
  await js("(s.waveIn=99,s.safe=99,s.run.hp=2,s.run.pilots=7,s.bailOut(s.plane.x,s.plane.y),1)"); await sleep(300); await shot("h-crew");
  check("a full crew mends the plane", await js("s.run.hp===3&&s.run.pilots===8"));
  await js("(s.run.coins=33,s.run.pilots=90,s.quit(),1)"); await sleep(2000);
  await shot("h-results");
  d = await saved();
  check("the run's coins and pilots are kept", d.totals.coins === 138 && d.totals.pilots === 160);
  await tap(270, 726); await sleep(800);
  check("the results lead to the hangar", (await scene()) === "Hangar");
  // the mission card: pick the right plane
  await visit({ totals: { coins: 0, pilots: 70, runs: 3 }, upgrades: { guns: 5, armor: 1 } });
  await js(`(game.scene.getScenes(true).forEach(x=>x.scene.stop()),game.scene.start("Day",{mission:1,health:0.5}),1)`); await sleep(900);
  await shot("c-wrong");
  await tap(478, 620); await sleep(300); await shot("c-right");
  await tap(270, 888); await sleep(1500);
  check("the card's plane flies the mission", await js("s.plane.texture.key==='hummingbird'&&s.course.plane==='hummingbird'"));
  check("old shared levels count, up to the plane's limit; damage carries over", await js("Math.abs(s.fly.fireEvery-0.14*0.76)<1e-6&&s.fly.hp===5&&s.run.hp===3"), await js("JSON.stringify([s.fly.fireEvery,s.fly.hp,s.run.hp])"));
  await js("(s.run.coins=20,s.nextWave=99,s.waveIn=0,s.safe=1e9,1)"); await sleep(3500);
  await js("([...s.boss.guns].forEach(g=>s.hurtBoss(1e6,g)),1)"); await sleep(950); await shot("face-1"); await sleep(250); await shot("face-2"); await sleep(300);
  const won = await js("s.run.coins"); await sleep(500); await shot("c-bonus");
  check("the medal is the face that mission's boss wore", await js("s.children.list.some(o=>o.texture?.key==='medal-1')&&s.textures.exists('face-barn-1-2')"));
  check("and a medal, once", (await saved()).medals.join() === "1" && (await js("s.small.text")).includes("MEDAL"));
  check("the right plane earns half as much again", won >= 30, String(won));
  await sleep(4000);
  check("then the next card", (await scene()) === "Day");
  done();
}
if (part === "missions") {
  const saved = () => js('JSON.parse(localStorage.getItem("pilot-commander.v1"))');
  const day = () => js("game.scene.keys.Day.run");
  const win = async () => { // jump to the boss and beat it
    await js("(s.nextWave=99,s.waveIn=0,s.safe=1e9,1)"); await sleep(3500);
    await js("([...s.boss.guns].forEach(g=>s.hurtBoss(1e6,g)),1)"); await sleep(5600);
  };
  await js(`(localStorage.setItem("pilot-commander.v1",${JSON.stringify(JSON.stringify({ player: { initials: "TST" }, reached: 7, totals: { coins: 10, pilots: 58, runs: 2 } }))}),1)`);
  await send("Page.reload"); await sleep(400); await loaded();
  await shot("m-title");
  await tap(270, 625); await sleep(800);
  check("MISSIONS opens the map", (await scene()) === "Missions");
  await shot("m-map");
  await tap(460, 340); await sleep(250); await shot("m-locked");
  check("a mission not reached yet is locked", (await scene()) === "Missions");
  await tap(200, 340); await sleep(900);
  let d = await day();
  check("one reached can be picked, with its region's guns", (await scene()) === "Day" && d.mission === 5 && d.guns === 1 && d.wings[0]);
  await js(`(game.scene.getScenes(true).forEach(x=>x.scene.stop()),game.scene.start("Missions"),1)`); await sleep(800);
  await tap(200, 215); await sleep(900); await shot("m-card");
  check("an early one can be flown again", (await day()).mission === 1);
  await tap(270, 888); await sleep(1500);
  await js("(s.run.coins=200,s.run.pilots=5,1)");
  await win();
  d = await day();
  let v = await saved();
  check("no medal in the wrong plane", !v.medals?.length);
  check("a win keeps the coins and pilots at once", (await scene()) === "Day" && d.coins >= 200 && v.totals.coins === 10 + d.coins && v.totals.pilots === 58 + d.pilots, JSON.stringify([v.totals, d.coins, d.pilots]));
  check("flying an old one doesn't lose the furthest", v.reached === 7);
  check("a plane unlocked in the run can be picked", (await js("game.scene.keys.Day.planes.length")) === 2);
  await shot("m-between");
  await tap(73, 888); await sleep(800);
  check("the card leads to the hangar", (await scene()) === "Hangar");
  await tap(456, 556); await sleep(200); await shot("m-hangar");
  await tap(270, 918); await sleep(900);
  let e = await day();
  check("and back to the same run", (await scene()) === "Day" && e.mission === 2 && e.score === d.score && (await saved()).spent === 20);
  await tap(270, 888); await sleep(1500);
  await js("(s.run.coins+=7,s.quit(),1)"); await sleep(2500);
  const total = (await saved()).totals;
  check("nothing counts twice", total.coins === 10 + (await js("s.run.coins")) && total.pilots === 58 + (await js("s.run.pilots")) && total.runs === 3, JSON.stringify(total));
  await shot("m-results");
  await tap(270, 632); await sleep(900);
  check("PLAY AGAIN is the same mission", (await day()).mission === 2);
  await tap(270, 888); await sleep(1500); await win();
  const score = (await day()).score;
  await tap(467, 888); await sleep(900);
  v = await saved();
  check("MISSIONS on the card ends the run and keeps its score", (await scene()) === "Missions" && v.board.some((r) => r.score === score && r.mission === 3) && v.totals.runs === 4, JSON.stringify(v.board));
  // winning the furthest one opens the next; the map copes with runs past the last mission
  await tap(330, 340); await sleep(900); await tap(270, 888); await sleep(1500); await win();
  check("a win opens the next mission", (await saved()).reached === 8);
  await js(`(localStorage.setItem("pilot-commander.v1",${JSON.stringify(JSON.stringify({ player: { initials: "TST" }, reached: 30, medals: [0, 1, 2, 7, 23] }))}),1)`);
  await send("Page.reload"); await sleep(400); await loaded();
  await tap(270, 625); await sleep(800); await shot("m-all");
  await tap(460, 840); await sleep(900);
  check("the last mission can be picked", (await day()).mission === 23);
  await js("(history.back(),1)"); await sleep(1200);
  check("the back gesture leaves the card", (await scene()) === "Title");
  done();
}
if (part === "extra") {
  const saved = () => js('JSON.parse(localStorage.getItem("pilot-commander.v1"))');
  const day = () => js("game.scene.keys.Day.run");
  const win = async () => { await js("(s.nextWave=99,s.waveIn=0,s.safe=1e9,1)"); await sleep(3000); await js("([...s.boss.guns].forEach(g=>s.hurtBoss(1e6,g)),1)"); };
  const all = [...Array(24).keys()];
  const keep = async (more) => { await js(`(localStorage.setItem("pilot-commander.v1",${JSON.stringify(JSON.stringify({ player: { initials: "TST" }, reached: 24, totals: { coins: 50, pilots: 600, runs: 9 }, ...more }))}),1)`); await send("Page.reload"); await sleep(400); await loaded(); };
  // one medal short: nothing gives it away
  await keep({ medals: all.slice(1) });
  await tap(270, 625); await sleep(700);
  check("nothing on the map gives it away", !(await js('game.scene.keys.Missions.children.list.some(o=>/MOTHER/.test(o.text||""))')));
  await tap(78, 215); await sleep(900); await tap(270, 888); await sleep(1300);
  await win(); await sleep(4300);
  check("the last medal turns the lights out", (await scene()) === "Extra" && (await saved()).medals.length === 24);
  await sleep(1500); await shot("x-1"); await sleep(4200); await shot("x-2"); await sleep(4100); await shot("x-3"); await sleep(3000); await shot("x-4");
  check("the extra mission is open", (await saved()).extra === true);
  await tap(270, 764); await sleep(900); await shot("x-card");
  let d = await day();
  check("the run carries on into it", (await scene()) === "Day" && d.extra && d.score > 1000);
  await tap(270, 888); await sleep(1300);
  // losing: again means her again
  await js("(s.safe=0,s.run.hp=1,s.hit(),1)"); await sleep(3600); await shot("x-lost");
  await tap(270, 632); await sleep(900);
  check("PLAY AGAIN goes back to it", (await day()).extra === true);
  await tap(270, 888); await sleep(1300); await win(); await sleep(6400);
  check("beating it brings the ending", (await scene()) === "Ending" && (await saved()).winners.join() === "TST");
  await sleep(2500); await shot("x-end1");
  await js("(game.scene.keys.Ending.roll.y=-900,1)"); await sleep(300); await shot("x-end2");
  await tap(270, 480); await sleep(1500); await shot("x-end3");
  await tap(270, 874); await sleep(1200); await shot("x-title");
  check("then the title", (await scene()) === "Title");
  await tap(180, 552); await sleep(800); await tap(62, 235); await sleep(300); await shot("x-gold");
  await tap(270, 416); await sleep(200);
  check("the gold plane is in the hangar", (await saved()).plane === "golden");
  await tap(270, 918); await sleep(900); await tap(358, 552); await sleep(700); await shot("x-board");
  await goto({ mission: 3 });
  check("and it flies, with everything on", await js("s.fly.hp===10&&s.run.wings.length===4&&s.phase==='fly'"), await js("s.fly.hp"));
  await keep({ medals: all }); await tap(270, 455); await sleep(700);
  check("closing the app before the reveal doesn't lose it", (await scene()) === "Extra");
  await keep({ medals: all, extra: true }); await tap(270, 625); await sleep(700); await shot("x-map"); await tap(340, 922); await sleep(700);
  check("afterwards it's on the map", (await day()).extra === true);
  done();
}
if (part === "specials") {
  const fly = async (key, special, value) => {
    await js(`(localStorage.setItem("pilot-commander.v1",${JSON.stringify(JSON.stringify({ player: { initials: "TST" }, plane: key, reached: 9, levels: { [key]: { [special]: value } } }))}),1)`);
    await send("Page.reload"); await sleep(400); await loaded();
    await goto({ mission: 1, guns: 2 });
    await js("(s.waveIn=99,s.fireIn=1e9,s.safe=0,1)");
  };
  await fly("hero", "leader", 3);
  check("four wingmen", await js("s.run.wings.length===4&&s.run.wings.every(Boolean)"));
  await js("(s.fireIn=0,1)"); await sleep(500); await shot("s-hero"); await js("(s.run.wings=[true,false,false,true],s.wingsIn=0.2,1)"); await sleep(600);
  check("lost wingmen come back", await js("s.run.wings.every(Boolean)"));
  await fly("hummingbird", "razor", 2);
  await js("(s.addEnemy('bomber','line',0,1,0.5),s.enemies[0].t=11,s.enemies[0].fire=0,s.enemies[0].was=s.enemies[0].hp,s.prey=s.enemies[0],s.loop(),1)"); await sleep(450); await shot("s-hummingbird"); await sleep(500);
  check("the loop slices", await js("s.prey.hp<s.prey.was&&s.run.hp===4"), await js("JSON.stringify([s.prey.hp,s.prey.was,s.prey.pic.y])"));
  await fly("bathtub", "bubble", 1);
  await sleep(200); await shot("s-bathtub");
  await js("(s.orb(s.plane.x,s.plane.y,0,0),1)"); await sleep(150);
  check("the bubble takes a hit", await js("s.run.hp===8&&s.bubbleIn>14"));
  await js("(s.safe=0,s.orb(s.plane.x,s.plane.y,0,0),1)"); await sleep(150);
  check("and then it's gone", await js("s.run.hp===7"));
  await fly("porcupine", "quills", 3);
  await js("(s.addWave('scout','vee',5,0.2),s.quillIn=0,1)"); await sleep(1500); await js("(s.quillIn=0,1)"); await sleep(250); await shot("s-porcupine"); await sleep(1500);
  check("quills hunt planes down by themselves", await js("s.enemies.length<5"), await js("String(s.enemies.length)"));
  await fly("thunderbox", "lightning", 3);
  await js("(s.nextWave=99,s.waveIn=0,s.safe=1e9,1)"); await sleep(4200);
  await js("(s.was=s.boss.guns.reduce((n,g)=>n+Math.max(0,g.hp),0),s.bomb(),1)"); await sleep(1050); await shot("s-thunderbox"); await sleep(2200);
  check("lightning hits a boss's guns", await js("s.boss.guns.reduce((n,g)=>n+Math.max(0,g.hp),0)<s.was-80"), await js("s.was+' to '+s.boss.guns.reduce((n,g)=>n+Math.max(0,g.hp),0)"));
  done();
}
if (part === "bosses") {
  const m = [1, 2, 5, 3, 4, 24, 24][extra - 1] - 1; // a mission with each boss
  await goto({ mission: m, extra: extra === "7", guns: 2, wings: [true, true] });
  // no waves first, and nothing can hurt the plane; the boss gets to use every trick
  await js("(s.nextWave=99,s.waveIn=0,s.fireIn=1e9,s.hit=()=>{},1)"); await sleep(4500);
  check("a boss comes", await js("!!s.boss"), await js("s.boss?.name"));
  const tricks = await js("(s.boss.tricks=s.boss.tricks.length>7?s.boss.tricks:['ring','planes','fans','wall','mines','spiral','stingers','behind'],s.tried=[],s.old=s.trick,s.trick=function(b,k,t){this.tried.push(k);this.old(b,k,t)},s.boss.tricks.length)");
  for (let i = 0; i < 6; i++) { await sleep(3400); if (i % 2) await shot(`boss-${extra}-${i}`); }
  check("it has tricks", (await js("s.tried.length")) >= 4, await js("s.tried.join()"));
  await js("(s.jump=0,s.lastX=s.boss.pic.x,s.events.on('update',()=>{if(!s.boss)return;s.jump=Math.max(s.jump,Math.abs(s.boss.pic.x-s.lastX));s.lastX=s.boss.pic.x}),1)");
  // shots at the rest of it do nothing
  await js("(s.boss.tricks=['ring'],s.boss.guns.forEach(g=>g.hp=g.max=60),s.fireIn=1e9,s.live.shot.forEach(o=>o.setActive(false)),1)");
  await js("(()=>{const b=s.boss,live=b.guns; for(let k=0;k<30;k++){const x=b.pic.x+(k%2?1:-1)*(12+k*2),y=b.pic.y+(k%5)*6-12; if(live.every(g=>Math.abs(x-b.pic.x-g.dx)>42)){const o=s.take('shot',x,y);Object.assign(o,{vx:0,vy:-10,power:5,home:false,hunts:false});}} return 1})()"); await sleep(250);
  check("shots at its body bounce off", await js("s.boss.guns.every(g=>g.hp===60)&&!!s.boss"));
  let wounded = false;
  // every gun can be shot out from below; it lives until the last one goes, and no longer
  await js("(s.boss.guns.forEach(g=>g.hp=g.max=6),s.all=s.boss,s.early=false,s.oldDown=s.bossDown,s.bossDown=function(){s.early=s.all.guns.some(g=>g.hp>0);s.oldDown()},s.fireIn=0,1)");
  for (let i = 0; i < 250 && (await js("!!s.boss")); i++) { if (!wounded && (await js("s.boss?.holes.length>=s.boss?.guns.length-1"))) { wounded = true; await sleep(350); await shot(`wounded-${extra}`); } await js("(g=>g&&(s.at.x=s.boss.pic.x+g.dx,1))(s.boss?.guns.find(g=>g.hp>0))"); await sleep(80); if (i === 10) await shot(`guns-${extra}`); }
  check("it goes down with its last gun, not before", await js("!s.boss&&s.phase==='won'&&!s.early&&s.all.guns.every(g=>g.hp<=0)"));
  check("it never jumps, even when it gets angry", await js("s.jump<15"), await js("s.jump.toFixed(1)"));
  await shot("apart-" + extra); await sleep(500); await shot("apart2-" + extra);
  await sleep(1800); await shot("won-" + extra); await sleep(3200);
  if (extra === "7") { check("then the ending", (await scene()) === "Ending"); done(); }
  check("on to the next mission", (await scene()) === "Day" && (await js("game.scene.keys.Day.run.mission")) === m + 1);
  await shot("card-" + (m + 2));
  done();
}
// A plain player, at three times the speed, that is never shot down: it counts the hits instead. It dodges
// what's near, otherwise lines up with a target and picks up prizes. It loops out of trouble, and bombs crowds
// and bosses.
const all = Object.fromEntries(["guns", "armor", "loop", "bombs", "magnet", "leader", "razor", "bubble", "quills", "lightning"].map((k) => [k, Number(ups)]));
await js(`(localStorage.setItem("pilot-commander.v1",${JSON.stringify(JSON.stringify({ player: { initials: "TST" }, plane, upgrades: all, levels: { [plane]: { [["leader", "razor", "bubble", "quills", "lightning"][who]]: Math.min(3, Number(ups)) } } }))}),1)`);
await send("Page.reload"); await sleep(400); await loaded();
await goto({ mission: Math.min(24, extra) - 1, extra: extra === "25", guns: Math.min(3, Math.floor((extra - 1) / 4)), wings: [extra > 4, extra > 4] });
await js(`(s.hits=0,s.used=0,s.maxHp=s.fly.hp,s.realHit=s.hit,s.hit=function(){this.hits++;this.run.hp=99;this.realHit()},1)`);
await js(`(s.events.on("update",(t,ms)=>{ if(s.phase!=="fly")return; if(s.boss)s.bossT=s.boss.t; const p=s.plane; let fx=0,fy=0,close=0; const big=95;
  for(const o of [...s.live.orb,...s.enemies.filter(e=>!e.sea).map(e=>e.pic)]){const dx=p.x-o.x,dy=p.y-o.y,d=Math.hypot(dx,dy)||1; if(d<big){fx+=dx/d*(big-d);fy+=dy/d*(big-d)*.5;} if(d<48)close++;}
  if(close>1&&s.safe<=0)s.loop();
  s.bombGap=(s.bombGap||0)-ms/1000; if(s.bombGap<0&&s.clock>3&&(s.boss?.t>4||s.live.orb.length>16||s.enemies.filter(e=>e.hp>8).length>2)){s.bomb();s.bombGap=1.6;}
  if(Math.abs(fx)+Math.abs(fy)<8){const d=s.live.drop[0]||s.live.chute.find(c=>c.y>250); const g=s.boss?.guns.filter(g=>g.hp>0).sort((a,b)=>Math.abs(s.boss.pic.x+a.dx-p.x)-Math.abs(s.boss.pic.x+b.dx-p.x))[0]; const e=(g?{x:s.boss.pic.x+g.dx,y:0}:s.boss?.pic)||s.enemies.filter(e=>e.pic.y>0&&e.pic.y<p.y-60).sort((a,b)=>b.pic.y-a.pic.y)[0]?.pic; const w=d||e; fx=w?w.x-p.x:270-p.x; fy=(d?d.y:720)-p.y;}
  s.update(0,Math.min(ms,17));s.update(0,Math.min(ms,17));
  const v=Math.min(1,990*(s.fly.drag/1.35)*ms/1000/(Math.hypot(fx,fy)||1)); s.steer(fx*v,fy*v); }),1)`);
const start = Date.now();
let before = null;
for (let i = 0; i < 80 && (await scene()) === "Play"; i++) {
  await sleep(1000);
  if (i % 12 === 7) await shot(`bot${extra}-${plane}-${i}`);
  if (before === null && (await js("!!s.boss"))) before = await js("s.hits");
}
const hits = await js("s.hits");
const hp = await js("s.maxHp");
console.log(JSON.stringify({ mission: Number(extra), plane, hits, before, hp, bossSeconds: Math.round(await js("s.bossT")), planesLost: +(hits / hp).toFixed(2), seconds: Math.round((Date.now() - start) / 1000), ended: await scene(), coins: await js("s.run.coins"), pilots: await js("s.run.pilots") }));
done();
