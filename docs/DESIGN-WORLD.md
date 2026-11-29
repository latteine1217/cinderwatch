# Cinderwatch 完整遊戲擴充設計方案（5 世界 × 5 關卡）

本文件提出將 Cinderwatch 從「單線無限輪替塔防」擴充為「5 個世界 × 5 關卡（共 25 關）＋無盡循環」完整遊戲的架構與設計方案。設計以既有單一 HTML、零外部資源、模擬／表現分離與決定性原則為前提，並以 `main` 的 `0b2a027` 為現況：`G.press` 上限 3、兩個消耗金幣且有冷卻的戰術技能（`SPELLS`：全場傷害 `volley`／全場減速 `frost`）、塔的第 3 次升級（等級 `0..3`，`TOWER_MAX = 3`），以及 gargoyle 與各 biome boss 的數值調整。

文中的 `檔案:行號` 引用是在 `03914ff` 上查證的，之後的 commit 可能讓行號位移幾行，以符號名稱為準。

**狀態（2026-11-29）**：第 7 節的 6 個問題已由使用者拍板，其中第 5 項（入口）之後改為起始頁，見第 8 節。S1a 已在分支 `feat/campaign-title` 完成，範圍依第 8 節擴大（起始頁、選項、`campaign`／`endless` 模式）。永久升級（4.3 節的餘燼鍛造與專精）延後。

---

## 1. 整體結構：三層進度、存檔、失敗重來與雙模式共存

### 1.1 現況盤點

- **單層線性進度**：`G.level` 每通關一張戰場 +1（`src/62-game.js:194`），`biomeFor(index)` 直接依 `G.boardIndex % 5` 輪替 5 個 biome（`src/29-biome.js:70`、`src/62-game.js:173`），沒有「世界內多關卡」層級。
- **固定 5 波**：`G.k = G.k % 5 + 1`（`src/62-game.js:44`），第 5 波出 boss，總波次號 `waveNumber() = G.level * 5 + k`（`src/62-game.js:8`）。
- **失敗即整輪歸零**：`G.lives <= 0` 進入 `defeat`，4.4 秒後強制 `G.level = 0`、`G.run++` 重來（`src/62-game.js:190-191`）。
- **極簡持久化**：僅使用 `cinderwatch.best` 與 `cinderwatch.muted`（`src/72-ui.js:84,120`、`src/85-present.js:480`）。
- **AI 預設接管**：開局 `G.manual = false`（`src/62-game.js:4`），玩家任何操作觸發 `touchInput()` 切為手動（`src/72-ui.js:136`），亦可按 `C` 交還 AI（`src/72-ui.js:103,137`）。

### 1.2 三層結構（World → Stage → Wave）

| 層級 | 狀態欄位 | 範圍與規則 |
| --- | --- | --- |
| **World（世界）** | `G.world` | `0..4`，對應 5 個 biome：W1 Ashen Pass → W2 Frostfall → W3 Mirefen → W4 Emberscar → W5 Duskmesa。`biomeFor` 改吃 `G.world` 而非 `G.boardIndex % 5`。通過 W5-5 解鎖 **Ascended Endless**（`G.cycle = 1, 2, ...`）。 |
| **Stage（關卡）** | `G.stage` | `0..4`，畫面標示 `W1-1` … `W5-5`。決定地圖拓撲、塔位數、地形限制與世界規則強度（見第 2 節）。 |
| **Wave（波次）** | `G.k` / `G.maxK` | 建議 Stage 1–4 維持 **5 波**（第 5 波為精銳領隊／中階頭目），Stage 5 為 **6 波**（第 6 波為世界終極 Boss），維持單關 3–5 分鐘的緊湊節奏。 |

- **相容推導欄位**：保留 `G.level = G.world * 5 + G.stage + G.cycle * 25` 供 `buildWave`（`src/62-game.js:24`）與 `beginBattle`（`src/62-game.js:178`）計算基礎預算與倍率，但戰役模式再疊加每關專屬的 `stageSpec` 修正係數。
- **關卡 Seed 策略**：戰役關卡預設採確定性關卡 seed（例如 `stageSeed(w, st) = (w * 5 + st + 1) * 1009 + 17`），使每關成為可學習、可檢討佈陣的固定戰場；另提供「重新擲骰（Shuffle）」或 Endless 模式保留現行隨機 seed。

### 1.3 進度保存（`cinderwatch.save.v1`）

保留 `cinderwatch.muted` 與 `cinderwatch.best`（向下相容，記錄最高無盡波次），新增單一版本化 JSON 鍵 `cinderwatch.save.v1`（沿用 `src/72-ui.js:84` 的 `try/catch` 包裝以防私密模式或 `file://` 例外）：

```json
{
  "v": 1,
  "unlocked": { "w": 0, "st": 0 },
  "stars": { "0-0": 3, "0-1": 2 },
  "cinders": 120,
  "upgrades": { "startGold": 1, "refund": 1, "skillCd": 0, "maxLives": 0 },
  "towers": ["archer", "bombard", "spire", "guard"],
  "perks": { "archer": 0, "bombard": 0, "spire": 0, "guard": 0 },
  "endlessUnlocked": false
}
```

- **星等評級（1–3 焰）**：通關 = 1 星；剩餘生命 ≥ 12 = 2 星；無漏怪（`G.leaks === 0`）= 3 星。
- **寫檔時機**：僅在 `clear` 結算、購買永久升級、切換專精時寫入。**不做戰鬥中途快照**——單關僅 3–5 分鐘，序列化 `G.mons`/`arrows`/`rnd` 內部狀態得不償失且容易隨版本失效。
- **模擬層隔離**：`localStorage` 讀寫留在 `72-ui.js`／`90-main.js`，啟動或切關時以純資料物件 `simInit({ mode, world, stage, meta })` 注入模擬層，確保 `tools/sim.mjs` 不依賴任何瀏覽器儲存。

### 1.4 失敗後從哪裡重來

現行 `defeat` 歸零機制（`src/62-game.js:191`）在 25 關戰役下懲罰過重，改依模式分流：

- **Campaign（玩家手動 `G.manual === true`）**：`defeat` 後 2.2 秒顯示精簡結算面板（畫在既有 Immediate-mode HUD 上），提供 **Retry 本關（`R`）** 與 **World Map 選關** 兩個動作。
  - Retry 觸發 `crumble → rise` 重建同一關 `(G.world, G.stage)`，不退回 W1-1。
  - 依本場撐過的波次給予少量餘燼補償（`5 * completedWaves`，避免卡關死鎖）。
- **Demo / AI 展示模式（`G.manual === false`）**：保留無人值守永動體驗。`defeat` 4.4 秒後自動 `crumble → rise`，退回目前世界的 Stage 1（或輪轉到下一個展示戰場）繼續自動遊玩，絕不卡在需要點擊的結算畫面。
- **Endless 模式**：沿用 Roguelike 規則，失敗後結算最高波次與餘燼，可重開 Endless 或回戰役。

### 1.5 AI 展示模式與玩家遊玩如何共存

保留 Cinderwatch「打開網頁不經選單、AI 立刻開打」的招牌體驗，但嚴格切分存檔權責：

- **三種運行模式 `G.mode`**：`'demo'`（開頁預設 AI 展示）、`'campaign'`（玩家戰役）、`'endless'`（無盡模式）。
- **Demo 邊界**：`G.mode === 'demo'` 時 AI 自由遊玩並輪替世界／關卡，**不解鎖關卡、不發放星等與餘燼**，防止掛機刷通關。
- **無縫接手規則**：
  - 玩家在 Demo 中直接點擊塔位或按鍵盤操作：觸發 `touchInput()` 接手本場；若接手時機仍在第 1 波開打前（`G.k === 0` 且尚未蓋塔），自動轉為純玩家場；若 AI 已在場上佈塔或開打，標記 `G.aiAssisted = true`——玩家仍可打完體驗，HUD 以小標記提示「AI 協助場不計星等」，並可在選關面板一鍵進入純玩家 Campaign。
  - 玩家點擊頂部 `Stage / Wave` 面板（`src/72-ui.js:259-277`）展開 **World / Stage 抽屜**，可自由選擇已解鎖的 `W1-1`–`W5-5`、切換 `Watch AI`（回 Demo）或 `Endless`、或進入「餘燼鍛造」面板。
  - 在 Campaign 內按 `C` 交由 AI 代打時，同樣將當場標記 `G.aiAssisted = true`，維持「隨時可看 AI 怎麼打」與「戰役成績不被代打灌水」的平衡。

