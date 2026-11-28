# TASK-A 驗收報告

## 變更與接續介面

- `src/31-terrain.js` 的 `buildBoard(seed, index, bio?)` 接受 biome 資料物件。戰役直接指定 `BIOMES[world]`，使用 `101 + 37 * (world * 5 + stage)` 當 seed，以 `stage` 當戰場 index，故奇數關卡鏡像。
- `src/62-game.js` 的 `simInit(opts)` 支援 `endless`、`campaign` 與 `title` 入口。`G.mode` 只有 `endless` 或 `campaign`，待機由 `G.phase === 'title'` 表示。戰役進度為 `G.world`、`G.stage`、`G.cleared`、`G.worldsDone`，等級為 `5 * G.worldsDone + G.stage`。`G.diff` 決定 press 區間。`ai: false` 等同開局呼叫 `setManual(true)`。
- `startGame({ mode, world, stage, diff, ai, cleared })` 在已初始化的戰場上啟動 `crumble → rise → ignite → battleStart`。`cleared` 接受五個布林值或五位 0/1 字串。瀏覽器以 `window.__cw.startGame` 呼叫，Node 以 `createSim(opts).startGame` 呼叫。
- 戰役 `stageClear` 在 crumble 結束時緊接著 `phase: rise` 發出，事件包含通關的 `world`、`stage`、`cleared` 的副本、`worldsDone` 和 `next: { world, stage }`。同一步結束時 `G` 已指向下一關。`stageRetry` 在 defeat 等待後、crumble 開始前發出，帶有重打的 `world`、`stage`。`drainEvents` 先查表，有 handler 才執行，因此表現層可以直接略過這兩個事件。
- 瀏覽器支援 `mode`、`world`、`stage`、`diff`、`ai=0`、`cleared=01001`。Node CLI 提供同名 `--` 選項與 `--trace`。

## 1. 建置

```text
$ python3 tools/build.py
built 1130040 bytes -> /Users/latteine/Documents/coding/cinderwatch-wt-a/index.html
$ git diff --check
```

兩個指令皆以 0 結束。專案使用上述建置與指紋驗證，沒有 lint 或 typecheck 命令。

## 2. Endless 指紋

先用 `mkdir -p .task-a-verification` 建立暫存目錄，再用 `git show 129daab:index.html > .task-a-verification/base.html` 取得基準 HTML。瀏覽器使用 `issues/README.md` 的 `FP`、`EXT`、`BOSS` 表達式。

```bash
eval "$(rg '^(FP|EXT|BOSS)=' issues/README.md)"
for h in 'seed=4&ff=60&manual=1' 'seed=4&board=1&ff=60&manual=1' 'seed=7&biome=frost&ff=120&manual=1'; do
  PAGE="file://$PWD/.task-a-verification/base.html#$h" node tools/cdp.js "$h" wait:300 "eval:$FP"
  node tools/cdp.js "$h" wait:300 "eval:$FP"
done
for h in 'seed=4&ff=3&manual=1' 'seed=7&biome=frost&ff=3&manual=1'; do
  PAGE="file://$PWD/.task-a-verification/base.html#$h" node tools/cdp.js "$h" wait:300 "eval:$EXT"
  node tools/cdp.js "$h" wait:300 "eval:$EXT"
done
for b in frost fen dunes ember; do
  h="seed=4&biome=$b&k=4&ff=85&manual=1"
  PAGE="file://$PWD/.task-a-verification/base.html#$h" node tools/cdp.js "$h" wait:300 "eval:$BOSS"
  node tools/cdp.js "$h" wait:300 "eval:$BOSS"
done
```

九組的 `eval>` 輸出與 `129daab` 逐字相同。下表列出每組兩次實測讀回的共同 JSON 值。所有瀏覽器驗收輸出搜尋 `[EXCEPTION]` 結果為零筆。

