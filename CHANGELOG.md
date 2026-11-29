# Changelog

Changes in this fork since upstream `6640b81` (Make flyers follow the road and retune difficulty).

## Unreleased (2026-11-28)

### Gameplay

- The page opens on a title screen instead of a battle the AI is already fighting. A short intro raises the battlefield and lights the beacon, then Start and Options appear. Options cover sound, AI assist, difficulty and mode.
- A campaign runs through the five lands with five stages each. Every stage has a fixed battlefield, and losing replays that stage instead of starting over. Clearing the fifth stage moves on to the next unfinished land. A campaign starts in a random unfinished land, and difficulty depends on how many lands are cleared, not on which land it is. Progress and options are saved under `cinderwatch.save.v1`. Clears count with AI assist on. Each stage still has five waves.
- A battle menu (`Esc`, the menu button or gamepad Start) pauses the game and offers Resume, Restart stage and Stages in the campaign, Title and a sound toggle. Opening it does not take the battle from the AI commander.
- Campaign stages earn up to three stars: one for a clear, two with 12 or more lives left, three with no leaks. If the AI commander built, upgraded or cast anything during the stage, the clear earns one star less. Start opens a stage map of unlocked stages with their best stars and a Random pick. Losing a stage you command stops on a panel with Retry (`R`) and the stage map; under the AI commander the stage still retries on its own after 4.4 s.
- Archer towers, bombards and storm spires deal 20% more damage (archer 11/13/17/23, bombard 43/72/118/180, spire 20/30/42/56); guard posts are unchanged. In automated play on normal, the AI lost about 70% fewer lives in endless and 46–61% fewer in the campaign, while the average number of monsters on the field fell by about 17%. Seeds therefore play out differently from earlier builds.
- Campaign stages within a land differ in road length and tower pads: stage 1 has a 66–84 road with 10–11 pads spread evenly, stage 2 a 60–76 road with 9–10 pads bunched toward the cave, stage 3 a fork, a 68–82 long branch and a 46–56 short branch that leave the cave together and rejoin before the gate, with 9–10 pads including some between the branches and at the junction, stage 4 a 52–68 road with 8–9 front-heavy pads, and stage 5 a 60–76 road with 8–9 front-heavy pads and six waves, the boss on the sixth. Endless battlefields are generated as before.
- On the third campaign stage, groups of monsters alternate between the long and the short branch. The title card traces both branches with running lights, the wave plate names the branch the next group takes, and the AI commander favors pads that cover the weaker branch. In automated play on normal the AI still clears every fork stage without a retry; early in the campaign it loses 23 lives over the five fork stages where it lost 7 on the old single road, late in the campaign the same 24.
- Waves carry 10% fewer monsters and every monster moves 10% slower. In automated play the AI lost about half as many lives again, but because monsters stay on the road longer, the average number on the field stayed about the same (endless 16.8 to 18.5, campaign 15.2–17.7).
- The campaign adds ten monsters, two per land, each with a model of its own (a segmented sand wurm, a jackal-headed priest, a four-winged marsh fly and so on), with six new abilities: a regenerating shield that one damage type breaks faster, a hex that slows nearby towers, burrowing that only bombard shells reach, ground hazards left behind, rising once after death, and periodic charges into the footmen. They appear only in their own land's campaign stages; endless waves are unchanged.
- Every campaign stage carries a rule for its land, mild on the first stage and full from the second: blizzards with fire-tower warmth and icy footing in Frostfall, wet air, mud and a periodic high tide in Mirefen, erupting lava vents beside chosen pads in Emberscar, sandstorms that shorten range except near the oasis in Duskmesa, and crypt rifts in Ashen Pass. The wave plate shows the rule's timer, a warning with a sound plays three seconds before a timed rule starts, affected towers show a badge, and the stage title card explains the rule. In automated play the rules raise the lives lost across the campaign by about 80% while the AI still clears every stage without a retry.
- Bosses on the fifth campaign stage are stronger, per land: the Bone Giant and the Ogre enrage below half health and the Giant sweeps nearby footmen back every 9 s, the Frost Jotun's stomp starts or extends a short blizzard, the Brood Queen leaves a venom pool each time she hatches, the Magma Colossus leaves burning footprints, and the Buried King carries a bolt-weak shield that recharges faster in a sandstorm. Bosses elsewhere and in endless are unchanged.
- The two spells are drawn as small playing cards at the bottom of the screen, with the cost, a cooldown shade with the seconds left, and the key on desktop.
- Endless mode keeps the original run. Difficulty sets the range dynamic difficulty may move in: easy, normal and hard are 0.7–1.0, 0.9–1.3 and 1.2–1.8 in the campaign and 0.6–2, 0.6–3 and 1–3 in endless. Endless on normal plays exactly as before.
- In the campaign, a boss wave whose last monster leaks with the final life now counts as a defeat. Before, the board was counted as cleared because no monsters were left. Endless keeps the old behaviour so its seeds replay unchanged.
- Cosmetic effects now draw from their own random stream (`vrnd`), so adding or tuning a visual effect no longer shifts gameplay. A given seed therefore plays out differently than it did upstream.
- Monsters no longer deal extra damage to footmen. Upstream multiplied it by 1.55 on the first board and by 0.2 more on each later board, while footman health stayed the same, so footmen died before they could hold the road. In automated play the AI's average lives lost per board fell from 6.7–8.3 to 2.0–4.5.
- Dynamic difficulty can now rise to 3 instead of 2.2. The AI used to hit the old cap by the third wave of every board. In automated play the share of waves at the cap fell from 23% to 13%.
- Two spells spend spare gold: a fire volley (`Q`) that burns every monster in sight and a frost ward (`E`) that slows them all for six seconds. Each has a cooldown and costs more on later boards. The AI casts them when monsters near the gate or a boss gets halfway.
- Each tower kind has a fourth level, a costly masterwork marked by a gold plinth and banner. With the spells, the gold the AI has left at the end of the fourth board fell from about 2200 to about 150.
- Gargoyles have 75 health instead of 90. They were the monster that cost the most lives, mostly by slipping through before any tower reached its top level.
- Bosses are closer in difficulty across lands. The Buried King is weaker and summons mummies less often, and they are frailer, since his summons and the scarabs they burst into caused most of his losses. The Magma Colossus turns more arrows and speeds up more when nearly dead. The Bone Giant and the Ogre have about 8% more health. In automated play, lives lost on boss waves now range from 30 to 60 per land, where they used to range from 19 to 162.
- Board transitions (crumble and rise) still last as long as their piece animation, about 4.5 to 4.9 s per board. The piece timing now comes from a per-board random stream, so a seed reaches its next board at the same moment in every build.
- The next battlefield is generated between the crumble and the rise, a slice per frame, behind a blurred screen with a `Generating terrain` progress bar, so neither animation stalls. Game time stands still while it builds, so seeds play out as before.
- Rendering quality stays fixed instead of dropping resolution and effects when the frame rate falls. Character parts outside the camera and shadow views are no longer drawn, and only visible weather particles are updated.

