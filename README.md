# Cinderwatch

[![CI](https://github.com/latteine1217/cinderwatch/actions/workflows/ci.yml/badge.svg)](https://github.com/latteine1217/cinderwatch/actions/workflows/ci.yml)

A self-playing 3D isometric tower defense in a single HTML file.

A handful of firelit towers hold the great beacon of a ruined keep against endless columns of monsters, across five lands from a dark mountain pass to a snowfield, a bog, a lava scar and a desert at dusk. A short intro raises the first battlefield out of the dark and lights the beacon; from the title you start a campaign through the five lands or an endless run. An AI commander can fight for you, and you can take over at any time.

This is a fork of [kevintngo/cinderwatch](https://github.com/kevintngo/cinderwatch). It restructures the code so that towers, monster abilities and the battle simulation are easier to extend, and adds a Node harness that runs the battle without a browser. [CHANGELOG.md](CHANGELOG.md) lists what changed. To play offline, open `index.html` from a clone.

**[Play this version in your browser](https://latteine1217.github.io/cinderwatch/)** · [Play the upstream version](https://kevintngo.github.io/cinderwatch/) · [Watch 20 seconds of upstream gameplay](https://kevintngo.github.io/cinderwatch/media/gameplay-20s.mp4)

![A bone giant swings its sword between the towers in the fifth wave](media/screenshot.jpg)

## What this fork changes

Upstream is an endless run on a 36×36 battlefield that the AI fights on its own. This fork adds:

- **A title screen and a campaign.** An intro raises the battlefield and lights the beacon, then Start opens a stage map of 25 fixed stages across the five lands, with stars, saved progress, a battle menu and options for AI assist, difficulty and mode. Endless mode remains.
- **Stages that differ.** Roads and tower pads change from stage to stage within a land, the third stage of every land forks into a long and a short branch that monster groups take in turn, and the fourth and fifth stages add a side cave whose road joins the main one before the gate.
- **Land rules you can see.** Each land's campaign stages carry a rule (blizzards, high tides, erupting vents, sandstorms, crypt rifts) that changes how towers and monsters behave, with its own effects on the battlefield as it starts, lasts and fades.
- **Ten more monsters and stronger bosses** in the campaign, two monsters per land with abilities of their own, and a stronger boss on each land's last stage.
- **A larger battlefield**, 42×42 instead of 36×36, with longer roads and proportionally more tower pads (up to 13).
- **More tools for the player:** a fourth tower level and two spells drawn as cards.
- **Steadier rendering.** Fixed quality instead of dropping resolution, fewer draw calls, and the next battlefield built a slice per frame behind a loading screen.
- **A codebase built for extension.** Each tower kind and each monster ability is its own module, the battle simulation is separate from its presentation, and visual effects draw from their own random stream. A Node harness (`tools/sim.mjs`) runs battles without a browser, and replays are identical in Node and in the browser.

[CHANGELOG.md](CHANGELOG.md) lists each change with its measured effect on play.

![The title screen](media/title.jpg)

![A fork stage: the road splits into a long and a short branch](media/fork.jpg)

![Land rules: blizzard, erupting vents, sandstorm and a crypt rift](media/land-rules.jpg)

## What is in it

- **A campaign of five lands with five stages each.** Each stage has a fixed battlefield, so losing replays the same ground. Pressing Start opens a stage map of every unlocked stage, with a Random pick. Within a land the stages tighten: the first has the longest road and the most tower pads spread evenly, later ones have shorter roads and fewer pads bunched toward the cave, the third splits its road into a long and a short branch that meet again before the gate, with monster groups taking them in turn, the fourth and fifth open a second cave in the cliff beside the keep, with every third group coming from it and the cave mouth glowing just before, and the fifth stage has a sixth wave with the boss at the end. Clearing a stage unlocks the next, clearing the fifth moves on to the next unfinished land, and your progress is saved in the browser. Later lands grow harder with the number already cleared: monsters gain health faster and gold comes in more slowly, so once two or more lands are done a stage may take a retry even under the AI commander. Endless keeps its original curve. Each clear earns up to three stars: one for holding, two with 12 or more lives left, three with no leaks. A stage where the AI commander built, upgraded or cast anything earns one star less. Losing a stage you command offers Retry or the stage map; under the AI commander it retries on its own.
- **Endless mode**, the original run: battlefield after battlefield until the beacon goes out.
- **A title screen** with an intro, and options for sound, AI assist, difficulty (easy, normal or hard) and mode. With AI assist on, the commander plays each battle until you take over.
- **Four towers, four levels each**, raised piece by piece inside scaffolding: archer tower, bombard, storm spire and guard post. The fourth level is a costly masterwork, marked by a gold plinth and banner, that soaks up late-board gold. The campaign unlocks two more as you clear stages, counted across all lands: after 7 clears the beacon brazier, a fire altar that speeds up nearby towers (14–34%, the strongest brazier counts, they do not add up), keeps them warm in a blizzard and stops ghosts and burrowers from vanishing inside its reach; after 13 clears the siege ballista, a long-range crossbow (range 9.2–11.4, hits flyers) whose slow bolts ignore armor and deal 1.4 times damage to bosses and shielded monsters. Endless keeps the original four.
- **Twenty kinds of monster in endless, thirty in the campaign**, each with its own model and trick. Skeletons, giant rats, slimes that split, shield-bearing knights and bats are joined by:
  - ghouls that run faster as they are hurt, dire wolves, and cave spiders and scarabs that slip past the guards
  - sappers whose powder keg blows up friend and foe, and wraiths that arrows and swords pass through while they fade
  - war drummers that speed up everything near them, and necromancers that raise more skeletons
  - bog toads, mummies that burst into scarabs, and brood mothers that burst into spiders
  - trolls that heal, stone golems that shrug off arrows, and gargoyles and glowing wisps in the air
  - in the campaign, two more per land: revenants that rise once more and banshees that slow nearby towers (Ashen Pass), charging frost hounds and ice-shielded rimeguards (Frostfall), plaguebearers that leave poison pools and marsh flies that burst into wisps (Mirefen), cinder knights that blow up among the footmen and armored ash drakes (Emberscar), sand wurms that burrow out of reach of everything but bombard shells and shielded anubis priests that call scarabs (Duskmesa)
- **Two battle spells**, drawn as cards at the bottom of the screen, for spare gold and each on a cooldown: a fire volley that burns every monster in sight, and a frost ward that slows them all for six seconds. They cost more on later battlefields. The AI commander casts them when monsters near the gate or a boss gets halfway; on fork and two-cave stages, once every tower is at full level, it casts them as soon as the boss appears.
- **A boss on every fifth wave, one per land**: the Bone Giant, the Frost Jotun that freezes towers, the Brood Queen, the Magma Colossus and the Buried King, with the Ogre waiting on a second visit to Ashen Pass. On the fifth campaign stage each boss is stronger: the Bone Giant and the Ogre enrage at half health and the Giant sweeps footmen aside, the Frost Jotun's stomp calls a blizzard, the Brood Queen leaves venom pools as she hatches, the Magma Colossus leaves a lava trail, and the Buried King carries a shield that a sandstorm recharges. Each land also favors its own monsters, and tints some of them to match.
- **Battlefields that rebuild themselves.** After each boss the slab crumbles away and a new one, with a different road, assembles out of the dark.
- **Five lands.** Ashen Pass, Frostfall (snow, a frozen stream and falling snow), Mirefen (bog pools, willows, glowing mushrooms and fireflies), Emberscar (a lava river, charred trees and ash) and Duskmesa (dunes, palms and an oasis). In endless mode each new battlefield is in the next land. Every campaign stage carries its land's weather or ground, mild on the first stage and full from the second: a blizzard every 24 s that halves the pace of towers without fire unless a fire tower stands within reach, with quicker footing on ice and frost (Frostfall); wet air that dampens arrows, mud that slows monsters and hurts footmen, and a high tide every 28 s that spreads the mud (Mirefen); lava vents that speed up the towers on two or three pads while they erupt and burn footmen standing there (Emberscar); a sandstorm every 24 s that shortens tower range except near the oasis, which every stage places beside at least one pad (Duskmesa); and crypt rifts that raise skeletons in the middle of the road (Ashen Pass). Each rule plays out on the battlefield: snow walls and frosted roads, spreading floods, fire columns over the vents, a veil of sand, and rifts that open with a pillar of purple light, with an arrow at the screen edge when one opens out of view. The wave plate counts down to the next one, a warning flashes three seconds before it starts, and affected towers wear a small badge while it lasts.
- **Light as the main character.** A flickering beacon, a brazier on every tower, flaming arrows, cannon flashes and chain lightning, with moving shadows.
- **A miniature look.** The scene is drawn at about half resolution, then given an ordered dither, a depth-aware tilt-shift blur, a vignette and film grain. Internal resolution follows the viewport and stays fixed as frame rate changes.
- **No asset files.** Every model, texture and sound is generated in code.
- **Small comforts.** The first time each monster appears, a line says what it does. Tower menus show what the next level brings. The wave plate shows the gold for calling a wave early. Campaign progress, options, your best endless wave and your mute setting are remembered.

![Frostfall, Mirefen, Emberscar and Duskmesa](media/biomes.jpg)

![The battlefield breaking apart](media/crumble.jpg)

## Controls

On the title screen, click or tap Start or Options (in campaign mode Start opens the stage map), or use the arrow keys and `Enter` (`Esc` goes back); a gamepad uses the D-pad, A and B. Any input skips the intro. In battle with AI assist on, your first command puts you in charge, and the AI commander stays out until you hand the battle back.

| Input | Action |
| --- | --- |
| Hover a pad or tower | Highlight it and show its range |
| Click or tap an empty pad | Open the build menu |
| Click or tap a tower | Upgrade or sell |
| `1` to `6` | Pick a tower kind (`5` and `6` once the campaign unlocks them) |
| `U` | Upgrade the hovered or selected tower |
| `X` | Sell the selected tower (press twice, or click Sell twice, to confirm) |
| `Space` | Call the next wave early |
| `Q`, `E`, or the spell cards at the bottom | Cast the fire volley or the frost ward |
| `C`, or click the commander plate | Hand command back to the AI, or take it |
| `M` | Mute (remembered for next time) |
| `P` | Pause; you can still look around and build |
| `Tab` | Game speed: 1x, 2x, 3x |
| Mouse wheel or trackpad pinch | Zoom toward the pointer |
| `+` and `-`, or the buttons in the corner | Zoom in and out |
| Drag the ground, arrow keys or `W` `A` `S` `D` | Move the view |
| Double-click the ground | Zoom in there; again to zoom back out |
| `F`, `0`, or the Follow the fight button | Hand the view back to the camera |
| `Esc` | Close the build menu; otherwise open the battle menu (Resume, Restart stage, Stages, Title, Sound), which pauses the game and leaves the AI commander in charge |
| Gamepad | Stick or D-pad selects a pad and moves through the menu (up and down change rows when it wraps), A opens and confirms, B closes, X upgrades, Y calls the next wave, Start opens the battle menu |

Browsers keep audio off until a gesture, so the first click, tap or key press turns the sound on.

### On a phone or tablet

The game plays in portrait and in landscape, and follows the screen when it turns.

| Touch | Action |
| --- | --- |
| Tap an empty pad | Open the build menu |
| Tap a tower in the menu | Show what it does and its range; tap it again to build |
| Tap a built tower | Upgrade, or sell (sell asks for a second tap) |
| Tap the wave plate | Call the next wave early |
| Tap a spell card at the bottom | Cast it; the card shows its cost, and a shade lifts off it while it recharges |
| Tap the commander plate | Hand command back to the AI, or take it |
| Drag | Move the view |
| Pinch, or the + and - buttons | Zoom, out to the whole battlefield |
| Double-tap the ground | Zoom in there; again to zoom back out |
| Follow the fight | Hand the view back to the camera |
| The buttons along the bottom | Pause, game speed, the battle menu, sound, zoom and, where the browser allows it, full screen |

The layout keeps clear of notches and home indicators, buttons are sized for fingers, the screen is asked to stay awake while the game is open, and sound stops when the page is in the background. Added to the home screen, it opens full screen.

The browser's own double-tap and pinch zoom are turned off on the page, so the view can never get stuck zoomed in; zooming is done by the game, and every way in has a way back out.

Touch was tested with Chrome's phone emulation, not on real phones. Gamepad input has not been tested on real hardware.

## Run it

Open `index.html`. It works from `file://` with no server, no build step and no network.

## Build it

```bash
python3 tools/build.py
```

This joins `src/*.js` into `index.html` and inlines three.js from `vendor/`.

## Layout

| Path | Contents |
| --- | --- |
| `index.html` | The built game |
| `src/00-util.js` | Math, random numbers, noise |
| `src/10-gfx.js` | Procedural textures, the lit material, the geometry builder |
| `src/20-post.js` | Renderer and post-processing |
| `src/29-biome.js` | The five lands: palettes, light, weather and water settings |
| `src/30-layout.js`, `31-terrain.js`, `32-props.js`, `33-flora.js` | Road, stream and pad layout, terrain, scenery, plants and props of each land |
| `src/40-fx.js`, `41-weather.js` | Lights, particles, lightning, decals, snow, ash, dust and fireflies |
| `src/50-rig.js`, `51-bestiary.js` | Characters built from instanced parts, debris, the models of the later monsters |
| `src/60-towers.js`, `61-monsters.js`, `62-game.js` | Battle simulation: game state, the event queue, the tower framework and projectiles, monsters and their abilities, waves, the AI commander and board transitions |
| `src/63-tower-archer.js` … `68-tower-ballista.js` | One file per tower kind: stats, model, behaviour, AI weights and menu text |
| `src/70-pixelfont.js`, `72-ui.js` | Pixel font, HUD, menus, input |
| `src/80-audio.js` | Synthesized sound |
| `src/85-present.js` | Battle presentation: turns simulation events into models, effects, lights, sound and HUD messages, and draws characters once per frame |
| `src/90-main.js` | Camera and main loop |
| `tools/` | Build script, browser test tools and the Node battle simulation |
| `tests/` | Build consistency, fingerprint, rule, campaign digest and headless Chrome tests |
| `docs/DESIGN-WORLD.md` | Design plan (in Chinese) for growing the game into five worlds of five stages, with the decisions taken so far |

## Development tools

`cdp.js` and `record.js` drive headless Chrome and need Node 22 or newer. Set `CHROME` if Chrome is not in the default macOS location, and `FFMPEG` if `ffmpeg` is not on your path.

```bash
node tools/cdp.js "seed=4&ff=30" wait:2000 shot:battle eval:"__cw.G.lives"
```

`cdp.js` runs the game in real time and accepts `wait`, `shot`, `eval`, `click`, `move` and `key` steps. Screenshots go to `tools/shots/`. With `MOBILE=1` (and `DPR=3` for a phone's pixel density) it emulates a touch screen of the given size and also accepts `tap`, `drag`, `pinch`, `rotate` and `safe` steps:

```bash
MOBILE=1 DPR=3 node tools/cdp.js "seed=4" 390,844 wait:2000 tap:195,500 shot:phone rotate:844,390 shot:phone-wide
```

```bash
node tools/record.js scan 4 200
node tools/record.js capture 4 5130-5490,9870-10230 out.mp4
```

`record.js` steps the game at a fixed 1/60 s, so a seed always replays the same way. `scan` logs what happens when, `stills` saves frames, and `capture` writes a video of the given frame ranges with the game's own audio.

URL flags, for example `index.html#seed=4&fps=1`:

| Flag | Effect |
| --- | --- |
| `seed=N` | Fix the battlefield and the run (starts in Ashen Pass) |
| `mode=campaign`, `world=N`, `stage=N` | Start a campaign stage directly (`world` 0–4 in land order, `stage` 0–4) |
| `mode=endless` | Start an endless run directly |
| `diff=easy\|normal\|hard`, `ai=0`, `cleared=01001` | Difficulty, start without AI assist, lands already cleared |
| `title=1`, `title=0` | Force the title screen (with `seed`/`biome`) or skip it |
| `biome=NAME` | Start in `ashen`, `frost`, `fen`, `ember` or `dunes` |
| `level=N`, `k=N` | Start at a later battlefield or wave |
| `ff=S` | Fast-forward S seconds before the first frame |
| `fps=1` | Show frame rate and draw calls |
| `nodof=1` | Turn off the tilt-shift blur |
| `noscale=1` | Legacy flag. Fixed rendering quality is now the default. |
| `noopt=1` | Refresh every shadow map every frame and blur every pixel, for comparing speed |
| `manual=1` | Do not start the loop (used by `record.js`) |

Any battle flag above (`seed`, `ff`, `mode`, `biome`, …) skips the title screen and starts an endless run unless `mode` says otherwise.

`sim.mjs` runs the battle simulation in Node, with no browser or WebGL, and prints the same fingerprint as the browser for the same seed:

```bash
node tools/sim.mjs 4 60                              # seed 4, 60 seconds
node tools/sim.mjs 7 120 --biome=frost               # start in Frostfall
node tools/sim.mjs 4 85 --biome=ember --k=4 --boss   # through a boss wave
node tools/sim.mjs 0 900 --mode=campaign --world=2 --stage=3 --trace   # campaign, logging stage changes
```

Scripts can `import { createSim } from './tools/sim.mjs'` and use `step`, `run`, `build`, `spawnMonster` and the returned game state to test rules and balance.

### Running tests

Run the full Node test suite (build consistency, 9 behavior fingerprints, rule assertions and 25-stage campaign digests) from the repository root:

```bash
node tests/run.mjs             # full Node suite
node tests/run.mjs --quick     # skip slow checks (s4-env, s5b-layout, digest)
node tests/browser.mjs         # headless Chrome smoke tests and browser/Node fingerprint parity
```

Pure refactors must keep all baselines unchanged. When a change intentionally alters gameplay or balance, rebuild `index.html` first and then rewrite `tests/baselines/` with `--update`, reviewing the printed diff before committing:

```bash
python3 tools/build.py
node tests/run.mjs --update
```

## License

[MIT](LICENSE). The build includes [three.js](https://threejs.org) r170, also MIT ([notice](vendor/LICENSE-three.txt)).