| 情境 | `129daab` 與本次的實測輸出 |
| --- | --- |
| Core `seed=4&ff=60&manual=1` | `["play",20,29,55,"archer1,guard1,bombard0,archer0,spire0",21,false]` |
| Core `seed=4&board=1&ff=60&manual=1` | `["play",20,17,44,"archer1,guard1,bombard0,archer0,spire0",23,true]` |
| Core `seed=7&biome=frost&ff=120&manual=1` | `["play",20,70,115,"archer1,guard1,bombard1,archer1,spire0,archer0,guard0",8,false]` |
| Ext `seed=4&ff=3&manual=1` | `["play",20,193,101,12,"10001001000",4049954187]` |
| Ext `seed=7&biome=frost&ff=3&manual=1` | `["play",20,1237,110,1,"00000000000",1281538360]` |
| Boss `seed=4&biome=frost&k=4&ff=85&manual=1` | `["clear",12,39,26,"",[]]` |
| Boss `seed=4&biome=fen&k=4&ff=85&manual=1` | `["rise",11,33,65,"",[]]` |
| Boss `seed=4&biome=dunes&k=4&ff=85&manual=1` | `["play",5,27,46,"knight",[]]` |
| Boss `seed=4&biome=ember&k=4&ff=85&manual=1` | `["play",20,53,32,"knight,knight,knight,slime,colossus,wraith,slimelet",[["colossus",59.077,467.53,0]]]` |

```text
$ node tools/sim.mjs 4 60
["play",20,29,55,"archer1,guard1,bombard0,archer0,spire0",21,false]
$ node tools/sim.mjs 4 60 --board=1
["play",20,17,44,"archer1,guard1,bombard0,archer0,spire0",23,true]
$ node tools/sim.mjs 7 120 --biome=frost
["play",20,70,115,"archer1,guard1,bombard1,archer1,spire0,archer0,guard0",8,false]
```

Node 的三組輸出與 Chrome 逐字相同。Endless normal 從 press 1 開始，波尾夾在 `[.6, 3]`，新場的線性內插取既有值和 1 的中點，失敗公式也仍落在區間內，兩處加上的 clamp 都會原樣回傳。

另用 `git archive 129daab src tools/sim.mjs vendor/three.module.min.js` 解出基準 harness 至 `.task-a-verification/baseline`，兩版各跑 900 秒。輸出 `diff` 為空，結束碼為 0。

```text
$ node .task-a-verification/baseline/tools/sim.mjs 4 900
["play",20,67,868,"archer1,guard1,bombard0,spire0,archer1,guard0,archer0",21,true]
$ node tools/sim.mjs 4 900
["play",20,67,868,"archer1,guard1,bombard0,spire0,archer1,guard0,archer0",21,true]
```

## 3. 戰役推進、決定性與重打

```bash
node tools/sim.mjs 0 900 --mode=campaign --world=2 --stage=3 --trace > .task-a-verification/campaign-1.log
node tools/sim.mjs 0 900 --mode=campaign --world=2 --stage=3 --trace > .task-a-verification/campaign-2.log
diff -u .task-a-verification/campaign-{1,2}.log
```

`diff` 沒有輸出，結束碼為 0。每個事件配有 `[world, stage, level, B.seed, B.mirrored, bio.key, press]`，`stageClear` 使用剛結束的戰場，隨後的 `rise` 使用新戰場。長局的實測輸出如下。