---

## 2. 地圖複雜度曲線與多路徑架構變更

### 2.1 單一世界內關卡 1–5 的地圖複雜度階梯

所有關卡維持既有 `36×36`（`BH = 18`，6×6 chunks，`src/30-layout.js:2`）棋盤尺寸，確保正交相機構圖、陰影相機範圍（`-31..31`，`src/40-fx.js:11`）與 `DN = 145` 距離場解析度不退化。每個世界的 Stage 1–5 依同一條拓撲曲線遞增：

| 關卡 | 路線拓撲 | 入口／出口 | 路長 `L` | 塔位數與分佈 | 地圖特徵與考驗 |
| --- | --- | --- | --- | --- | --- |
| **Stage 1** | 單一曲路 | 1 洞穴 → 1 城門 | `66..84` | 10–11 個，均勻三段 | 熟悉世界視覺與基礎怪；1 條溪流 1 座橋（等同現行地圖）。 |
| **Stage 2** | 單路＋地形限制 | 1 洞穴 → 1 城門 | `56..72` | 8–9 個，前寬後緊 | 路程縮短、轉折集中；引入世界地形修飾格（1–2 個特殊塔位或路段，如過熱裂口／凍土／毒沼邊緣）。 |
| **Stage 3** | **菱形岔路**（分叉→匯合） | 1 洞穴 → 2 支路 → 1 城門 | 短支 `46..56` / 長支 `68..82` | 9–10 個（匯合口 1–2 關鍵位） | 前段分岔為「短捷徑（少塔位）」與「長外道（多塔位）」，城門前匯合。快怪／潛行怪走捷徑，重裝走外道。 |
| **Stage 4** | **雙入口晚匯合** | 2 洞穴 → 中後段匯合 → 1 城門 | 各 `52..70` | 8–9 個，分散兩線 | 雙洞穴同時出怪；迫使前期投資雙線防守或押注中後段匯合口；空軍從雙口分飛。 |
| **Stage 5** | **雙入口＋全規則＋Boss 場** | 2 洞穴（1 主＋1 側翼）→ 1 城門 | 主 `60..76` / 側 `48..62` | 8–9 個（含 1–2 前線孤位） | 該世界環境規則全開；前線孤位覆蓋率高但易吃 Boss 技能或地形負面效果；第 6 波世界 Boss＋雙線小怪 trickle。 |

- **雙入口的幾何落點（保留等角剖面美學）**：
  - 現行地形只在 `-x` 崖與 `-z` 崖（`kx` 以外）隆起山壁（`src/31-terrain.js:116-123`），`+x` 與 `+z` 則是面向正交相機（`CAM.yaw = PI / 4`，`src/90-main.js:2`）的開放岩層剖面與瀑布落口（`src/30-layout.js:112`）。
  - 因此第二入口只放在兩個合法位置：**方案 A**：`-x` 崖上南／北兩處（`z` 間距 ≥ 9，各開一個山壁缺口）；**方案 B**：入口 1 在 `-x` 崖，入口 2 在 `-z` 崖西側（`x < kx - 7.5`，避開城堡佔地 `|x - kx| < 6.4`）。兩者都能自然嵌入既有山壁模型，不擋視線、不破壞前緣瀑布。

### 2.2 現有單一路徑硬假設盤點

以下現有程式位置直接假設棋盤只有一條路、一個洞穴、一座橋：

| 模組與位置 | 現有單路假設 | 多路徑下會壞掉的地方 |
| --- | --- | --- |
| `src/30-layout.js:57-103` `tryRoad` | 回傳單一 `{ poly, L, zc, kx, way }` | 無法表達岔路與雙入口。 |
| `src/30-layout.js:123,130` `tryStream` | 強制 `count === 1`（溪流與路僅交叉一次） | 雙路常與溪流交叉 2 次（需多座橋）或 1 次於共用段。 |
| `src/30-layout.js:144-173` `choosePads` | 僅沿單一 `poly` 取樣，`thirds` 用 `c.s / L * 3` | 塔位無法均衡分佈在雙支路上，且忽略匯合口高價值位置。 |
| `src/31-terrain.js:50-52,73-80` `buildBoard` | 頂層單一 `px/pz/py/tx/tz` 與單一 `dRoad/iRoad` | `dRoad` 可直接對所有路線取最小距離，但 `iRoad` 需記錄 `(pathIdx, ptIdx)` 才能對準正確路線的 `py`。 |
| `src/31-terrain.js:122` `hAt` | 只在單一 `B.zc` 處開 `-x` 懸崖洞穴缺口 | 第二洞穴會被山壁活埋。 |
| `src/31-terrain.js:215-237` 路面建構 | 線性掃描單一 `rows` 產生石板四邊形 | 岔路共用段若重複生成會 Z-fighting；交會口若未平滑接縫會有階梯破面。 |
| `src/31-terrain.js:322-323,404-417` `B.mreg` / `mirrorBoard` | 僅登記單一 `cave`/`bridge`/`cross` 與頂層 `px/pz`、`tx/tz`；fail-fast 掃描只掃頂層 | 巢狀 `B.paths[k].px/pz` 不會被交換，漏登記不會被掃描抓到，導致奇數板路線與地形分離！ |
| `src/31-terrain.js:329-343` `pathAt` / `pathNear` | 不帶路徑索引，直接讀 `B.px/pz/py/tx/tz` 與 `B.L` | 怪物與步兵無法區分自己在哪條路線。 |
| `src/31-terrain.js:396-398` `finalizeBoard` | 單一 `B.ax/B.az`；pad 只存單一 `pad.s` 與 `pad.face` | 雙入口飛怪只能沿第一條路飛；匯合口 pad 的朝向與路段歸屬不明確。 |
| `src/32-props.js:200-225,301-318,328,349,382,402` | `buildBridge`、`buildCave`、`scatterProps` 全假設單一 `B.ci0`/`B.zc`/`B.px` | 只能建 1 座橋、1 個洞穴；裝飾物可能誤擋第二洞口或第二條路。 |
| `src/60-towers.js:39,43-47` `findTarget` / `aimPoint` | 依 `m.prog = m.s / L` 選目標；`aimPoint` 呼叫無索引 `pathAt` | 短支路比例高但未必更近城門；`aimPoint` 會把支路怪預測到主路上導致箭砲全歪！ |
| `src/61-monsters.js:36,40,50,83-86` | `aura` 用 `Math.abs(m.s - d.s) < p[0]`；`split`/`summon` 未傳遞路徑；飛怪固定從 `B.cave` 出生 | 不同路徑的 `s` 不可比（A 路鼓手會加速遠處 B 路怪）；分裂／召喚怪會瞬移回主路！ |
| `src/61-monsters.js:143-181` `slotPos` / `footmanThink` | 步兵用 `Math.abs(q.s - rs) > 2.5` 尋敵，用無索引 `pathNear` 算 `onRoad` | 守在匯合口的步兵攔不到另一條路的怪。 |
| `src/61-monsters.js:226-240,256,277,281-297` | 跟車／換車道比較 `o.s - m.s`；`updateBat` 讀 `B.ax/B.az` | 不同路線的怪會隔空互相卡車道。 |
| `src/62-game.js:47,82-86,122-127,183` 與 `src/66-tower-guard.js:3` | `padCoverage` 只掃 `B.px/pz`；AI 用 `rel = pad.s / B.L`；guard 防重疊用 `Math.abs(t.pad.s - pad.s) < 9` | AI 看不到第二條路的覆蓋率，也不會把兵營分散到不同支路。 |

### 2.3 核心資料結構設計：展平路線列表 `B.paths[]`（而非動態圖尋路）

