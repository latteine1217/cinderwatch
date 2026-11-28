# TASK-D 驗收報告：起始頁、開場動畫與選項

分支 `feat/campaign-d`。`09d7ab7` 先完成起始頁（選項暫存在本地變數），再 merge `feat/campaign-title`（`d5e5bfc`，存檔與 HUD），merge 時沒有衝突。最後一個 commit 改成讀寫真的 `SAVE`，並修正橫向版面。模擬層（`60`–`66`）沒有改動。

## 設計

- **入口（`90-main.js` `boot()`）**：網址沒有帶 `seed`、`ff`、`mode`、`board`、`biome`、`level`、`k`、`phase`、`cam`、`manual`、`world`、`stage`、`diff`、`ai`、`cleared` 任何一個時，用 `simInit({ mode: 'title' })` 進起始頁。`title=1` 強制進起始頁，可搭配 `seed`/`biome` 建 title 戰場；`title=0` 強制直接開打。只帶 `fps`、`noscale` 這類不影響戰鬥的 flag 時仍進起始頁。title 戰場以 `activateBoard(B, false)`（不點火）啟用，再呼叫 `titleBegin(B)`。
- **開場動畫（`85-present.js` 檔尾的 `TITLE` 區段）**：全部是表現層，碎片 delay 用 `vrnd`，不讀寫模擬狀態，碎片延遲存在另開的 `p.td`，不動 `p.delay`。`TITLE.t` 以秒計時：
  - 0–1.8 s：`R.fade` 從黑畫面淡入（easeInOut）。
  - 約 0.5–4.5 s：地塊由下往上升起，結構物從上方落下。動畫和戰場轉場的 rise 共用新抽出的 `risePiece(p, u)`，rise 分支的行為不變。
  - 全部就位後 0.25 s 點燃烽火：`ignite` 音效、`lightFlash`、餘燼、震動。點火前 `LT.beaconOn`/`envK` 保持 0，只有月光照明。
  - 鏡頭由 `titleCamera()` 控制：在 `T = 6.3 s` 內從高仰角、遠景、側面推近到 zoom .64、仰角 36°。之後以 0.045 rad/s 持續環繞（約 140 秒一圈），轉到背面也檢查過。
  - 標題在 5.0–5.8 s 淡入，按鈕在 5.5–6.3 s 淡入。開場期間任何點擊、按鍵或 gamepad 按鈕都會呼叫 `titleSkip()`，直接跳到最終畫面（碎片就位、立即點火）。
  - 待機時天氣、火光和瀑布噴濺（`presentStep` 的 `amb`）照常運作，title 階段沒有怪物。
- **起始頁 UI（`72-ui.js` 的 `drawTitle` 等）**：`draw()` 在 `G.phase === 'title'`，或按下 Start 後 0.6 s 淡出期間（`U.tOut`），改畫起始頁並直接 return，不畫戰鬥 HUD。版面元素：
  - 標題 `Cinderwatch`，以 `plate` 襯底，點陣字加陰影。`G.best > 5` 時加一行最佳紀錄。
  - 主選單 `Start`、`Options`。選項頁有 Sound、AI assist、Difficulty、Mode 與 Back，可就地切換數值；焦點列以 `< 值 >` 顯示。
  - 按鈕沿用 immediate mode 做法，每幀推入 `U.btns` 並設 `hud: true`，因此點擊不會觸發 `touchInput()`。觸控時按鈕高度取 `max(24·s, 44 css px)`。標題字級依可用寬高自動縮小，放不下時省略標題。
- **輸入**：
  - title 階段的 keydown 全部交給 `titleKey`，戰鬥快捷鍵與 WASD/方向鍵平移都不會執行。方向鍵或 WASD 移動焦點、改值，Enter/Space 確認，Esc/Backspace 返回，M 切換靜音。
  - `onTap` 在 title 階段只處理按鈕，不會選 pad，也不會雙擊縮放。
  - `camPan`/`camZoomAt` 在 title 階段直接 return；滾輪設定的 `CAM.za` 由 `titleCamera` 清除。
  - gamepad 在 title 階段改走專用分支：十字鍵或搖桿移動焦點、改值，A 確認，B 返回。
- **開始**：`titleStart()` 呼叫 `startGame(SAVE.startOpts())`，標題 UI 淡出 0.6 s，戰場接著走 crumble → rise → ignite → 開戰。`updateCamera` 在非 title 階段把 `CAM.yaw`/`elev` 阻尼回 `PI/4`、38°。一般對戰時兩者本來就等於目標值，`angDamp`/`damp` 會原樣回傳，指紋不受影響。從按下 Start 到第一次進入 `play`，`U.titleT` 都固定為 0，進入 `play` 後才開始計時。這樣轉場期間不會出現操作提示，對方改過的開局標題卡和操作提示會在第一關開頭出現。
- **選項與存檔**：Sound 沿用 `AU.muted` 與 `cinderwatch.muted`，其餘三項讀 `SAVE.data.opts`，改值時寫 `SAVE.setOpt`。