```jsonl
[{"type":"phase","phase":"battleStart"},[2,3,3,582,true,"fen",1]]
[{"type":"phase","phase":"clear"},[2,3,3,582,true,"fen",1.3]]
[{"type":"phase","phase":"crumble"},[2,3,3,582,true,"fen",1.3]]
[{"world":2,"stage":3,"cleared":[false,false,false,false,false],"worldsDone":0,"next":{"world":2,"stage":4},"type":"stageClear"},[2,3,3,582,true,"fen",1.3]]
[{"type":"phase","phase":"rise"},[2,4,4,619,false,"fen",1.3]]
[{"type":"phase","phase":"ignite"},[2,4,4,619,false,"fen",1.3]]
[{"type":"phase","phase":"battleStart"},[2,4,4,619,false,"fen",1.15]]
[{"type":"phase","phase":"clear"},[2,4,4,619,false,"fen",1.3]]
[{"type":"phase","phase":"crumble"},[2,4,4,619,false,"fen",1.3]]
[{"world":2,"stage":4,"cleared":[false,false,true,false,false],"worldsDone":1,"next":{"world":3,"stage":0},"type":"stageClear"},[2,4,4,619,false,"fen",1.3]]
[{"type":"phase","phase":"rise"},[3,0,5,656,false,"ember",1.3]]
[{"type":"phase","phase":"ignite"},[3,0,5,656,false,"ember",1.3]]
[{"type":"phase","phase":"battleStart"},[3,0,5,656,false,"ember",1.15]]
[{"type":"phase","phase":"clear"},[3,0,5,656,false,"ember",1.3]]
[{"type":"phase","phase":"crumble"},[3,0,5,656,false,"ember",1.3]]
[{"world":3,"stage":0,"cleared":[false,false,true,false,false],"worldsDone":1,"next":{"world":3,"stage":1},"type":"stageClear"},[3,0,5,656,false,"ember",1.3]]
[{"type":"phase","phase":"rise"},[3,1,6,693,true,"ember",1.3]]
[{"type":"phase","phase":"ignite"},[3,1,6,693,true,"ember",1.3]]
[{"type":"phase","phase":"battleStart"},[3,1,6,693,true,"ember",1.15]]
["play",20,37,815,"archer2,guard2,bombard1,spire1,archer2,bombard1,guard1,archer2,archer1,spire0,guard1",24,true]
```

長局沒有敗場，另外用 hard 加 `--ai=0` 自然觸發重打。敗場與重開都是 `(2,3)`、level `3`、seed `582`、鏡像 `true`、biome `fen`。敗場 press 乘 .85 後為 `1.3962779999999997`，開戰內插後夾回 hard 下限 `1.2`。

```text
$ node tools/sim.mjs 0 130 --mode=campaign --world=2 --stage=3 --diff=hard --ai=0 --trace
[{"type":"phase","phase":"battleStart"},[2,3,3,582,true,"fen",1.2]]
[{"type":"phase","phase":"defeat"},[2,3,3,582,true,"fen",1.6426799999999997]]
[{"world":2,"stage":3,"type":"stageRetry"},[2,3,3,582,true,"fen",1.3962779999999997]]
[{"type":"phase","phase":"crumble"},[2,3,3,582,true,"fen",1.3962779999999997]]
[{"type":"phase","phase":"rise"},[2,3,3,582,true,"fen",1.3962779999999997]]
[{"type":"phase","phase":"ignite"},[2,3,3,582,true,"fen",1.3962779999999997]]
[{"type":"phase","phase":"battleStart"},[2,3,3,582,true,"fen",1.2]]
["play",12,675,0,"",55,true]
```

## 4. Title 與瀏覽器

```text
$ node tools/sim.mjs 0 60 --mode=title
["title",20,0,0,"",0,false]
```

```bash
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import { createSim } from './tools/sim.mjs';
const sim = createSim({mode:'title', seed:0, biome:'ashen'});
const {G, AI} = sim;
sim.run(60);
assert.deepEqual([G.phase,G.mons.length,G.k,G.queue.length,G.spawning,AI.think], ['title',0,0,0,false,.15]);
console.log('title 60s', JSON.stringify([G.phase,G.mons.length,G.k,G.queue.length,G.spawning,AI.think]));
sim.startGame({mode:'campaign',world:1,stage:0});
sim.run(20);
const board = [G.world,G.stage,G.level,G.B.seed,G.B.mirrored,G.B.bio.key];
assert.deepEqual([G.phase,board], ['play',[1,0,0,286,false,'frost']]);
console.log('startGame 20s', JSON.stringify([G.phase,board]));
NODE
```

```text
title 60s ["title",0,0,0,false,0.15]
startGame 20s ["play",[1,0,0,286,false,"frost"]]
```