不採用複雜的節點圖（DAG）動態轉轍，而採用**「展平完整路線列表（Route List）」**：每一條從某個洞穴出發、最終抵達城門的合法路徑，都預先重採樣成獨立平滑折線 `Route`：

```js
// B.paths: Route[]（單路關卡長度為 1；菱形岔路與雙入口關卡長度為 2）
// 每條 Route 與現行單路欄位同構：
Route = {
  id: 0,
  caveIdx: 0,          // 對應 B.caves[caveIdx]
  n, L,                // 點數與總長
  px, pz, py, tx, tz,  // Float32Array(n)，由 buildBoard 產生
  ax, az,              // Float32Array(n)，在 mirrorBoard 之後由 px/pz 平滑得出
  drawFrom: 0,         // 幾何繪製起點索引（避免岔路共用前段重複畫石板）
  drawTo: n - 1,       // 幾何繪製終點索引（避免匯合後共用尾段重複畫石板）
  sharedEndS: L,       // 自此 s 起與 route 0 幾何重合（供覆蓋率去重）
}
```

**設計理由（Simplicity Test）**：在 `36×36` 的棋盤上最多只有 2 條起訖路線。預先展平後，每個怪物只需多 1 個欄位 `m.pi`（預設 `0`），既有的 `(s, lat)` 推進、轉彎平滑、擊退 `(ks, kl)`、飛行平滑路徑 `r.ax/r.az` 與 `aimPoint` 幾乎零邏輯重寫，且絕不會在分岔口出現切線跳變或穿模。

### 2.4 各不變式的具體改動規格

1. **鏡像登記 `B.mreg` 與 `mirrorBoard(B)`（`src/31-terrain.js:322-323,404-417`）**：
   - `B.caves`、`B.bridges`、`B.crosses` 改為陣列，在 `B.mreg` 登記 `['a', 'caves']`、`['a', 'bridges']`、`['a', 'crosses']`；保留 `B.cave` 為 non-enumerable getter（回傳 `B.caves[0]`）以避免 `mirrorBoard` 重複交換。
   - `B.mreg` 新增規則型別 `'paths'`：遍歷 `B.paths` 交換每條 `r.px ↔ r.pz` 與 `r.tx ↔ r.tz`；同時擴充 `mirrorBoard` 的 fail-fast 掃描，若 `B.paths` 存在卻未在 `B.mreg` 登記 `'paths'` 直接 throw。
   - **維持既定順序**：每條路線的飛行平滑陣列 `r.ax/r.az` 繼續在 `mirrorBoard(B)` **之後**（`src/31-terrain.js:396`）由已鏡像的 `r.px/r.pz` 計算，避免多登記一次。
2. **`pathAt` / `pathNear` 與單位移動（`src/31-terrain.js:329-343`、`src/61-monsters.js:199-297`）**：
   - 介面擴充為 `pathAt(B, s, out, pi = 0)` 與 `pathNear(B, x, z, s0, win = 14, pi = 0)`，加上 `B.maxL = Math.max(...B.paths.map(r => r.L))`。
   - **跟車與換車道**：`updateUnits` 中前方阻擋檢查加條件 `o.pi === m.pi`（或 `o.isMan` 時改用世界距離投影）；而跨路線單位在匯合口仍由原本的世界空間圓形碰撞推擠（`src/61-monsters.js:261-269`）自然分開，推擠後各自投影回自己的 `m.pi`。
   - **進度與索敵**：改用「距城門剩餘距離」`rem = r.L - m.s` 計算統一進度 `m.prog = 1 - clamp(rem / B.maxL, 0, 1)`，確保 `findTarget`（`src/60-towers.js:39`）永遠優先攻擊最接近城門的怪。
   - **分岔口與召喚／分裂繼承**：`TRAITS.split` 與 `TRAITS.summon` 生成子怪時強制傳入 `pi: m.pi`；`TRAITS.aura` 改為世界空間距離 `dist2(m.x, m.z, d.x, d.z) < p[0] * p[0]`（修復跨路線誤觸發與同匯合口漏觸發）。
   - **步兵攔截**：`footmanThink` 尋敵改為世界距離 `dist2(rally.x, rally.z, q.x, q.z) < 2.8 * 2.8`，對 `onRoad` 檢查所有 `B.paths` 取最近距離。如此守在 Y 型匯合口的 guard 可同時攔住兩條路線。
   - **飛怪路線**：`spawnMonster` 依 `o.pi` 從 `B.caves[r.caveIdx]` 出生，並沿 `B.paths[m.pi].ax/az` 飛行。
3. **路面與地形融合（`src/31-terrain.js:73-124,215-237`、`src/32-props.js:200-318`）**：
   - 距離場 `dRoad` 對所有 `B.paths` 取最小距離，並存 `iRoad` 為打包索引 `(pi << 12) | k`，讓 `hAt` 自動將所有道路與匯合口平滑壓平。
   - 懸崖洞口開槽（`src/31-terrain.js:122`）改為遍歷 `B.caves`，依每個洞穴的方位（`-x` 崖或 `-z` 崖）各自開槽並由 `buildCave` 建洞口模型。
   - 匯合口路面去重：路線 0 繪製全長，路線 1 只繪製 `[drawFrom, drawTo]`（到匯合點為止），並在每個分岔／匯合節點鋪一塊半徑 `ROAD_HALF + 0.5` 的圓形石板交叉廣場覆蓋接縫，完全消除 Z-fighting。
   - 溪流與多橋：`tryStream` 放寬為「每條支路最多交叉 1 次、總交叉數 `1..2`（且各交叉點間距 ≥ 5）」；`buildBridge` 遍歷 `B.crosses` 為每處交叉建橋。
4. **`padCoverage` 與 AI 指揮官（`src/62-game.js:82-86,106-150`、`src/66-tower-guard.js:3`）**：
   - `padCoverage(pad, range)` 改為遍歷所有 `B.paths`，只累加非重複繪製段（`[drawFrom, drawTo]`）中落入 `range` 的路段長度，天然給予匯合口 pad 雙倍覆蓋高分且不重複計算共用段。
   - 每個 `pad` 預先計算：`pad.pi`（最近路線）、`pad.s`、`pad.rem = B.paths[pad.pi].L - pad.s`、`pad.rel = 1 - pad.rem / B.maxL`（取代 `pad.s / B.L`）、以及 `pad.routeCov`（陣列，記錄該 pad 在各條路線的覆蓋長度）。
   - `guard.ai.site` 防重疊條件從 `Math.abs(t.pad.s - pad.s) < 9` 改為世界空間距離 `Math.hypot(t.x - pad.x, t.z - pad.z) < 7.5`。
   - `aiThink` 新增 **多線覆蓋均衡項**：計算每條路線目前的總塔火力 `routeDps[pi]`，當雙線火力失衡時，對能覆蓋弱側路線的空 pad 施加 `1 + 0.45 * deficit` 加成，防止 AI 把所有塔蓋在同一條支路上導致另一路漏爆。

---

## 3. 五個世界的身分、機制、怪物與新 `TRAITS`

### 3.1 新增通用 `TRAITS`（擴充 `src/61-monsters.js:34-68`）

既有 10 個 trait 為 `explode`, `split`, `regen`, `ghost`, `aura`, `summon`, `stomp`, `frenzy`, `enrage`, `hop`。為不破壞既有 `rnd` 呼叫順序與行為指紋，**所有新 trait 一律追加在 `TRAITS` 物件尾端**：

