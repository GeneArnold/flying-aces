# Flying Aces

A Fun Shed game (working name Pilot Commander, still in the folder and the save key), started 2026-12-26: a vertical arcade shooter with propeller planes, the sea, ships and
bosses. Gene asked for one like an ad he saw (1945 Air Force) and the old arcade game 1942.

- **Genre only.** Original planes, bosses, names, missions, music and title. Nothing copied from either game.
- **House kit:** `../thefunshed/wiki/kit.md` (v1.5). Shared files came from `../turkey-escape`. Kit questions
  go to the `funshed` session. The kit's Day card is the mission card (`DayScene.js`).
- **What makes a game fun:** `../thefunshed/wiki/fun.md`, much of it learned here. Read it before adding features.
- **Space Ranger** (`../space-ranger`) is the other shooter. Keep this one different: free movement, ships
  below, islands, bombs, the loop. Share no code beyond the kit.
- The enemy is the **Sourpuss Squadron**: a grumpy lot, no real country. Nobody is hurt: pilots
  bail out, and catching one scores.
- Commit and push only when Gene asks; a push to `main` is a release. AWS only. Ask Gene before using cerebro.

## Files
- `js/rules.js`: every number: guns, enemies, bosses, missions, waves.
- `js/scenes/PlayScene.js`: the flying. `js/textures.js`: all the art, drawn in code (Gene likes it as it is;
  no painted art needed). `js/audio.js`: effects and music (our own march; Ride of the Valkyries for bosses).
- The look (Gene, 2026-12-27: "a little bit more 1980s arcade game looking. But I kind of like the sharp
  edges"): keep the sharp drawn art. The arcade part is the lettering for big words and numbers (`arcade()` in
  `ui.js`; small print stays plain so it can be read), the HIGH score over yours, stepped explosions (`boom0-3`),
  and faint screen lines (`style.css`). No balloons: Gene found them silly, so they're floating mines.
- Gun sounds: Gene called the first ones "just little tick noises" (2026-12-27). Each plane now has its own gun
  (`GUNS` and `VOICE` in `audio.js`). Compare them at `tools/sounds.html`. Aim for 70 ms or more, mostly between
  200 and 1500 Hz, louder than the music and quieter than an explosion. Gene's ears decide.
  He picked the machine gun and the heavy gun, and wants it easy to turn off ("any sound will get old fast"): the
  pause screen has SOUND (everything), MUSIC and EFFECTS switches, and a small speaker under the pause button mutes
  without stopping the game. Three controls, no more (Gene: "let's not turn this into a sound studio").
- `sw.js` FILES must list every file the game needs.

## The hangar (Gene, 2026-12-27: "no reason to collect the coins or the parachuters")
- Coins buy upgrades, pilots caught (over all runs) unlock planes, and every `CREW` pilots in a run mend the
  plane. Keep both worth collecting.
- Planes must stay different when maxed (Gene, same day; the model is Hill Climb Racing): each has its own
  upgrades, limits and one special. Never make an upgrade shared again. Levels bought while they were shared
  stay on every plane (`upgrades` in storage, old saves only).
- The right plane for the course: each mission has a course (`COURSES`) that suits one plane, picked on the
  mission card before every mission. After changing planes or courses, run the `bot` test for all five planes
  on all five courses: the right plane should come out best, or close to it.
- Any mission reached can be flown again for more coins and pilots (Gene, same day): `MissionsScene.js`. It pays
  the same as the first time.
- The wallet is `totals.coins - spent`. `store.bank(run)` adds a run's coins and pilots after every mission won
  and at the end, and marks the run so nothing counts twice. The mission card leads to the hangar and back.

## Difficulty (Gene, 2026-12-27: "way too easy", wanted way more levels)
- 24 missions in 6 regions of 4, each built from named wave pieces in `rules.js`. Any mission
  reached can be flown again. After mission 24 they repeat, tougher.
- A hit costs a gun, down to a minimum for the region (`keepGuns`). Without the minimum it spirals.
- A boss's guns are its life (Gene, 2026-12-27, after 1943, where a ship goes down when its guns are gone): shots at
  its body bounce off, and it goes down with its last gun, never before. Its bar has a piece for each gun. Shots lined
  up with a gun fly over the body to reach it. Each gun lost slows its attacks.
- Enemy and boss health climbs steeply in later regions (`enemyHealth`, `bossToughness`), because upgraded planes
  otherwise kill everything before it can shoot.
- The `bot` test counts hits instead of dying, and shows them as planes lost (hits / health). Maxed planes on
  missions 15 to 24, average of two missions per course, 2026-12-27 (single runs vary a lot):

  | course | Dandelion | Hummingbird | Bathtub | Porcupine | Thunderbox |
  |---|---|---|---|---|---|
  | dogfight | **0.19** | 0.58 | 0.25 | 0.71 | 0.43 |
  | storm | 0.44 | **0.25** | 0.33 | 1.36 | 0.86 |
  | long | 0.50 | 1.33 | **0.29** | 1.07 | 0.57 |
  | swarm | 0.69 | 0.92 | 0.42 | **0.13** | 0.21 |
  | heavy | 1.06 | 1.42 | 0.88 | 1.64 | **0.43** |

  Fly at most ten bots at once; with fifteen some don't start.

## Medals (Gene, 2026-12-27)
- **One medal per mission, 24 in all**, for winning it in the right plane (Gene: "Just one... Otherwise the count is
  going to be ridiculous"). The map shows only a count.
- **A medal is the war face you took off that boss**, mounted in gold (Gene, same day: "like you stole the metal from that
  face... Now it's more symbolic"). `takeFace` in `PlayScene.js` tears it off and mounts it.
- **All 24 are one of a kind** (Gene, same day). `js/faces.js`: the boss's colours, weathered by the region, plus something
  from the mission's name (`LOOKS`). The boss wears that face in the fight and on the card, so it's the one you take.
  A new mission needs its own look. See them all with the medals drawn in one picture before changing any.

## Bosses fall apart (after Metal Slug; ideas only)
- Each gun lost burns a hole, throws bits off and makes the boss lean; its face gets wrecked. At the end it breaks into pieces (`wound`, `breakUp`).
- **Faces (Gene, 2026-12-27): only on bosses, and mean.** Gene called the little yellow smileys cheap and pointless
  ("what plane has a face on it anyway") and wants anything with a face to look like it's trying to kill you. So no faces
  on ordinary planes, no emoji look, never upside down. Bosses wear armoured war faces (`warFace` in `faces.js`,
  after the shark mouths real crews painted), which crack, lose teeth and lose an eye. `bolt()` puts one on the right
  way up; `enemyPic()` does it for cards. Keep guns off the face.
- Not built: pilots with silly names, and an announcer (needs Gene's OK for cerebro, its own switch, and only on
  big moments, because "any sound will get old fast").

## Testing
- `python3 tools/serve.py`: port 8803, never change it.
  `?mission=3` starts on mission 3.
- To work while Gene plays, edit a copy, serve it on another port and set `GAME_PORT` for the test.
- `node --experimental-websocket tools/play-test.mjs <folder> <part>`: parts `screens`, `moves`, `end`, `hangar`, `specials`, `missions`,
  `bosses <1-6>`, `bot <mission> <plane> <levels>`. They're independent, so run them at the same time.