```text
$ node tools/cdp.js 'mode=title' wait:300 'eval:JSON.stringify([__cw.G.mode,__cw.G.phase,__cw.G.mons.length,__cw.G.k,__cw.G.spawning,__cw.G.queue.length,typeof __cw.startGame])'
eval> "[\"endless\",\"title\",0,0,false,0,\"function\"]"
$ node tools/cdp.js 'mode=campaign&world=3&stage=1&ff=60' wait:300 'eval:JSON.stringify([__cw.G.mode,__cw.G.phase,__cw.G.world,__cw.G.stage,__cw.G.level,__cw.G.B.seed,__cw.G.B.mirrored,__cw.G.B.bio.key])'
eval> "[\"campaign\",\"play\",3,1,1,693,true,\"ember\"]"
$ node tools/cdp.js 'mode=title&seed=12&biome=ashen&manual=1' wait:300 'eval:(()=>{const W=__cw;W.startGame({mode:"campaign",world:1,stage:0});for(let i=0;i<600;i++)W.tick(1/30,false);return JSON.stringify([W.G.phase,W.G.B.bio.key,W.G.B.seed])})()'
eval> "[\"play\",\"frost\",286]"
$ node tools/cdp.js 'mode=campaign&world=3&stage=1&diff=hard&ai=0&cleared=01001&manual=1' wait:300 'eval:JSON.stringify([__cw.G.level,__cw.G.worldsDone,__cw.G.cleared,__cw.G.manual,__cw.G.press])'
eval> "[11,2,[false,true,false,false,true],true,1.2]"
```

四組皆正常結束，沒有 `[EXCEPTION]`。Chrome 的本機 CDP 連線需要放行 `127.0.0.1`，瀏覽器 profile 放在此 worktree 的驗證目錄。

## 5. 符號與補充檢查

```text
$ git grep -nE '\b(startGame|PRESS_BOUNDS|clampPress|configureMode|advanceCampaign|buildNextBoard|traceBoard|traceEvents|stageClear|stageRetry)\b' 129daab -- src tools
```

基準搜尋沒有命中，結束碼為 1。

```text
$ rg -n '^function (startGame|clampPress|configureMode|advanceCampaign|buildNextBoard|traceBoard|traceEvents)\(|^const PRESS_BOUNDS\b' src tools
tools/sim.mjs:32:function traceBoard() {
tools/sim.mjs:35:function traceEvents(events, prev) {
src/62-game.js:9:const PRESS_BOUNDS = {
src/62-game.js:13:function clampPress(press) { return clamp(press, ...PRESS_BOUNDS[G.mode][G.diff]); }
src/62-game.js:244:function advanceCampaign() {
src/62-game.js:255:function configureMode(o) {
src/62-game.js:269:function buildNextBoard() {
src/62-game.js:273:function startGame(o = {}) {
$ node --check tools/sim.mjs
```

每個新符號各一個定義，Node 語法檢查結束碼為 0。額外用 harness 斷言已完成世界跳過、五個世界全滿後循環、暫停中的 clear 可呼叫 `startGame`、六組難度的上下限，以及 boss 波最後一隻漏怪耗盡生命時進入 defeat。難度輸出欄位依序為 `[min, max, defeat 後 press, level, run]`。

```text
skip, wrap, repeat [{"world":3,"stage":0},{"world":0,"stage":0},{"world":1,"stage":0},5]
clear → startGame endless ["endless","play",0,true,false,0]
campaign easy [0.7,1,0.8,2,1]
campaign normal [0.9,1.3,0.9,2,1]
campaign hard [1.2,1.8,1.2,2,1]
endless easy [0.6,2,0.8,0,2]
endless normal [0.6,3,0.8,0,2]
endless hard [1,3,1,0,2]
last boss-wave leak with 0 lives defeat
```

## 假設

- 戰役省略 `world` 時隨機選世界，省略 `stage` 從 0 開始。title 的 seed 和 biome 可以各自隨機或指定，與後續戰役目標獨立。
- `startGame` 開新局時重設 press、暫停與慢動作，清除前一局尚待執行的關卡推進。切入 endless 時抽起始 biome，沿用可用的 seed 與戰場 index 計數器。只有戰役持有解鎖進度。
- 已完成的世界重玩到最後一關後仍算同一個完成世界，故 `worldsDone` 保持為 `cleared` 中 `true` 的個數。

驗收項目全數通過。