| Trait key | 參數格式 | 模擬行為（`61-monsters.js`） | 表現層對應（`85-present.js`） | 設計目的 |
| --- | --- | --- | --- | --- |
| `shield` | `{ max, delay, weak }` | 生成時獲得 `m.sh = m.maxHp * max` 護盾，未破盾前吸收傷害並免疫 `slowMonster`；`weak` 指定的傷害型別（如 `'arrow'` 或 `'bolt'`）對盾 1.5x；超過 `delay` 秒未受擊緩慢回盾。 | `TRAIT_LOOK.shield` 繪製半透明外光環，破盾 `emit('shieldBreak')` 播冰／晶碎裂。 | 與既有只減箭傷的 `armor` 區隔，獎勵高頻／特定屬性破盾。 |
| `hex` | `{ r, slow, dur }` | 每步（或固定 0.5s 間隔）使半徑 `r` 內 active 塔設 `tw.hexT = dur, tw.hexMul = slow`（冷卻推進變慢，不同於 `stomp` 完全停機）。 | `TRAIT_LOOK.hex` 連向受影響塔的淡光弧或紫／青霧。 | 輕量軟干擾，迫使分散塔陣。 |
| `burrow` | `[up, down, spd]` | 週期切換 `m.burrowed`；潛行時免疫 `arrow`/`bolt`/`sword` 且無視步兵，但**吃 `blast`（砲彈）1.25x 傷害並立即強制震出地面**（重置計時）。 | `burrowed` 時壓低模型 `y`、只露揚塵與地面土浪（`fxDust`）。 | 與 `ghost`（免疫箭／劍、吃電／砲）互補，大幅拉高 `bombard` 在後期的獨特價值。 |
| `hazard` | `{ mode, r, dur, dps, kind }` | `mode: 'death'`（死後留區）或 `'step'`（週期留區），推入 `G.zones[]`（上限 16，超限取代最舊）；區內對步兵扣血或對同類怪加速。 | `emit('zone')` 以 `FX.timed` 地面圓環＋節流煙／火星呈現（**不佔 `FX.decals` 40 槽上限**）。 | 製造地表區域拒止，讓 `guard` 步兵不能無腦站樁。 |
| `revive` | `{ hp, delay, max }` | 首次血歸零時不呼叫 `removeMonster`，設 `m.downT = delay` 倒地（不可被選為目標）；歸零後原地以 `m.maxHp * hp` 復活。 | 倒地模型傾倒 + `emit('revive')` 綠／橘煙重組。 | 考驗後段補刀與火力深度。 |
| `charge` | `{ every, dur, spd }` | 週期進入衝鋒狀態（`c.want *= spd`），撞上擋路步兵時施加額外擊退與首次撞擊傷。 | 衝鋒時加速步頻與足下火星／雪霧。 | 對兵營前線製造週期破口。 |

### 3.2 五個世界的完整設計表

> 註：現有 `MON` 有 21 種非 Boss 怪（含 `slimelet`）與 6 種 Boss（`src/61-monsters.js:3-29`）。下表新增 **10 種怪物**，全部**複用既有 `KIT` 骨架與裝備部件**（搭配 `tints` 與裝備組合），避免新增大量 `PartBatch` draw call。

#### World 1：Ashen Pass（灰燼山口 — 亡靈圍城・教學與基本功）
- **環境／地形規則**：
  - Stage 1–3：標準無負面環境，讓玩家建立對空／破甲／清雜／阻擋鐵三角。
  - Stage 4–5：**古墓裂口（Crypt Rift）**——利用既有墓地生成點（`src/32-props.js:362-368`），在第 3、5、6 波中期額外吐出 3–5 隻低血 `skel` 切入中後段道路，逼迫中後段佈防。
- **現有代表怪**：`skel`, `rat`, `bat`, `ghoul`, `knight`, `wraith`, `drummer`, `necro`（現有 `mobs`/`early` 見 `src/29-biome.js:13`）。
- **新增專屬怪**：
  - `revenant`（復生騎士，複用 `skel` knight 裝備 + 暗紅 tint）：`armor: .5` + `revive: { hp: .45, delay: 2.4, max: 1 }`。
  - `banshee`（哀嚎女妖，複用 `KIT.wraith` 浮空 + 蒼白 tint）：`fly: true` + `hex: { r: 4.5, slow: .72, dur: 1.8 }`。
- **Boss**：Stage 3 中階頭目 `ogre`（現有 `MON.ogre`）；Stage 5 世界 Boss `giant`（Bone Giant 強化：血量降幅外加半血 `enrage: [.45, 1.2]` 與大範圍掃飛步兵）。

#### World 2：Frostfall（霜降雪原 — 極寒節奏・光火相助）
- **環境／地形規則**：
  - Stage 2–5：**週期暴風雪（Blizzard）**——依 `G.t` 確定性計時（每 28 秒刮 6 秒，同步拉高 `WX` `velB` 與寒霧色調）。暴風雪期間，非火系塔（`!def.fire`，如 `spire`、`ballista`）射速 -22%；凡是 `def.fire === true` 的塔（`archer`/`bombard`/`guard`/`brazier`）免疫，且為半徑 4.8 內友塔提供「篝火暖圈」抵銷減速！這直接把既有 `def.fire` 欄位（`src/63-66`）轉化為空間佈陣機制。
  - 冰凍溪流（`wat[0] === 1`）橋面與冰緣路段怪物移速 +15%。
- **現有代表怪**：`wolf`, `golem`, `wraith`, `knight`, `brute`（冰原巨魔，見 `src/29-biome.js:26`）。
- **新增專屬怪**：
  - `frosthound`（霜牙獵犬，複用 `KIT.wolf` + 冰藍 tint）：`charge: { every: 5.5, dur: 1.4, spd: 1.65 }` + `slowRes: .6`。
  - `rimeguard`（冰盾衛士，複用 `skel` + 藍白盾鎧 tint）：`shield: { max: .45, delay: 6, weak: 'arrow' }`（火箭破冰盾 1.5x）。
- **Boss**：Stage 3 冰霜魔像領隊（`golem` 菁英化）；Stage 5 世界 Boss `jotun`（Frost Jotun，保留 `stomp` 凍塔，Stage 5 每次 `stomp` 額外延長／觸發 3 秒小暴風雪）。

#### World 3：Mirefen（泥沼澤地 — 潮濕蟲潮・範圍控場）
- **環境／地形規則**：
  - Stage 2–5：**潮濕導電與毒沼（Wetland & Mire）**：
    - 潮濕空氣使 `spire` 連鎖閃電的跳躍半徑由 `3.0` 提升至 `3.8`（`src/65-tower-spire.js:29`），但 `archer` 火焰箭傷害 -10%，明確鼓勵調整配塔比例。
    - 靠近沼澤池（`B.ponds`，Mirefen 有 4 座，`src/29-biome.js:37`）的道路段屬「泥淖區」：`toad`/`slime`/`spider` 免疫泥濘，步兵在泥淖區內防禦下降（承受傷害 +20%）。
- **現有代表怪**：`toad`, `wisp`, `spider`, `brood`, `slime`, `slimelet`（見 `src/29-biome.js:39`）。
- **新增專屬怪**：
  - `plaguebearer`（腐沼行者，複用 `KIT.ogre` 縮放 `0.85` + 毒綠 tint）：`hazard: { mode: 'death', r: 2.0, dur: 4.5, dps: 7, kind: 'poison' }`（死後毒池傷步兵、加速蟲類 20%）。
  - `marshfly`（沼澤毒蚊，複用 `KIT.bat` + 螢光綠 tint）：`fly: true` + `split: ['wisp', 2]`（擊落時空中散出 2 隻快速 `wisp`，專門獎勵 `spire` 連鎖清場）。
- **Boss**：Stage 3 巨型母蛛（`brood` 菁英化）；Stage 5 世界 Boss `queen`（Brood Queen，保留 `summon: spider`，Stage 5 在雙線戰場每兩次孵化會在**另一條路線**同步孵化 2 隻 `spider` 製造跨線壓力）。

#### World 4：Emberscar（餘燼裂谷 — 熔岩重裝・風險回報）
- **環境／地形規則**：
  - Stage 2–5：**熔岩噴口過熱位（Superheated Pads）**——利用既有 `PROP.vent`（`src/33-flora.js:110,158`），在 2–3 個高覆蓋塔位旁生成地熱噴口。每 20 秒噴發 5 秒，該塔位上的輸出塔獲得 **射速 +30%**（過熱增幅），但若建 `guard` 步兵每週期會受灼傷（引導玩家做塔位與塔種匹配）。
  - 道路重甲與爆破密度極高，考驗 `bombard` + `spire` + `ballista` 破防。
