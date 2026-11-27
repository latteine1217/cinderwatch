// 戰鬥表現層：消化模擬事件佇列 EV，並負責角色、塔模型、特效、光源、音效與轉場動畫。
const EV_HANDLERS = {};
function drainEvents() {
  for (let i = 0; i < EV.length; i++) {
    const e = EV[i], fn = EV_HANDLERS[e.type];
    if (fn) fn(e);
  }
  EV.length = 0;
}