## 改動檔案與區段（相對 `d5e5bfc`）

| 檔案 | 區段 |
| --- | --- |
| `src/72-ui.js` | `U` 新增 `tm`/`tOut`/`fromTitle`；`pointerdown` 加開場跳過；`keydown` 開頭加 title 分支；`onTap` 加 title return；`pollGamepad` 加 title 分支；`update()` 前新增 `titleItems`/`titlePage`/`titleStart`/`titleNav`/`titleKey`/`drawTitle`；`update()` 開頭兩行（`tOut` 計時、`fromTitle` 期間固定 `titleT`）；`draw()` 開頭一行。**沒有碰**波次面板、開局標題卡、`SAVE` |
| `src/85-present.js` | `presentPhase`：`envK`/`want` 加 title 條件，rise 分支改呼叫抽出的 `risePiece`，新增 title 分支；`presentStep` 的瀑布噴濺條件改為 `amb`；檔尾新增 `TITLE`/`titleBegin`/`presentTitle`/`titleSkip`/`titleCamera`。**沒有碰** `EV_HANDLERS` |
| `src/90-main.js` | `updateCamera` 開頭（title 分支與 yaw/elev 回復）；`camPan`/`camZoomAt` 的 phase 判斷；`frame()` 的 `R.fade`；`boot()` 的入口判斷與 `__cw.TITLE`/`__cw.titleSkip` |
| `index.html` | 重建 |

## 驗收

### 1. 建置

```text
$ python3 tools/build.py
built 1142795 bytes -> /Users/latteine/Documents/coding/cinderwatch-wt-d/index.html
$ git diff --check   # 無輸出
```

### 2. 指紋

基準是 `git show 584b9d3:index.html` 匯出的檔案，以 `PAGE=` 載入；`FP`/`EXT`/`BOSS` 取自 `issues/README.md`。

```text
== seed=4&ff=60&manual=1
base eval> "[\"play\",20,29,55,\"archer1,guard1,bombard0,archer0,spire0\",21,false]"
new  eval> "[\"play\",20,29,55,\"archer1,guard1,bombard0,archer0,spire0\",21,false]"
== seed=4&board=1&ff=60&manual=1
base eval> "[\"play\",20,17,44,\"archer1,guard1,bombard0,archer0,spire0\",23,true]"
new  eval> "[\"play\",20,17,44,\"archer1,guard1,bombard0,archer0,spire0\",23,true]"
== seed=7&biome=frost&ff=120&manual=1
base eval> "[\"play\",20,70,115,\"archer1,guard1,bombard1,archer1,spire0,archer0,guard0\",8,false]"
new  eval> "[\"play\",20,70,115,\"archer1,guard1,bombard1,archer1,spire0,archer0,guard0\",8,false]"
```

補充指紋也和 `issues/README.md` 的基準逐字相同：

```text
ext seed=4                 "[\"play\",20,193,101,12,\"10001001000\",4049954187]"
ext seed=7 frost           "[\"play\",20,1237,110,1,\"00000000000\",1281538360]"
boss frost                 "[\"clear\",12,39,26,\"\",[]]"
boss fen                   "[\"rise\",11,33,65,\"\",[]]"
boss dunes                 "[\"play\",5,27,46,\"knight\",[]]"
boss ember                 "[\"play\",20,53,32,\"knight,knight,knight,slime,colossus,wraith,slimelet\",[[\"colossus\",59.077,467.53,0]]]"
$ node tools/sim.mjs 4 60
["play",20,29,55,"archer1,guard1,bombard0,archer0,spire0",21,false]
$ node tools/sim.mjs 0 60 --mode=title
["title",20,0,0,"",0,false]
```

以上所有輸出中 `[EXCEPTION]` 為零筆。

### 3. 無 hash 載入與開始

eval 中的 `S` 輸出 `[phase, mode, diff, manual, mons, towers, 按鈕 id]`。每次執行 `cdp.js` 都用全新的 Chrome profile，所以 localStorage 是空的。