- **現有代表怪**：`bomber`, `gargoyle`, `golem`, `wisp`（火靈）, `drummer`（見 `src/29-biome.js:52`）。
- **新增專屬怪**：
  - `cinderknight`（熔核爆騎，複用 `skel` knight + 熾橘背桶 `keg`）：`armor: .28` + `explode: { r: 2.0, dmg: 55, men: 38 }`（高甲衝向步兵自爆，強制遠距擊殺）。
  - `ashdrake`（灰燼翼魔，複用 `KIT.garg` + 熔岩紅 tint）：`fly: true` + `armor: .4` + `enrage: [.5, 1.35]`。
- **Boss**：Stage 3 熔岩爆破魔像（`golem` 菁英化）；Stage 5 世界 Boss `colossus`（Magma Colossus，保留 `armor`/`slowRes`/`enrage`，新增 `hazard: { mode: 'step', r: 1.5, dur: 3.5, dps: 9, kind: 'lava' }` 沿路留下灼熱足跡）。

#### World 5：Duskmesa（暮色荒原 — 沙暴伏擊・全能終試）
- **環境／地形規則**：
  - Stage 2–5：**週期沙塵暴（Sandstorm）**——對應 `dunes.wx` 的高速橫向砂風（`src/29-biome.js:64`）。每 26 秒刮 6 秒，所有遠程塔射程暫時 **-18%**（迫使交叉火網重疊，或以戰術減速技能度過沙暴）。
  - **綠洲庇護（Oasis Shelter）**：距離 `B.ponds`（綠洲）5.5 格內的塔位免疫沙暴射程縮減，成為必爭核心位。
- **現有代表怪**：`mummy`, `scarab`, `bomber`, `ghoul`, `gargoyle`, `wisp`（砂金光球，見 `src/29-biome.js:65`）。
- **新增專屬怪**：
  - `sandwurm`（遁沙甲蟲，複用 `KIT.spider` 放大 `1.35` + 砂黃 tint）：`burrow: [3.2, 2.4, 1.25]`（潛沙期只有 `bombard` 砲彈可炸出並造成 1.25x 傷，或由新塔 `brazier` 照出顯形）。
  - `anubis`（胡狼祭司，複用 `skel` `necro` 裝備 + 砂金 tint）：`summon: { type: 'scarab', n: 3, every: 7, max: 3, hp: .8 }` + `shield: { max: .35, delay: 7, weak: 'bolt' }`。
- **Boss**：Stage 3 雙衛隊木乃伊領隊；Stage 5 世界 Boss `king`（The Buried King，保留 `summon: mummy`，沙暴期間自動補充 20% 護盾，綜合檢驗全塔種、防空、反潛沙與戰術技能時機）。

---

## 4. 跨關卡成長與場內經濟關係

### 4.1 設計原則：場內解謎獨立、場外以「戰術廣度」為主

- **場內經濟維持每關重設**：開局金幣、波次獎勵（`src/62-game.js:54,180`）、擊殺賞金與提早叫波獎金全部每關重置，維持每一關都是乾淨的經濟營運局。
- **反數值通膨**：永久數值強化設定**低天花板（總戰力加成 ≤ 15–20%）**，避免出現「沒刷滿打不過、刷滿無腦過」的失衡，也讓 25 關的 AI 自動模擬曲線保持可控。

### 4.2 軌道 A：解鎖新塔種（共 6 種，剛好貼合手機直向單行上限）

現有 4 塔（`archer`/`bombard`/`spire`/`guard`）於 W1-1 全部可用，確保前段體驗不倒退。依 `AGENTS.md:195-206` 的 `defTower` 配方新增 **2 種可解鎖塔**（檔名 `67-`、`68-`；6 顆按鈕在 390px 直向手機剛好單行排滿，`src/72-ui.js:348`）：

| 新塔種 | 解鎖條件 | 定位與核心數值方向（4 階對應主代理升級） | 戰術取捨 |
| --- | --- | --- | --- |
| **`67-tower-brazier.js`（Lantern / Beacon Ward，烽火祭壇）** | 通關 W2-2（Frostfall 中段） | `fire: true`，無直接高傷，提供半徑 `4.8..6.0` 光環：友塔射速 `+14% / +20% / +26% / +34%`、驅散暴風雪減速、**壓制範圍內 `ghost` 虛化與 `burrow` 潛沙**。 | 佔用 1 個稀缺塔位。塔位少的 Stage 4–5 必須權衡「多蓋 1 座輸出塔」或「強化周圍 2–3 座高階塔並反制特化怪」。 |
| **`68-tower-ballista.js`（Siege Ballista，重型弩砲）** | 通關 W3-3（Mirefen 中段） | `fire: false`，超長射程 `9.2..11.4`（可跨支路支援），高單體傷害、**完全無視 `armor`**、對 `boss` 與 `shield` 1.4x，可對空但攻速慢（`3.2..2.5s`）。 | 在岔路與雙入口地圖能「一塔救兩路」並點殺 `necro`/`golem`/Boss，但面對 `rat`/`scarab`/`spider` 蟲潮幾乎毫無清雜能力，必須搭配 `bombard`/`spire`。 |

### 4.3 軌道 B：餘燼鍛造（Cinder Upgrades）與免費塔種專精（延後）

> 使用者決定（2026-11-29）：25 關本身打得起來、平衡穩定之前，不做任何跨關卡數值升級。本節保留為之後的候選設計，S1 的存檔格式不必預留 `cinders`／`upgrades`／`perks` 欄位，到時再升版 `v`。


- **餘燼來源**：每關首通依星等發放（1/2/3 星共 20/40/60 餘燼，重打高星補發差額）；失敗依撐過波次發 5–15 餘燼（不強制反覆刷關，但卡關也能累積微幅進展）。
- **4 項封頂永久升級（每項 3 階）**：
  1. **開局軍費**：初始金幣 `+20 / +40 / +60`（緩解開局 1–2 波壓力，不破壞中後期曲線）。
  2. **烽火耐久**：`G.maxLives` `20 → 22 / 24 / 26`。
  3. **拆塔回收**：賣塔退回率 `60% → 68% / 75% / 82%`（現行常數 `.6` 寫於 `src/62-game.js:101`、`src/72-ui.js:369`），鼓勵玩家在 Boss 波前動態改建陣容。
  4. **戰術指揮（整合主代理主動技能）**：全場傷害／全場減速技能冷卻 `-10% / -18% / -25%`、金幣花費 `-10% / -15% / -20%`。
- **免費可切換的塔種專精（Perks，解鎖該塔 3 次升級後開放，二選一免費切換）**：
  - 例如 `archer` 在「遠距燃燒（射程 +10%）」與「破盾齊射（對 `shield` 1.6x）」間切換；`guard` 在「重盾堅守（步兵血量 +20%）」與「急行增援（重生快 20%）」間切換。讓玩家針對特定世界規則調配 build，而非堆高純傷害。

### 4.4 動態難度 `G.press` 與戰役經濟的衝突處理

現行 `endWave()` 依漏怪數調整 `G.press`（主代理分支上限提高到 3，現行見 `src/62-game.js:49-53`）。在 25 關戰役中，若 `G.press` 浮動過大，會讓「固定星等評級」與「Stage 1→5 難度曲線」失真。**建議**：
- **Campaign 模式**：`G.press` 夾在 `0.9..1.3` 的窄帶內（使用者決定）。現有平衡是在 press 會浮動的前提下量測的，完全鎖在 1.0 前期會偏簡單；窄帶保留少量自適應，星等評級仍大致公平。
- **Endless 與 Demo 模式**：保留完整動態 `G.press (0.6..3.0)`，讓高波次與自動展示有張力。

---

## 5. 分階段路線圖（垂直切片）

各切片按「低風險 → 高風險、小變動 → 大重構」排序，每片皆可獨立建置（`python3 tools/build.py`）並透過行為指紋、`tools/sim.mjs` 批次 AI 模擬與 `tools/cdp.js` 截圖驗收。