### Controls

- With a gamepad, up and down move between rows when the build menu wraps onto several rows. Left and right still step through the buttons one at a time.
- Number hints on build buttons stop at 9 once the menu holds more than nine tower kinds.

### Architecture

- Each tower kind is a self-contained module (`src/63`–`66-tower-*.js`), registered with `defTower`. Its stats, model, behaviour, AI weights and menu text live in one file. The build menu and the AI read the list of kinds from `TOWER_KINDS`.
- Monster abilities are `TRAITS` entries with lifecycle hooks, and death styles are `DEATHS` entries. `updateUnits` no longer refers to any ability by name.
- Board mirroring goes through one registry (`B.mreg`). Unregistered board data with x/z coordinates throws on load.
- The battle is split into a simulation (`src/60`–`66`) and a presentation (`src/85-present.js`), joined by a per-step event queue (`EV`, `emit`). The simulation files contain no rendering, audio, HUD or cosmetic-random calls. Presentation draws once per frame after all speed sub-steps.

### Tooling

- `tools/sim.mjs` runs the battle simulation in Node without a browser or WebGL. Its fingerprints match the browser's exactly, and `createSim()` lets scripts build towers, spawn monsters and step the simulation.
- `.gitignore` covers local agent notes and `tools/__pycache__/`.
