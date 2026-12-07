// ============================================================
// modules/showcase.js — 无字电影级「纯代码圣诞树 + 扩展艺术 + 形态配置」全览大片
// - 远景深空背景代码流，前景纯粹干净无字幕
// - 照片、彩球、气球、礼盒与全部 8 位角色开场均隐藏，最后逐一优雅登场
// - 完整巡礼：四大核心主题 + 三大扩展艺术主题（极光幻梦/冰川银霜/赛博霓虹）
//   + 全部树体形态配置（螺旋/星座连线/银河星云/全息线框/字符代码）
//   + 28000 粒子三大立体变形（🌙 大月牙 / ♥ 玫瑰金大爱心 / ⭐ 大五角星）
// ============================================================
import * as THREE from "three";
import {
  applyTheme, updateVisualConfig, triggerStarBurst, triggerLakeRipple,
  setTreeGrowth, setTreeGrowthImmediate, setCinemaExposure, setCinemaExposureImmediate,
  setDecorReveal, setCodeSurge, setCrescentMorph, setStarMorph, setShowcaseTreeScale, explodeGiftBox,
} from "../main.js";
import {
  setPartyMode, triggerDominoWave, setCharactersVisible,
  addCharacterInstance, clearAllCharacters,
} from "./characters.js";
import { gesture, bus } from "../store.js";
import { audioEngine } from "./audio.js";

let playing = false;
let timers = [];
let growRaf = null;
let exitBtnEl = null;

function ensureExitBtn() {
  const host = document.getElementById("experience");
  if (!exitBtnEl && host) {
    exitBtnEl = document.createElement("button");
    exitBtnEl.className = "showcase-exit";
    exitBtnEl.type = "button";
    exitBtnEl.textContent = "✕ 退出动画";
    exitBtnEl.addEventListener("click", stopShowcase);
    host.appendChild(exitBtnEl);
  }
}

function schedule(ms, fn) {
  const id = setTimeout(() => {
    if (!playing) return;
    try { fn(); } catch (e) { console.error("[showcase]", e); }
  }, ms);
  timers.push(id);
}

export function isShowcasePlaying() {
  return playing;
}

export function stopShowcase() {
  if (!playing) return;
  playing = false;
  timers.forEach(clearTimeout);
  timers = [];
  if (growRaf) { cancelAnimationFrame(growRaf); growRaf = null; }

  document.getElementById("experience")?.classList.remove("is-showcase");
  setCinemaExposure(1.0);
  setTreeGrowth(1.0);
  setShowcaseTreeScale(1.0);
  setCrescentMorph(0);
  setStarMorph(0);
  setDecorReveal({ ornaments: 1, gifts: 1, balloons: 1, photos: 1 });
  setCodeSurge(0);
  setCharactersVisible(true);
  updateVisualConfig({ treeMode: "spiral", scatterMode: "nebula" });

  gesture.handPresent = false;
  gesture.openness = 0;
  gesture.heart = false;
  gesture.showcaseHeart = false;
  gesture.spin = 0;
  gesture.spinActive = false;
  gesture.mode = "idle";
  setPartyMode(false);
  bus.emit("showcase:changed", false);
}