| 切片 | 目標與交付物 | 涉及檔案 | 驗證方式 | 風險／架構變動 |
| --- | --- | --- | --- | --- |
| **S1a. 最小可玩的關卡進度** | 導入 `G.world`/`G.stage`、`biomeFor(G.world)`、每關固定 seed、HUD 顯示 `W1-3`；`cinderwatch.save.v1` 只存解鎖進度；玩家失敗後重打同一關，AI 展示模式維持現行無限循環。 |
| **S1b. 選關、星等與模式** | 選關抽屜、星等、`G.mode`（demo／campaign／endless）、AI 協助場標記、Campaign 的 press 窄帶。 | `src/29-biome.js`, `src/60-towers.js`, `src/62-game.js`, `src/72-ui.js`, `src/85-present.js`, `src/90-main.js`, `tools/sim.mjs`, `README.md` | 1) 預設 demo 跑既有 5 組 `sim.mjs` 基準指紋不變；2) `cdp.js` 測重載存檔、失敗手動重試與 AI 自動續跑；3) `MOBILE=1 DPR=3` 直／橫向選關 UI 截圖。 | 風險：**低**<br>架構變動：**小** |
| **S2. 單路地圖參數化（Stage 1–2 曲線）** | `genLayout(seed, spec)` 支援路長、塔位數（8–11）、塔位分佈偏重與特殊修飾塔位標記。 | `src/30-layout.js`, `src/31-terrain.js`, `src/62-game.js`, `tools/sim.mjs` | 1) Node 批次跑 50 seed 驗證 `genLayout` 100% 有限次收斂；2) `sim.mjs` 量測 AI 在 Stage 1 vs Stage 2 勝率與平均漏怪呈現階梯；3) `cdp.js` 截圖確認塔位不壓路／溪流。 | 風險：**中**<br>架構變動：**中** |
| **S3. 新 `TRAITS` 與 5 世界專屬怪物** | 在 `TRAITS` 尾端新增 6 個 trait（含 `G.zones`）與 10 種複用 `KIT` 的新怪，同步校準 `PartBatch` cap。 | `src/50-rig.js`, `src/51-bestiary.js`, `src/61-monsters.js`, `src/62-game.js`, `src/80-audio.js`, `src/85-present.js`, `README.md` | 1) 既有 5 組基準指紋確認未意外漂移（新 trait 放尾端、舊波次無新怪）；2) 擴充 `sim.mjs --ext` 涵蓋全 37 種怪與新 trait；3) `cdp.js` 截圖確認新怪視覺辨識與 `fps=1` draw call 未增。 | 風險：**中**<br>架構變動：**中** |
| **S4. 五世界環境／天氣規則與 Boss 強化** | 落地 5 世界決定性環境規則（墓地裂口、暴風雪與篝火暖圈、潮濕電跳／泥淖、熔岩過熱位、沙塵暴與綠洲）及 Stage 5 Boss 強化。 | `src/29-biome.js`, `src/31-terrain.js`, `src/60-towers.js`, `src/61-monsters.js`, `src/62-game.js`, `src/72-ui.js`, `src/85-present.js` | 1) `sim.mjs` 同 seed 重跑兩次驗證環境事件逐位元決定性；2) `cdp.js` 拍 5 biome（含暴風雪／沙暴進行中＋`k=4`/`k=5` Boss 截圖）；3) 批次模擬確認環境規則確實改變最佳塔配比。 | 風險：**中**<br>架構變動：**中** |
| **S5. 多路徑與多入口架構（Stage 3–5）** | **S5a**：引入 `B.paths[]`、`B.caves[]`、`B.bridges[]`、`m.pi`、`B.mreg` `'paths'`、重寫 `pathAt`/`pathNear`/`aura`/`footmanThink`/`padCoverage`/`aiThink`（單路行為等價重構）。<br>**S5b**：菱形岔路（Stage 3）與交會口石板去重。<br>**S5c**：雙入口（Stage 4–5）、多橋與雙線波次排程。 | `src/30-layout.js`, `src/31-terrain.js`, `src/32-props.js`, `src/60-towers.js`, `src/61-monsters.js`, `src/62-game.js`, `src/66-tower-guard.js`, `src/85-present.js`, `tools/sim.mjs` | 1) **S5a 硬門檻**：原有 5 組 `sim.mjs` 指紋必須 100% 相同；2) S5b/c 跑 50 seed × 偶／奇板（`board=0/1`）驗證 `mirrorBoard` 零例外、佈局成功率 100%；3) `sim.mjs` 跑完整 25 關 AI 勝率曲線；4) `cdp.js` 截圖檢查交會口、雙洞口、雙橋與 crumble 動畫。 | 風險：**最高**<br>架構變動：**最大** |
| **S6. 新增 2 座解鎖塔（`brazier`、`ballista`）** | 新增 `67-tower-brazier.js`、`68-tower-ballista.js`（含 4 階模型與 AI 權重）、點陣圖示與世界解鎖條件。 | `src/67-tower-brazier.js`, `src/68-tower-ballista.js`, `src/70-pixelfont.js`, `src/72-ui.js`, `src/85-present.js`, `src/62-game.js`, `README.md` | 1) `sim.mjs --ext` 與雙線測試驗證光環、破隱、跨路狙擊；2) `cdp.js` 測 360px / 390px 手機直向 6 塔選單排版；3) `fps=1` 檢查光源池與陰影正常。 | 風險：**中**<br>架構變動：**小** |
| **S7. 餘燼鍛造、塔種專精與 Ascended 平衡（延後，見 4.3 節）** | 實作餘燼結算、4 項永久升級與二選一專精 UI、接通主代理戰術技能減耗／減 CD、解鎖 W5-5 後 Ascended Loop。 | `src/60-towers.js`, `src/62-game.js`, `src/72-ui.js`, `src/90-main.js`, `tools/sim.mjs`, `README.md` | 1) `sim.mjs` 批次對照「0 升級」vs「滿升級」25 關 AI 勝率與剩餘生命（驗證 0 升級不死鎖、滿升級不崩壞）；2) `cdp.js` 測升級存檔跨頁保留。 | 風險：**中高（數值平衡）**<br>架構變動：**小** |

> **風險熱點提示**：**S5（多路徑／多入口）** 是整套方案架構變動最大、風險最高的項目，尤其集中在 `tryRoad`/`tryStream` 收斂率、岔路匯合口幾何去重、`mirrorBoard` 鏡像正確性、以及 `aiThink` 在雙線下的決策品質。刻意將 S5 拆成 `S5a → S5b → S5c`，且放在 S1–S4 之後，讓前面四個切片先建立起完整的 5 世界玩法與測試基線，再安全切入多路徑重構。

---

## 6. 技術限制與上限稽核