**A：滑鼠，預設選項。** 第 1 行是 0.8 s 時仍在開場，所以還沒有按鈕。第 3 行是在 title 階段按下 `1 q e c 空白 p Tab` 之後，`manual`/`paused`/`speed`/`armed`/`gold` 都沒有變。最後一行是開戰後由 AI 蓋塔（towers 3）。
```text
eval> "[\"title\",\"endless\",\"normal\",false,0,0,\"\"]"
eval> "[true,true]"                      # 點擊後 TITLE 已跳到結尾並點火
eval> "[false,false,1,null,0]"
eval> "[\"crumble\",\"campaign\",\"normal\",false,0,0,\"\"]"   # 實際滑鼠點擊 Start 後
eval> "[\"play\",\"campaign\",\"normal\",false,6,3,\"\"][2,0]"  # 12 s 後 play，world 2 stage 0
```
**B：只用鍵盤。** 按鍵依序是：任意鍵跳過 → ↓ Enter 進入選項 → ↓ Enter 把 AI 設為 Off → ↓ → 把難度改為 Hard → ↓ ← 把模式改為 Endless → Esc ↑ Enter 開始。
```text
eval> "{\"page\":\"options\",\"focus\":0}"
eval> "[{\"page\":\"options\",\"focus\":3},\"{\\\"v\\\":1,...,\\\"opts\\\":{\\\"ai\\\":false,\\\"diff\\\":\\\"hard\\\",\\\"mode\\\":\\\"endless\\\"}}\"]"
eval> "[\"crumble\",\"endless\",\"hard\",true,0,0,\"\"]"
eval> "[\"play\",\"endless\",\"hard\",true,5,0,\"\"]"     # AI Off → G.manual === true，沒有自動蓋塔
```
**C：模擬 gamepad。** 以 eval 覆寫 `navigator.getGamepads`。操作依序是：A 跳過開場 → 十字鍵↓ 再按 A 進入選項 → B 返回 → ↑ 再按 A 開始。
```text
eval> "[true]"
eval> "{\"page\":\"options\",\"focus\":0}"
eval> "{\"page\":\"main\",\"focus\":1}"
eval> "[\"crumble\",\"campaign\",\"normal\",false,0,0,\"\"]"
```
**觸控（`MOBILE=1 DPR=3`，390×844）**：tap 跳過 → tap Options → tap Back → tap Start，12 s 後讀回 `["9.03","play"]`，`UI.touch === true`。

### 4. 截圖（`tools/shots/`，每張都已讀圖確認）

| 檔案 | 內容 |
| --- | --- |
| `D1_intro_fade.png`（t=0.83） | 淡入中，畫面仍暗，第一批地塊剛升起 |
| `D2_intro_rise.png`（t=2.13） | 地塊大致就位，只有月光、尚未點火，底部有 skip 提示 |
| `D3_intro_ignite.png`（t=3.97） | 結構落下，烽火點燃 |
| `D4_final.png` | 桌機最終畫面：標題、Start/Options、鍵盤提示 |
| `D5_options.png` | 桌機選項面板 |
| `D6_start_fade.png`、`D7_crumble.png`、`D8_rise.png` | 按下 Start 後：標題淡出；title 戰場崩落，HUD 出現且沒有提示列；rise 開始，biome 橫幅出現，新戰場地塊正在升起 |
| `D9_play.png` | 開戰後的戰役 HUD（`W3-1 · Wave 1/5`）與開局標題卡 |
| `M_390x844_final.png`、`M_390x844_options.png` | 手機直向最終畫面與選項（Back 底緣 2380 / 2532） |
| `M_844x390_final.png`、`M_844x390_options.png` | 手機橫向最終畫面與選項（Back 底緣 1060 / 1170） |
| `M3_portrait_play.png` | 手機直向，tap Start 後開戰（`W4-1 · Wave 1/5`） |
| `B_frost.png`、`B_ember.png` | `title=1&seed=9&biome=frost|ember` 最終畫面，標題與按鈕都看得清楚 |
| `d_orbit40.png`、`d_orbit75.png` | 環繞到側面與背面的待機畫面 |

橫向選項面板原本超出畫面底部約 7 px，原因是版面試算沒有算進上邊距，已修正並重拍上表的兩張。

### 5. 效能（`fps=1`，1280×720 headless）

```text
== fps=1           (title 待機)  "[\"title\",\"60 fps  641x317  calls 77  mons 0\",71,7.6]"
== fps=1&seed=4    (開戰)        "[\"play\",\"60 fps  641x317  calls 125  mons 12\",124,8.99]"
```

欄位依序是 HUD fps 文字、`renderer.info.render.calls`、`__cw.bench(60)` 的毫秒數。title 待機的 draw call 數和幀時間都低於開戰畫面，屬於同一量級。

## 假設

- 開始鈕送出 `SAVE.startOpts()` 的完整選項（含 `ai`/`diff`），所以 AI Off 會在開局生效。merge 前的版本直接送本地選項，沒有照 TASK 寫的暫時呼叫 `startGame({ mode: 'campaign' })`，因為規格 5 要求 AI 設定生效。
- 待機鏡頭做完整 360° 環繞。正交投影旋轉時像素沒辦法對齊網格，會有輕微閃爍，這在靜態截圖看不出來；如果看起來太雜，可以改成小角度擺動。
- 按下 Start 到第一次進入 `play` 之間 `U.titleT` 固定為 0，開局標題卡（另一個 agent 維護）和操作提示從第一關開頭才開始計時。
- 只帶 `fps`/`noscale` 等非戰鬥 flag 時進起始頁；`title=0` 可強制直接開打。

## 未解問題

- 實機 gamepad 與實機手機沒有測試，只用模擬 gamepad 和 CDP 觸控模擬驗證。
- Sound 在第一次手勢之前 `AU.ready` 為假，這時切換只會改 `AU.muted` 旗標；點擊本身會解鎖音訊，所以實際使用上不受影響。