export function startShowcase() {
  if (playing) { stopShowcase(); return; }
  playing = true;
  timers = [];
  ensureExitBtn();
  document.getElementById("experience")?.classList.add("is-showcase");
  bus.emit("showcase:changed", true);

  // 0s：深邃暗夜净屏，照片/彩球/气球/礼盒/全部角色先隐藏，远景深空浮现柔和代码流
  setCinemaExposureImmediate(0.06);
  setDecorReveal({ ornaments: 0, gifts: 0, balloons: 0, photos: 0 });
  setCodeSurge(0.75);
  setCrescentMorph(0);
  setStarMorph(0);
  clearAllCharacters();
  setShowcaseTreeScale(1.24);
  setTreeGrowthImmediate(0.0);
  applyTheme("gold", false);
  updateVisualConfig({ treeMode: "spiral", scatterMode: "nebula" });

  gesture.handPresent = true;
  gesture.heart = false;
  gesture.showcaseHeart = false;
  gesture.openness = 0.92;
  gesture.spin = 0.22;
  gesture.spinActive = true;
  gesture.mode = "open";

  triggerLakeRipple(0, 0);
  setTimeout(() => { if (playing) setCinemaExposure(1.08); }, 350);

  // 1.8s - 14.3s（12.5 秒慢速优雅生长）：四周星尘汇聚 + 光笔沿螺旋线画就鎏金大圣诞树
  schedule(1800, () => {
    audioEngine.play("sparkle");
    const startMs = performance.now();
    const growDur = 12500;
    function stepGrow(nowMs) {
      if (!playing) return;
      const p = Math.min(1, (nowMs - startMs) / growDur);
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      setTreeGrowth(eased);
      gesture.openness = Math.max(0, 0.92 * (1 - Math.pow(p, 0.72)));
      if (p < 1) {
        growRaf = requestAnimationFrame(stepGrow);
      } else {
        growRaf = null;
        gesture.openness = 0;
        triggerStarBurst(new THREE.Vector3(0, 6.2, 0));
        triggerLakeRipple(0, 0);
        audioEngine.play("sparkle");
      }
    }
    growRaf = requestAnimationFrame(stepGrow);
  });

  // 15.2s：丝滑变色「冰蓝极光」+ 28000 粒子汇聚 🌙 立体大月牙！
  schedule(15200, () => {
    applyTheme("ice", false);
    setCrescentMorph(1.0);
    gesture.spin = 0.30;
    audioEngine.play("bell", 0.72);
  });

  // 20.0s：丝滑变色「粉梦星愿」+ 28000 粒子汇聚 ♥ 立体玫瑰金大爱心！
  schedule(20000, () => {
    setCrescentMorph(0.0);
    applyTheme("pink", false);
    gesture.showcaseHeart = true;
    gesture.spin = 0.34;
    triggerStarBurst(new THREE.Vector3(0, 1.8, 0));
    audioEngine.play("sparkle");
  });

  // 24.8s：丝滑变色「红宝石圣诞」+ 28000 粒子汇聚 ⭐ 立体大五角星！
  schedule(24800, () => {
    gesture.showcaseHeart = false;
    applyTheme("ruby", false);
    setStarMorph(1.0);
    gesture.spin = 0.32;
    triggerStarBurst(new THREE.Vector3(0, 2.2, 0));
    audioEngine.play("bell", 0.52);
  });

  // 29.6s：扩展艺术 ①「极光幻梦 (aurora)」+ 配置「星座连线 (constellation)」！
  schedule(29600, () => {
    setStarMorph(0.0);
    gesture.openness = 0.0;
    applyTheme("aurora", false);
    updateVisualConfig({ treeMode: "constellation", scatterMode: "galaxy" });
    gesture.spin = 0.28;
    triggerLakeRipple(0, 0);
    audioEngine.play("sparkle");
  });

  // 34.0s：扩展艺术 ②「冰川银霜 (silver)」+ 配置「银河星云 (galaxy)」！
  schedule(34000, () => {
    applyTheme("silver", false);
    updateVisualConfig({ treeMode: "galaxy", scatterMode: "galaxy" });
    gesture.spin = 0.30;
    audioEngine.play("bell", 0.65);
  });

  // 38.4s：扩展艺术 ③「赛博霓虹 (cyber)」+ 配置「全息线框 (wireframe)」！
  schedule(38400, () => {
    applyTheme("cyber", false);
    updateVisualConfig({ treeMode: "wireframe", scatterMode: "nebula" });
    setCodeSurge(0.95);
    gesture.spin = 0.34;
    triggerStarBurst(new THREE.Vector3(0, 4.5, 0));
  });

  // 41.8s：赛博霓虹 + 配置「字符代码 (ascii)」粒子树惊艳亮相！
  schedule(41800, () => {
    updateVisualConfig({ treeMode: "ascii", scatterMode: "nebula" });
    gesture.spin = 0.28;
  });

  // 45.2s：丝滑回归「法式香槟鎏金 + 经典螺旋树」+ 依次盛装点亮：彩球 -> 水滴珠光气球 -> 树上照片 -> 丝绒礼盒！
  schedule(45200, () => {
    setCodeSurge(0.25);
    applyTheme("gold", false);
    updateVisualConfig({ treeMode: "spiral", scatterMode: "nebula" });
    setDecorReveal({ ornaments: 1 });
  });
  schedule(46400, () => setDecorReveal({ balloons: 1 }));
  schedule(47600, () => setDecorReveal({ photos: 1 }));
  schedule(48600, () => setDecorReveal({ gifts: 1 }));

  // 49.4s - 54.4s：全部 8 位卡通伙伴逐一优雅登场（4 位树下 + 4 位挂树上）！
  schedule(49400, () => { addCharacterInstance("naiwa", { placement: "ground" }); triggerLakeRipple(0, 4.3); });
  schedule(50100, () => { addCharacterInstance("capylulu", { placement: "ground" }); triggerLakeRipple(2.9, 3.2); });
  schedule(50800, () => { addCharacterInstance("baitiao", { placement: "ground", position: [-2.8, 0, 3.3] }); });
  schedule(51500, () => { addCharacterInstance("chiikawa", { placement: "ground", position: [3.9, 0, 0.8] }); });
  schedule(52200, () => { addCharacterInstance("dafeiyu", { placement: "tree" }); });
  schedule(52900, () => { addCharacterInstance("daodungou", { placement: "tree" }); });
  schedule(53600, () => { addCharacterInstance("mochadandan", { placement: "tree" }); });
  schedule(54300, () => {
    addCharacterInstance("hajifeng", { placement: "tree" });
    setPartyMode(true);
    triggerDominoWave(null);
    explodeGiftBox(0);
  });
  schedule(55200, () => explodeGiftBox(1));
  schedule(56100, () => explodeGiftBox(2));

  // 60.0s：从容落幕，恢复全部交互控制
  schedule(60000, () => {
    stopShowcase();
  });
}