| 限制類別 | 現行數值／規則 | 本方案的撞限風險 | 具體控管對策 |
| --- | --- | --- | --- |
| **單一 HTML 與零外部資源** | 現行 `index.html` = `1,123,829` bytes（`src/*.js` 約 350 KB，`three.module.min.js` 約 770 KB）；`tools/build.py:25,34` 禁用 `</script`；`file://` 可直接開啟。 | 無硬撞限。預估全部 7 個切片新增約 65–85 KB JS，成品約 1.2 MB。 | 零外部圖片／音訊／JSON 檔；所有新塔與 UI 圖示以 `Soup` 與 `PX` 程式生成；新檔案編號遵守載入順序並事先 `rg` 檢查符號衝突。 |
| **決定性（`rnd` vs `vrnd`）** | `src/00-util.js:24-28` 分流；模擬層禁呼叫 `vrnd`；`crumble`/`rise` 用戰場獨立 RNG（`src/62-game.js:166,174`）。 | **中高風險**：(1) 新 trait 插入順序可能位移既有 `summon` 的 `rnd`；(2) 環境天氣事件若與表現層耦合會導致 Node／瀏覽器分歧；(3) `localStorage` 讀取若混入模擬層會破壞 `sim.mjs`。 | (1) 新 trait 嚴格放 `TRAITS` 尾端；(2) 暴風雪／沙暴／噴口全部以 `G.t` 決定性公式在模擬層推進並透過 `emit` 通知表現層；(3) `meta` 升級改由 `simInit` 參數顯式注入。 |
| **場上怪物上限** | 生成 `84`（`src/62-game.js:61`）、分裂 `90`（`src/61-monsters.js:36`）、召喚 `78`（`src/61-monsters.js:48`）。 | **高風險**：雙入口（S5）＋ 蟲潮世界（Mirefen）＋ `anubis`/`queen` 召喚極易撞到 78/84 上限，造成單一入口靜默停止出怪。 | 維持上限保護 `O(nu^2)` 碰撞效能；雙入口波次採**兩口輪流取怪**並提高單怪品質、降低純雜魚數；`revive` 僅給中高價菁英怪，單波 ≤ 6 隻。 |
| **`PartBatch` cap 與 draw call** | `golem: 8`、`garg: 24`、`wolf: 28`、`wraith: 30`、`hood/robe/staff/wraps: 12`（`src/51-bestiary.js:22-115`）；`marker: 14`（`src/90-main.js:112`）；`arrow: 120`（`src/50-rig.js:149`）。 | **中風險**：10 種新怪複用既有 `KIT` 會使共用批次在同屏尖峰溢位而靜默不畫。 | 不新增怪物 `InstancedMesh`（守住 draw call），僅上調共用批次 cap：`golem 8→14`、`wolf 28→40`、`garg 24→36`、`wraith 30→42`、`hood/robe/staff/wraps 12→24`、`arrow 120→160`（供 `ballista` 放大複用）。 |
| **固定光源池** | `LT.towers: 12`、`LT.spots: 3`、`LT.flashes: 4`、`LT.torches: 5`、`LT.env: 3`（`src/40-fx.js:16-24`）；shader 迴圈寫死 12 光源（`src/40-fx.js:113,120`、`src/41-weather.js:16,30`）。 | **硬上限**：執行期絕不可新增 THREE Light；超過 12 座塔會越界 `LT.towers[idx]`。 | 嚴格維持全關卡 **塔位總數 ≤ 11**（含雙入口關卡）；新塔 `brazier`/`ballista` 沿用 `LT.towers[t.idx]`；環境裂口／噴口僅共用 `LT.env`（≤ 3）或改用自發光與 `FX.add` 光暈。 |
| **特效與焦痕上限** | `FX.parts: 1700`、`FX.smokes: 640`、`DEB: 520`、`FX.add: 2600`、`FX.alpha: 700`、`FX.segs: 600`、`FX.decals: 40`（`src/40-fx.js:288-296`、`src/50-rig.js:250`）。 | **中風險**：`hazard` 毒池／熔岩足跡若使用 `FX.decals` 會瞬間洗爆 40 槽上限；主代理全場傷害技能同時打 60+ 怪可能瞬爆 `FX.parts`。 | `G.zones` 上限 16，視覺一律用 `FX.timed` 地面圓環＋節流煙粒，不佔 `FX.decals`；全場戰術技能採集中特效＋節流擊中火花。 |

---

## 7. 已決定的問題（2026-11-29，使用者拍板）

| # | 問題 | 決定 | 理由 |
| --- | --- | --- | --- |
| 1 | 戰役模式的 `G.press` | Campaign 夾在 `0.9..1.3`；Endless 與 Demo 保留 `0.6..3.0` | 現有平衡在 press 浮動下量測，完全鎖死前期偏簡單 |
| 2 | 關卡 seed | 25 關各用固定 seed；選關面板另提供隨機；Endless 全隨機 | 失敗重打同地形，方便調整佈陣 |
| 3 | 跨關卡成長 | 先不做永久數值升級；只保留關卡解鎖，新塔解鎖隨 S6 | 每多一種成長機制，25 關平衡就多一個變數；之後再加不影響架構 |
| 4 | 每關波數 | Stage 1–4 五波、Stage 5 六波 | 單關 3–5 分鐘 |
| 5 | 開頁入口 | 維持無主選單、AI 直接開打 | 保留招牌第一印象 |
| 6 | 新塔 | 保留 4 塔第 3 次升級，S6 再加 `brazier`、`ballista` | 排在路線圖最後 |

### 執行分工

- S1a、S1b、S2 牽涉 `62-game.js`、`30-layout.js` 與 UI，由主代理實作。
- S3（新 trait 與新怪）幾乎只動 `61-monsters.js` 與 `85-present.js`，可在 S1 進行時派 agent 平行做。
- S5 先做單路行為等價的 S5a，三組核心指紋必須完全不變，再進入岔路與雙入口。

## 8. 決定變更與 S1a 實作紀錄（2026-11-29）

### 8.1 推翻第 7 節第 5 項：改為起始頁

使用者在對齊 S1a 時改變決定：開頁不再由 AI 直接開打，改為起始頁，內容是一段專門的開場動畫（戰場升起、烽火點燃、鏡頭環繞）加上 `Start`／`Options`。選項有音效、AI 輔助、難度（easy／normal／hard）與模式（Campaign／Endless）。帶任何對戰 hash flag（`seed`、`ff`、`mode` …）時略過起始頁，所以測試工具與行為指紋不受影響。原決定見第 7 節表格第 5 列。

### 8.2 S1a 實際範圍與對第 1、5 節的修正

- **模式**：只有 `campaign` 與 `endless` 兩種，沒有 `demo`。原本的 AI 展示等同「endless＋AI 輔助」。1.5 節的三模式設計與 Demo 不解鎖規則不採用；AI 輔助下通關照樣解鎖。
- **起點與推進**：戰役從隨機一個未完成的世界開始，起始關卡是存檔中該世界的解鎖關。一個世界打完後，接著從 `w+1` 起循環，找第一個未完成的世界。
- **難度等級**：`G.level = 5 × 已完成世界數 + stage`，取代 1.2 節的 `world × 5 + stage`。因為起始世界是隨機的，照原公式抽到 W4 的新玩家第一關就是 level 15。
- **press 區間**（第 7 節第 1 項加上難度）：campaign easy／normal／hard 為 0.7–1.0／0.9–1.3／1.2–1.8，endless 為 0.6–2／0.6–3／1–3；endless normal 與舊版逐位元相同。
- **固定 seed**：`101 + 37 × (world × 5 + stage)`，奇數 stage 鏡像。
- **存檔**：`cinderwatch.save.v1` = `{ v, unlocked[5], cleared[5], opts: { ai, diff, mode } }`，只在 `stageClear` 時與改選項時寫入。1.3 節的星等、餘燼、升級欄位延後。
- **失敗**：campaign 在 4.4 s 後自動重打同一關；1.4 節的結算面板延後到 S1b。
- **每關波數**：仍為 5 波，第 7 節第 4 項的 Stage 5 六波延到 S2。

### 8.3 S1b 實作紀錄（2026-11-29）

- 選關不做頂部抽屜，改為起始頁的 Stages 頁：campaign 模式按 Start 後進入，顯示已解鎖關卡、最佳星等與 Random；失敗面板也能回到這一頁。
- 星等照 1.3 節（1／生命 ≥ 12 為 2／無漏怪為 3）。1.5 節「AI 協助場不計星等」改為**扣一星**（最高 2 星），解鎖照常。AI 在該場蓋塔、升級或施放技能即算協助。
- 失敗：玩家指揮時停在結算面板（Retry／Stages），AI 指揮時維持 4.4 s 自動重打；1.4 節的餘燼補償不做。


## 9. S5 多路徑設計定案（2026-11-29）

本節以第 2 節為基礎，依 S2–S4b 合併後的程式碼重新盤點，並記錄使用者對 S5 的決定。與第 2 節衝突時以本節為準。

### 9.1 使用者決定

| # | 問題 | 決定 |
| --- | --- | --- |
| 1 | 各關拓撲 | 照 2.1 節：第 1–2 關單路；第 3 關菱形岔路（一洞分兩支、城門前匯合）；第 4 關雙入口晚匯合；第 5 關雙入口（主洞＋側洞）加 boss。endless 維持單路。 |
| 2 | 岔路選擇 | **每批輪流**：同一波內的出怪批次依序交替走短支與長支，不看怪物類型、不看塔火力。 |
| 3 | 雙入口分配 | **主洞為主、側洞插花**：約 2/3 批次從主洞、1/3 從側洞；每波第一批固定從主洞；boss 從主洞。 |
| 4 | 側洞位置 | **另一面山壁**：主洞在 −x 山壁，側洞在 −z 山壁（城堡那面）的西端，即 2.1 節方案 B。 |

### 9.2 分配規則（決定性、不消耗 `rnd`）

- 路線在**生成時**決定，存在 `m.pi`，之後不再改變。分配用批次序號，不呼叫 `rnd`，所以不會位移其他 gameplay 亂數。
- 岔路關：`buildWave` 產生的 queue 每個批次帶 `pi = 批次序號 % 2`（0 = 長支、1 = 短支）。
- 雙入口關：`pi` 依批次序號套用固定樣式 `[0, 0, 1]` 循環（主、主、側），第一批必為 0；boss 與 boss 波 trickle 走 0。
- 子怪繼承：split、summon、hazard 留下的區域、復活一律沿用母體的 `m.pi`。古墓裂口（Ashen）從 `pi` 依序輪替的路線中段冒出。
- 飛怪沿自己路線的 `ax/az` 飛，從該路線的洞穴出發。

### 9.3 S2–S4b 之後新增的單路假設（第 2.2 節以外）

| 位置 | 單路假設 | S5a 處理 |
| --- | --- | --- |
| `62-env.js` `envBegin` | `G.env.road` 是一條 `Uint8Array(B.n)`，以 `B.px/pz` 標冰面與泥淖 | 改為每條路線一條 `road[pi]`；`envRoad(s, pi)` |
| `62-env.js` 古墓裂口 | `s0 = B.L * (.45..65)` | 依 9.2 輪替路線，`s0` 用該路線長度 |
| `86-env-fx.js` | 泥淖煙霧與地面染色以 `B.px/pz/tx/tz[i]` 取樣 | 遍歷每條路線的非共用段（`drawFrom..drawTo`） |
| `62-game.js` 開場骷髏、`wave` 事件 | `B.cave.s`、`B.cave.x/z` | 開場骷髏走主洞；`wave` 事件帶各洞位置，表現層在兩洞各播號角／標記 |
| `62-game.js` `padCoverage`、AI `rel` | 只掃 `B.px/pz`、`pad.s / B.L` | 照 2.4 節第 4 項 |
| `62-game.js` `aiSpell` | `m.prog > .6`、`boss.prog > .45` | 改用統一進度（見 9.4），閾值不變 |
| `61-monsters.js` S4b `sweep`／`stompStorm`、S3 `charge` 擊退 | 以 `pathAt(B, m.s)` 換算擊退方向 | 帶 `m.pi` |
| `60-towers.js` `aimPoint` | `pathAt(B, s2)`、`B.L` | 帶 `m.pi`，終點用該路線 `L` |

### 9.4 S5a：單路行為等價重構

目標是把資料結構換成多路線，但單路戰場的行為逐位元不變。

- `B.paths = [route0]`，`route0` 的欄位與現行頂層同構（`n, L, px, pz, py, tx, tz, ax, az, drawFrom, drawTo, caveIdx`）。頂層 `B.px`…`B.L`、`B.cave` 保留為 `B.paths[0]`／`B.caves[0]` 的別名，讓尚未改到的程式不壞；別名不可被 `mirrorBoard` 重複交換（用 non-enumerable getter）。
- `pathAt(B, s, out, pi = 0)`、`pathNear(B, x, z, s0, win, pi = 0)`；`m.pi`、`f.pi`（步兵所屬 pad 的最近路線）預設 0。
- 統一進度：`m.prog = 1 - (L[pi] - m.s) / B.maxL`。單路時 `B.maxL = L`，等於現行 `m.s / L`；飛怪維持 `× .98`。浮點運算順序要讓單路結果逐位元相同，做不到時保留單路分支。
- 跟車與換車道只比較同 `pi` 的單位；跨路線靠既有世界座標推擠分開。單路時條件恆真，行為不變。
- `B.mreg` 新增 `'paths'` 型別，`mirrorBoard` 的 fail-fast 掃描擴充到 `B.paths` 與 `B.caves`。
- **驗收門檻**：9 組指紋逐字相同；另外每個世界每一關跑 `node tools/sim.mjs 0 900 --mode=campaign --world=w --stage=s --trace`，25 份 trace 的 diff 為空（戰役不在指紋內，這是更強的等價檢查）；`s3-traits`、`s4-env`、`s4b-boss` 全數通過。

### 9.5 S5b：菱形岔路（第 3 關）

- **生成**：先用現行 `tryRoad` 產生長支（route0，`L ∈ 68..82`），在長支 15–30% 處取分岔點、70–85% 處取匯合點，再於兩點間生成往路的另一側彎出的短支，短支全長（洞穴到城門）`46..56`。兩支除分岔／匯合前後 3 格外，路面間距至少 6，讓中間能放塔位。
- **兩條路線**：route0 = 洞穴 → 長支 → 城門；route1 = 洞穴 → 短支 → 城門。共用的前段與尾段幾何重合；route1 只繪製 `[分岔, 匯合]` 之間（`drawFrom/drawTo`），分岔與匯合點各鋪一塊圓形石板廣場蓋住接縫。
- **塔位**：總數 9–10（上限 11 不變），匯合口附近保證 1–2 個能同時覆蓋兩支的位置；長支內側（兩支之間）至少 2 個。
- **溪流**：允許與兩支各交叉一次（總 1–2 處、間距 ≥ 5），每處建橋。
- **AI**：`aiThink` 加入路線均衡項（2.4 節第 4 項），以每條路線非共用段的火力計算。
- **可讀性**：開戰前的標題卡期間，沿兩條路線各跑一串光點預覽路徑；波次面板顯示下一批走哪一支（`Next: long road`／`short road`）。只在表現層。

### 9.6 S5c：雙入口（第 4、5 關）

- **側洞**：開在 −z 山壁西端（`x < kx − 7.5`，避開城堡佔地 `|x − kx| < 6.4`），`hAt` 與 `buildCave` 遍歷 `B.caves` 各自開槽、建洞口。
- **路線**：route0 = 主洞（−x）→ 城門；route1 = 側洞 → 在 route0 的 55–75% 處匯入 → 城門。第 4 關兩線長度 `52..70`；第 5 關主線 `60..76`、側線 `48..62`。
- **塔位**：8–9 個，兩線各至少 3 個，匯合口 1 個；第 5 關另放 1–2 個前線孤位（靠近某一洞口、覆蓋率高）。
- **出怪**：依 9.2 的 `[0, 0, 1]` 樣式；場上怪物上限（生成 84）不變，兩洞共用。波次面板預告下一批從哪個洞出，對應洞口在出怪前 2 秒亮起。
- **環境規則**：第 5 關全規則照常；古墓裂口與泥淖等以路線為單位計算。

### 9.7 順序與分工

1. 先合併進行中的 `fix/ground`，再做 S4 環境改版（第 1 關減弱版、更明顯、影響更大、Mirefen 漲潮）。環境改版寫的仍是單路程式，S5a 一併改成多路線。
2. S5a（跨檔案、範圍明確的等價重構）交給 agy；主代理用 25 份戰役 trace 與 9 組指紋審查。
3. S5b、S5c 依序進行，每一片完成後跑 50 seed × 偶／奇板的佈局收斂與 `mirrorBoard` 檢查、25 關 AI 量測（失血、重打、各路線漏怪數），並截圖檢查分岔／匯合口、雙洞口與 crumble 動畫。

### 9.8 主要風險

- **生成收斂**：岔路要同時滿足兩支長度、間距與塔位，重試次數可能暴增。S5b 驗收要回報最差重試次數與耗時，必要時放寬範圍。
- **共用段的跨路線單位**：不同 `pi` 的怪在共用段不互相跟車，只靠推擠分開，可能重疊或抖動。S5b 要截圖與量測共用段的擁擠度，必要時在共用段改用世界座標跟車。
- **AI 雙線決策**：若 AI 在岔路或雙入口關明顯失衡（某一支漏怪集中），先調均衡項權重，再考慮調塔位。
- **光源與上限**：塔位總數 ≤ 11、不新增光源；雙入口時洞口特效共用既有光源池。
