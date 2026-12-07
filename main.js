// ============================================================
// main.js — Three.js 3D 粒子圣诞树核心引擎（增强版）
// 完整保留原项目 28000 GPU Shader 粒子、手势聚合/散开、照片挂饰、树顶心形灯
// 融合：四套核心主题 + 扩展主题、五种树体形态、实时颜色编辑、
//       极光穹顶、黑曜镜面湖涟漪、雪花、流星、玻璃球与礼盒装饰
// ============================================================
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { gesture, photos, bus, nextPhotoId } from "./store.js";
import { THEMES, createDefaultVisualState } from "./modules/themes.js";

console.log("✅ main.js loaded (3D 粒子数字艺术空间增强版)");

export let scene, camera, renderer, controls;
export let treeRoot;
export const TREE_H = 10.6;
export const TREE_BOTTOM = -5.0;
export const TREE_R = 3.85;

let booted = false;
let clock;
let treePoints, treeUniforms, treeReflectionPoints, treeReflectionUniforms;
let assembleCur = 0; // 开场 360° 星尘漩涡汇聚入场动画进度 (0 -> 1)
let assembleFinishedFired = false;
let ringGroup;
let heartGroup, heartLight, heartGlow, heartPointsMat, heartAura;
let photoObjects = [];

// 新增视觉层
let visualState = createDefaultVisualState("gold");
let skyDome, skyUniforms;
let iceMirror, iceUniforms;
let snowPoints, snowGeo;
let meteorGroup, meteors = [];
let ornamentGroup, giftGroup, balloonGroup, codeSurgeGroup, penHead;
let extraTreeGroup; // wireframe / ascii / constellation overlays
let burstPoints, burstData = null;
let decorReveal = { ornaments: 1, gifts: 1, balloons: 0, photos: 1 };
let photoRevealCur = 1;
let codeSurgeTarget = 0;
let codeSurgeCur = 0;
let crescentTarget = 0;
let starMorphTarget = 0;
let crescentCur = 0;
let starShapeCur = 0;
let cinemaExposureMult = 1.0;
let cinemaExposureTarget = 1.0;
let hemiLight, keyLight, rimLightA, rimLightB, coreLight;

const MAX_RIPPLES = 5;
const rippleCenters = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector2(0, 0));
const rippleTimes = new Float32Array([-99, -99, -99, -99, -99]);
let rippleWriteIdx = 0;

// 外部模块（如角色系统）的每帧更新钩子
const updateHooks = new Set();
export function registerUpdateHook(fn) {
  updateHooks.add(fn);
  return () => updateHooks.delete(fn);
}

const _v = new THREE.Vector3();
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);

/* ============================================================
   一、程序化贴图
   ============================================================ */
export function radialTexture(inner = "rgba(255,255,255,0.95)", mid = "rgba(180,220,255,0.35)", outer = "rgba(120,180,255,0)") {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.3, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeAsciiTexture(char, colorHex) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 64, 64);
  ctx.font = 'bold 42px "Consolas","JetBrains Mono",monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 12;
  ctx.fillStyle = colorHex;
  ctx.fillText(char, 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 带相框 + 标题的照片贴图；图片异步加载完成后刷新 */
function frameTexture(image, caption) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 640;
  const ctx = c.getContext("2d");
  const drawFrame = (drawn) => {
    ctx.clearRect(0, 0, 512, 640);
    const g = ctx.createLinearGradient(0, 0, 512, 640);
    g.addColorStop(0, "#f6ead0"); g.addColorStop(0.5, "#d9bd8c"); g.addColorStop(1, "#9a7742");
    ctx.fillStyle = g; roundRect(ctx, 6, 6, 500, 628, 16); ctx.fill();
    ctx.strokeStyle = "rgba(70,44,16,0.5)"; ctx.lineWidth = 3; roundRect(ctx, 14, 14, 484, 612, 12); ctx.stroke();
    ctx.fillStyle = "#0b1610"; roundRect(ctx, 30, 30, 452, 500, 6); ctx.fill();
    if (drawn) {
      ctx.save(); roundRect(ctx, 30, 30, 452, 500, 6); ctx.clip();
      drawCover(ctx, drawn, 30, 30, 452, 500); ctx.restore();
    } else {
      ctx.fillStyle = "rgba(255,225,170,0.12)";
      ctx.font = '64px "Apple Color Emoji","Segoe UI Emoji",serif';
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🎄", 256, 280);
    }
    ctx.fillStyle = "rgba(20,12,4,0.35)"; roundRect(ctx, 30, 546, 452, 62, 5); ctx.fill();
    ctx.fillStyle = "#fff3d4"; ctx.font = '500 27px "Songti SC","SimSun",serif';
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    let text = String(caption || "圣诞回忆");
    if (text.length > 12) text = text.slice(0, 11) + "…";
    ctx.fillText(text, 256, 578);
  };
  drawFrame(null);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (image) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => { drawFrame(img); tex.needsUpdate = true; };
    img.onerror = () => {};
    img.src = image;
  }
  return tex;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function drawCover(ctx, img, x, y, w, h) {
  const ir = img.width / img.height, br = w / h;
  let sw, sh, sx, sy;
  if (ir > br) { sh = img.height; sw = sh * br; sx = (img.width - sw) / 2; sy = 0; }
  else { sw = img.width; sh = sw / br; sx = 0; sy = (img.height - sh) / 2; }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/* ============================================================
   二、树的形态：18 层自然垂枝松针圣诞树 + 五种艺术形态 + 三种散开形态
   参考 NOEL 2026 多层垂枝松针架构，彻底告别光秃锥形/帽子轮廓
   ============================================================ */
const TREE_FOLIAGE_BOTTOM = TREE_BOTTOM + 0.85; // 底部留出修长优雅树干，精准复刻 NOEL 2026 黄金高径比 (~2.55)
const TREE_FOLIAGE_H = TREE_H - 0.85;
const GOLDEN_ANGLE = 2.399963229728653;

function treeEnvelopeR(t) {
  return TREE_R * Math.pow(Math.max(0, 1 - t), 0.92) * (1.0 + 0.09 * Math.sin(t * Math.PI));
}
function coneRadius(t) {
  // 分层锯齿松枝外轮廓：每层枝叶向外舒展微翘，呈现经典圣诞松树层叠感
  const tierWave = 0.85 + 0.19 * Math.pow(1.0 - ((t * 9.0) % 1.0), 0.72);
  return treeEnvelopeR(t) * tierWave;
}
function treePoint(t, angle, jitter = 0) {
  const r = coneRadius(t) + jitter;
  return { x: Math.cos(angle) * r, y: TREE_FOLIAGE_BOTTOM + t * TREE_FOLIAGE_H, z: Math.sin(angle) * r };
}

function scatterPoint(mode = "nebula", i = 0, total = 28000) {
  if (mode === "galaxy") {
    const arm = i % 3;
    const dist = Math.pow(Math.random(), 0.72) * 12.5 + 0.8;
    const angle = dist * 0.65 + arm * ((Math.PI * 2) / 3) + rand(-0.45, 0.45);
    const y = (Math.random() - 0.5) * (2.6 * Math.exp(-dist * 0.14) + 0.5);
    return { x: Math.cos(angle) * dist, y, z: Math.sin(angle) * dist };
  }
  if (mode === "heart") {
    const t = Math.random() * Math.PI * 2;
    const fill = Math.pow(Math.random(), 0.45);
    const hx = 16 * Math.pow(Math.sin(t), 3) * 0.46 * fill;
    const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.46 * fill + 0.6;
    const hz = (Math.random() - 0.5) * 3.4 * (1 - fill * 0.45);
    return { x: hx + rand(-0.18, 0.18), y: hy + rand(-0.18, 0.18), z: hz };
  }
  if (mode === "crescent") {
    // 立体星光小月牙 + 环绕伴星（85% 构成优雅弯月，15% 构成环绕星尘）
    if (Math.random() < 0.85) {
      const a = rand(-Math.PI * 0.68, Math.PI * 0.68);
      const R = 4.9;
      const thickness = (1.0 - Math.abs(a) / (Math.PI * 0.72)) * 1.45;
      const rOff = rand(-thickness * 0.5, thickness * 0.5);
      const x = Math.cos(a) * (R + rOff) - 1.2;
      const y = Math.sin(a) * (R + rOff) + 0.4;
      const z = (Math.random() - 0.5) * (0.95 * (1.0 - Math.abs(a) / (Math.PI * 0.8)) + 0.2);
      return { x, y, z };
    }
    const sa = rand(0, Math.PI * 2);
    const sr = rand(5.2, 8.2);
    return { x: Math.cos(sa) * sr, y: Math.sin(sa) * sr * 0.7 + 0.4, z: rand(-2.2, 2.2) };
  }
  if (mode === "star") {
    // 立体 3D 发光五角星（双面棱锥星芒）
    const spike = i % 5;
    const baseAngle = (spike / 5) * Math.PI * 2 + Math.PI / 2;
    const nextAngle = ((spike + 0.5) / 5) * Math.PI * 2 + Math.PI / 2;
    const prevAngle = ((spike - 0.5) / 5) * Math.PI * 2 + Math.PI / 2;
    const outerR = 5.8, innerR = 2.4;
    const side = Math.random() < 0.5 ? nextAngle : prevAngle;
    const u = Math.random(), v = Math.random();
    const s = u + v > 1 ? 1 - u : u;
    const t = u + v > 1 ? 1 - v : v;
    const ox = Math.cos(baseAngle) * outerR, oy = Math.sin(baseAngle) * outerR;
    const ix = Math.cos(side) * innerR, iy = Math.sin(side) * innerR;
    const x = s * ox + t * ix;
    const y = s * oy + t * iy + 0.6;
    const zThickness = (1 - s - t * 0.5) * 1.45;
    const z = (Math.random() - 0.5) * Math.max(0.25, zThickness);
    return { x, y, z };
  }
  // default: nebula
  const u = Math.random(), v = Math.random();
  const theta = u * Math.PI * 2, phi = Math.acos(2 * v - 1);
  const r = rand(5.5, 12.5);
  return {
    x: Math.sin(phi) * Math.cos(theta) * r,
    y: Math.cos(phi) * r * 0.7 + rand(-1, 1),
    z: Math.sin(phi) * Math.sin(theta) * r,
  };
}

function computeTreePoint(mode, i, total) {
  if (mode === "galaxy") {
    const t = Math.pow(Math.random(), 0.78);
    const baseR = coneRadius(t);
    const arm = i % 2;
    const angle = t * 10.5 * Math.PI + arm * Math.PI + rand(-0.32, 0.32);
    const r = baseR * (0.72 + 0.42 * Math.random());
    return { x: Math.cos(angle) * r, y: TREE_BOTTOM + t * TREE_H + rand(-0.12, 0.12), z: Math.sin(angle) * r, t };
  }
  if (mode === "wireframe") {
    const t = Math.pow(Math.random(), 0.75);
    const edges = 8;
    const baseR = coneRadius(t);
    if (i % 3 === 0) {
      // Rib lines
      const rib = i % edges;
      const angle = (rib / edges) * Math.PI * 2;
      return { x: Math.cos(angle) * baseR, y: TREE_BOTTOM + t * TREE_H, z: Math.sin(angle) * baseR, t };
    }
    const tiers = 10;
    const tier = Math.floor(t * tiers) / (tiers - 1);
    const lt = clamp(tier);
    const a = Math.random() * Math.PI * 2;
    const r = coneRadius(lt);
    return { x: Math.cos(a) * r, y: TREE_BOTTOM + lt * TREE_H, z: Math.sin(a) * r, t: lt };
  }
  if (mode === "constellation") {
    const t = Math.pow(Math.random(), 0.74);
    const baseR = coneRadius(t);
    const a = Math.random() * Math.PI * 2;
    const r = baseR * (0.85 + 0.25 * Math.random());
    return { x: Math.cos(a) * r, y: TREE_BOTTOM + t * TREE_H + rand(-0.08, 0.08), z: Math.sin(a) * r, t };
  }
  if (mode === "ascii") {
    const t = Math.pow(Math.random(), 0.75);
    const baseR = coneRadius(t);
    const a = Math.random() * Math.PI * 2;
    const r = baseR * (0.88 + 0.16 * Math.random());
    return { x: Math.cos(a) * r, y: TREE_BOTTOM + t * TREE_H, z: Math.sin(a) * r, t };
  }
  // 默认经典形态：18 层黄金角错落松枝 + 自然垂坠微翘枝尖 + 3 股垂弧灯带花环 + 立体树芯星光
  const rnd = Math.random();
  if (rnd < 0.74) {
    // ① 18 层真实垂枝松针簇（彻底塑造层层叠叠的饱满松树轮廓）
    const TIERS = 18;
    const tier = Math.floor(Math.pow(Math.random(), 0.76) * TIERS);
    const hNorm = tier / (TIERS - 1);
    const tierY = TREE_FOLIAGE_BOTTOM + hNorm * TREE_FOLIAGE_H;
    const maxTierR = Math.max(0.24, treeEnvelopeR(hNorm));
    const boughCount = Math.max(5, Math.round(13 - hNorm * 7.5));
    const bIdx = i % boughCount;
    const baseAngle = tier * GOLDEN_ANGLE + (bIdx / boughCount) * Math.PI * 2 + rand(-0.12, 0.12);
    const bLen = maxTierR * (0.88 + ((bIdx * 37 + tier * 19) % 100) / 420);
    const droopAmp = (0.46 + 0.24 * (1.0 - hNorm)) * (bLen / TREE_R);

    const f = 0.12 + 0.88 * Math.pow(Math.random(), 0.68); // 沿松枝从树干到枝尖的归一化位置
    const r = f * bLen;
    // 自然垂坠弧线 + 枝尖优雅微微上翘
    const yOff = -droopAmp * Math.sin(f * Math.PI * 0.84) + 0.15 * Math.pow(f, 3.0);
    const latSpread = (0.18 + 0.28 * (1.0 - hNorm * 0.45)) * Math.sin(f * Math.PI * 0.90 + 0.16);
    const a = baseAngle + rand(-1, 1) * (0.24 + 0.18 * (1.0 - f));
    const rr = r + rand(-0.14, 0.14);
    const px = Math.cos(a) * rr + rand(-latSpread, latSpread) * 0.42;
    const pz = Math.sin(a) * rr + rand(-latSpread, latSpread) * 0.42;
    const py = tierY + yOff + rand(-latSpread, latSpread) * 0.62;
    const tReal = clamp((py - TREE_FOLIAGE_BOTTOM) / TREE_FOLIAGE_H);
    return { x: px, y: py, z: pz, t: tReal };
  } else if (rnd < 0.90) {
    // ② 3 股法式垂弧花环灯带（如真实圣诞树绕枝垂挂的彩灯弧线）
    const strand = i % 3;
    const u = Math.pow(Math.random(), 0.84);
    const turns = 5.5;
    const angle = u * Math.PI * 2 * turns + strand * ((Math.PI * 2) / 3);
    const scallop = Math.sin(u * Math.PI * 2 * turns * 3.0) * 0.13;
    const r = treeEnvelopeR(u) * (1.01 + 0.05 * Math.sin(u * 24.0)) + rand(-0.08, 0.08);
    const py = TREE_FOLIAGE_BOTTOM + u * TREE_FOLIAGE_H + scallop + rand(-0.06, 0.06);
    return { x: Math.cos(angle) * r, y: py, z: Math.sin(angle) * r, t: u };
  } else if (rnd < 0.96) {
    // ③ 每层枝尖高亮星光小灯珠（强化圣诞松枝边缘轮廓）
    const TIERS = 18;
    const tier = i % TIERS;
    const hNorm = tier / (TIERS - 1);
    const tierY = TREE_FOLIAGE_BOTTOM + hNorm * TREE_FOLIAGE_H;
    const maxTierR = Math.max(0.26, treeEnvelopeR(hNorm));
    const boughCount = Math.max(5, Math.round(13 - hNorm * 7.5));
    const bIdx = Math.floor(Math.random() * boughCount);
    const baseAngle = tier * GOLDEN_ANGLE + (bIdx / boughCount) * Math.PI * 2;
    const droopAmp = (0.46 + 0.24 * (1.0 - hNorm)) * (maxTierR / TREE_R);
    const tipR = maxTierR * 1.03;
    const tipY = tierY - droopAmp * Math.sin(Math.PI * 0.84) + 0.15;
    return { x: Math.cos(baseAngle) * tipR, y: tipY + 0.04, z: Math.sin(baseAngle) * tipR, t: hNorm };
  }
  // ④ 温暖树芯体光粒子（增强立体饱满层次）
  const u = Math.random();
  const r = treeEnvelopeR(u) * Math.pow(Math.random(), 0.72) * 0.52;
  const a = Math.random() * Math.PI * 2;
  return { x: Math.cos(a) * r, y: TREE_FOLIAGE_BOTTOM + u * TREE_FOLIAGE_H, z: Math.sin(a) * r, t: u };
}

/* ============================================================
   三、发光粒子系统（28000 GPU Shader 粒子，完整保留）
   ============================================================ */
const PARTICLE_COUNT = 28000;
let treeHeightNorms = new Float32Array(PARTICLE_COUNT);

const VERT = `
  attribute vec3 aTree;
  attribute vec3 aScatter;
  attribute vec3 aHeart;
  attribute vec3 aCrescent;
  attribute vec3 aStar;
  attribute float aHeight;
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uSpread;
  uniform float uHeart;
  uniform float uCrescent;
  uniform float uStar;
  uniform float uGrowth;
  uniform float uAssemble;
  uniform float uReflectAlpha;
  uniform float uTime;
  uniform float uDpr;
  uniform float uFade;
  uniform float uGlow;
  uniform float uDensity;
  uniform vec3 uColPrimary;
  uniform vec3 uColSecondary;
  uniform vec3 uColHighlight;
  uniform vec3 uColStar;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float visibleMask = step(fract(aPhase * 13.37), uDensity);
    float growEdge = smoothstep(aHeight - 0.08, aHeight + 0.05, uGrowth);
    vec3 basePos = mix(aTree, aScatter, uSpread);
    vec3 pos = mix(basePos, aCrescent, uCrescent);
    pos = mix(pos, aStar, uStar);
    pos = mix(pos, aHeart, uHeart);
    float emerge = (1.0 - growEdge) * 2.8;
    pos.x += sin(aPhase * 3.0 + uTime * 0.6) * emerge;
    pos.z += cos(aPhase * 3.0 + uTime * 0.6) * emerge;

    // 360° 星穹漩涡汇聚入场动画（参考 NOEL 2026 开场粒子诞生特效）
    float genesisVis = 1.0;
    float genesisFlash = 0.0;
    if (uAssemble < 0.999) {
      float h1 = fract(sin(aPhase * 127.1 + aHeight * 31.7) * 43758.5453);
      float h2 = fract(sin(aPhase * 269.5 + aHeight * 183.3) * 28461.7123);
      float h3 = fract(sin(aPhase * 419.2 + aSize * 71.9) * 19384.3917);
      float delay = clamp(aHeight * 0.28 + h1 * 0.22, 0.0, 0.48);
      float prog = clamp((uAssemble - delay) / max(0.01, 1.0 - delay), 0.0, 1.0);
      float ease = 1.0 - pow(1.0 - prog, 3.6);
      float inv = 1.0 - ease;
      float az = h1 * 6.283185 + aPhase;
      float el = (h2 * 2.0 - 1.0) * 1.25;
      float rad = 14.0 + h3 * 18.0;
      vec3 startPos = vec3(cos(el) * cos(az), sin(el) * 0.82 + 0.18, cos(el) * sin(az)) * rad;
      float swirl = inv * inv * 4.0 * (h3 > 0.5 ? 1.0 : -1.0);
      float cs = cos(swirl), sn = sin(swirl);
      vec3 rel = mix(startPos, pos, ease);
      rel.xz = mat2(cs, -sn, sn, cs) * rel.xz;
      pos = rel;
      genesisVis = smoothstep(0.0, 0.14, prog);
      genesisFlash = exp(-pow((prog - 0.88) / 0.12, 2.0)) * 1.25 + inv * 0.48;
    }

    float w = uSpread * 0.52 + uHeart * 0.14 + uCrescent * 0.12 + uStar * 0.10;
    pos.x += sin(uTime * 0.65 + aPhase) * w;
    pos.y += cos(uTime * 0.52 + aPhase) * w;
    pos.z += sin(uTime * 0.58 + aPhase * 1.4) * w;

    float h = clamp(aHeight, 0.0, 1.0);
    vec3 gradCol = mix(uColPrimary, uColSecondary, smoothstep(0.0, 0.45, h));
    gradCol = mix(gradCol, uColHighlight, smoothstep(0.42, 0.88, h));
    gradCol = mix(gradCol, uColStar, smoothstep(0.86, 1.0, h));

    vec3 moonTint = mix(
      mix(vec3(1.0, 0.86, 0.42), vec3(0.72, 0.92, 1.0), 0.5 + 0.5 * sin(aPhase * 2.0 + uTime)),
      vec3(0.86, 0.74, 1.0),
      0.35 * (0.5 + 0.5 * cos(aPhase * 3.1 - uTime * 1.2))
    );
    vec3 starTint = mix(
      mix(vec3(1.0, 0.88, 0.36), vec3(1.0, 0.98, 0.88), 0.5 + 0.5 * sin(aPhase * 3.0 + uTime * 1.5)),
      vec3(0.68, 0.94, 1.0),
      0.32 * (0.5 + 0.5 * cos(aPhase * 2.7 + uTime))
    );
    vec3 heartTint = mix(vec3(1.0, 0.32, 0.58), vec3(1.0, 0.78, 0.88), 0.5 + 0.5 * sin(aPhase * 2.3 + uTime));
    vec3 finalCol = mix(gradCol, moonTint, uCrescent * 0.78);
    finalCol = mix(finalCol, starTint, uStar * 0.82);
    finalCol = mix(finalCol, heartTint, uHeart * 0.88);
    finalCol += mix(uColStar, vec3(1.0, 0.98, 0.94), 0.55) * genesisFlash * 0.85;
    vColor = finalCol * (uGlow * 0.92);
    float twinkle = 0.50 + 0.50 * sin(uTime * 2.4 + aPhase * 2.4);
    vAlpha = twinkle * uFade * uReflectAlpha * visibleMask * growEdge * genesisVis;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * uDpr * (88.0 / max(-mv.z, 0.1)) * (1.0 - 0.16 * uSpread + 0.14 * uHeart + 0.12 * uCrescent + 0.14 * uStar + genesisFlash * 0.32) * visibleMask * growEdge;
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAG = `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d2 = dot(uv, uv);
    if (d2 > 0.25) discard;
    float d = sqrt(d2);
    float core = smoothstep(0.20, 0.0, d);
    float halo = 1.0 - d * 2.0;
    halo = halo * halo;
    float glow = core * 0.92 + halo * 0.62;
    vec3 lit = mix(vColor, vec3(1.0), core * 0.45);
    gl_FragColor = vec4(lit, glow * clamp(vAlpha, 0.0, 1.0));
  }
`;

function computeParticleColor(t) {
  const cPrimary = new THREE.Color(visualState.primary);
  const cSecondary = new THREE.Color(visualState.secondary);
  const cHighlight = new THREE.Color(visualState.highlight);
  const cStar = new THREE.Color(visualState.star);
  const c = new THREE.Color();
  if (t < 0.35) c.copy(cPrimary).lerp(cSecondary, smoothstep(0, 0.35, t));
  else if (t < 0.72) c.copy(cSecondary).lerp(cHighlight, smoothstep(0.35, 0.72, t));
  else c.copy(cHighlight).lerp(cStar, smoothstep(0.72, 1, t));
  c.offsetHSL(rand(-0.012, 0.012), rand(-0.03, 0.03), rand(-0.04, 0.06));
  return c;
}

function buildTreeParticles() {
  const geo = new THREE.BufferGeometry();
  const tree = new Float32Array(PARTICLE_COUNT * 3);
  const scatter = new Float32Array(PARTICLE_COUNT * 3);
  const heart = new Float32Array(PARTICLE_COUNT * 3);
  const crescent = new Float32Array(PARTICLE_COUNT * 3);
  const starArr = new Float32Array(PARTICLE_COUNT * 3);
  const colors = new Float32Array(PARTICLE_COUNT * 3);
  const sizes = new Float32Array(PARTICLE_COUNT);
  const phases = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const tp = computeTreePoint(visualState.treeMode, i, PARTICLE_COUNT);
    const sc = scatterPoint(visualState.scatterMode, i, PARTICLE_COUNT);
    const ht = scatterPoint("heart", i, PARTICLE_COUNT);
    const cr = scatterPoint("crescent", i, PARTICLE_COUNT);
    const st = scatterPoint("star", i, PARTICLE_COUNT);
    tree[i * 3] = tp.x; tree[i * 3 + 1] = tp.y; tree[i * 3 + 2] = tp.z;
    scatter[i * 3] = sc.x; scatter[i * 3 + 1] = sc.y; scatter[i * 3 + 2] = sc.z;
    heart[i * 3] = ht.x; heart[i * 3 + 1] = ht.y; heart[i * 3 + 2] = ht.z;
    crescent[i * 3] = cr.x; crescent[i * 3 + 1] = cr.y; crescent[i * 3 + 2] = cr.z;
    starArr[i * 3] = st.x; starArr[i * 3 + 1] = st.y; starArr[i * 3 + 2] = st.z;
    const tn = tp.t ?? clamp((tp.y - TREE_BOTTOM) / TREE_H);
    treeHeightNorms[i] = tn;
    const c = computeParticleColor(tn);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    sizes[i] = Math.random() < 0.1 ? rand(2.3, 3.6) : rand(0.85, 1.85);
    phases[i] = rand(0, Math.PI * 2);
  }

  geo.setAttribute("position", new THREE.BufferAttribute(tree, 3));
  geo.setAttribute("aTree", new THREE.BufferAttribute(tree, 3));
  geo.setAttribute("aScatter", new THREE.BufferAttribute(scatter, 3));
  geo.setAttribute("aHeart", new THREE.BufferAttribute(heart, 3));
  geo.setAttribute("aCrescent", new THREE.BufferAttribute(crescent, 3));
  geo.setAttribute("aStar", new THREE.BufferAttribute(starArr, 3));
  geo.setAttribute("aHeight", new THREE.BufferAttribute(treeHeightNorms, 1));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  treeUniforms = {
    uSpread: { value: 0 },
    uHeart: { value: 0 },
    uCrescent: { value: 0 },
    uStar: { value: 0 },
    uGrowth: { value: 1.0 },
    uAssemble: { value: 0.0 },
    uReflectAlpha: { value: 1.0 },
    uTime: { value: 0 },
    uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uFade: { value: 1 },
    uGlow: { value: visualState.bloom },
    uDensity: { value: visualState.particleDensity },
    uColPrimary: { value: new THREE.Color(visualState.primary) },
    uColSecondary: { value: new THREE.Color(visualState.secondary) },
    uColHighlight: { value: new THREE.Color(visualState.highlight) },
    uColStar: { value: new THREE.Color(visualState.star) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: treeUniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  treePoints = new THREE.Points(geo, mat);
  treePoints.frustumCulled = false;
  treeRoot.add(treePoints);

  // 真实黑曜石冰湖镜面倒影：复用同一份 28000 粒子几何体倒置映射在湖面下方，1 次 DrawCall 呈现柔美星光水面倒影！
  treeReflectionUniforms = {
    ...treeUniforms,
    uReflectAlpha: { value: 0.30 },
  };
  const reflectMat = new THREE.ShaderMaterial({
    uniforms: treeReflectionUniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  treeReflectionPoints = new THREE.Points(geo, reflectMat);
  treeReflectionPoints.frustumCulled = false;
  treeReflectionPoints.scale.set(1.02, -0.68, 1.02);
  treeReflectionPoints.position.y = (TREE_BOTTOM - 0.18) * 1.68;
  treeRoot.add(treeReflectionPoints);

  // 高定双股流光丝带 + 暖金串灯珠（香槟金主丝带 + 珍珠白伴生丝带，精致法式复古质感）
  const ribbonPts = [];
  const ribbonPts2 = [];
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const angle = t * 5.5 * Math.PI * 2;
    const scallop = Math.sin(t * 5.5 * Math.PI * 6.0) * 0.12;
    const r = treeEnvelopeR(t) + 0.22;
    ribbonPts.push(new THREE.Vector3(Math.cos(angle) * r, TREE_FOLIAGE_BOTTOM + t * TREE_FOLIAGE_H + scallop, Math.sin(angle) * r));
    const a2 = angle + Math.PI;
    const r2 = treeEnvelopeR(t) + 0.30;
    ribbonPts2.push(new THREE.Vector3(Math.cos(a2) * r2, TREE_FOLIAGE_BOTTOM + t * TREE_FOLIAGE_H - scallop * 0.8, Math.sin(a2) * r2));
  }
  const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPts);
  const ribbonMesh = new THREE.Mesh(
    new THREE.TubeGeometry(ribbonCurve, 200, 0.024, 6, false),
    new THREE.MeshBasicMaterial({
      color: visualState.highlight,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ribbonMesh.name = "spiralRibbon";
  treeRoot.add(ribbonMesh);

  const ribbonMesh2 = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribbonPts2), 200, 0.013, 5, false),
    new THREE.MeshBasicMaterial({
      color: 0xfff4d6,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ribbonMesh2.name = "spiralRibbon2";
  treeRoot.add(ribbonMesh2);

  // 沿丝带镶嵌 96 颗温润香槟暖光 Fairy Lights 串灯珠
  const beadPos = new Float32Array(96 * 3);
  for (let i = 0; i < 96; i++) {
    const p = ribbonCurve.getPoint(i / 95);
    beadPos[i * 3] = p.x; beadPos[i * 3 + 1] = p.y; beadPos[i * 3 + 2] = p.z;
  }
  const beadGeo = new THREE.BufferGeometry();
  beadGeo.setAttribute("position", new THREE.BufferAttribute(beadPos, 3));
  const fairyBeads = new THREE.Points(beadGeo, new THREE.PointsMaterial({
    color: 0xffecc2,
    size: 0.36,
    map: radialTexture("rgba(255,253,242,1)", "rgba(255,220,140,0.55)", "rgba(255,195,90,0)"),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  fairyBeads.name = "fairyBeads";
  treeRoot.add(fairyBeads);

  // 螺旋生长光笔星核（演示从底向上画出圣诞树时的炽亮笔尖）
  penHead = new THREE.Group();
  const penSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture("rgba(255,255,255,1)", "rgba(255,230,150,0.65)", "rgba(255,200,100,0)"),
    transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  penSprite.scale.set(2.4, 2.4, 1);
  const penLight = new THREE.PointLight(0xfff0c2, 4.0, 14);
  penHead.add(penSprite, penLight);
  penHead.visible = false;
  treeRoot.add(penHead);

  // ============================================================
  // 实体松树骨架：雕塑木纹树干 + 香槟金底座环 + 18层 Instanced 松针叶簇 + 3道星轨光环
  // 仅增加 3 个轻量 DrawCall，零帧率损耗，让圣诞树拥有真正立体的松树轮廓！
  // ============================================================
  const pineGroup = new THREE.Group();
  pineGroup.name = "pineStructureGroup";

  // 1) 真实锥形木质树干（从冰湖底座稳稳立起，托起 18 层饱满松枝）
  const trunkH = TREE_H * 0.88;
  const trunkGeo = new THREE.CylinderGeometry(0.08, 0.44, trunkH, 14, 1);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    emissive: 0x1a0e06,
    emissiveIntensity: 0.35,
    roughness: 0.78,
    metalness: 0.16,
    transparent: true,
    opacity: 0.94,
  });
  const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
  trunkMesh.position.y = TREE_BOTTOM - 0.16 + trunkH * 0.5;
  trunkMesh.name = "pineTrunk";
  pineGroup.add(trunkMesh);

  // 2) 底座精致香槟金环（稳重高级的落地底座感）
  const baseCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.045, 10, 32),
    new THREE.MeshStandardMaterial({
      color: 0xe6c37a, emissive: 0x6b4d18, emissiveIntensity: 0.4,
      metalness: 0.88, roughness: 0.22, transparent: true, opacity: 0.88,
    })
  );
  baseCollar.rotation.x = Math.PI / 2;
  baseCollar.position.y = TREE_BOTTOM - 0.12;
  pineGroup.add(baseCollar);

  // 3) 18 层 3D 晶透松针叶簇（单次 InstancedMesh 绘制，捕捉边缘高光与垂枝层次）
  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.24, 0.32, 0.08, 0.95);
  frondShape.lineTo(0, 1.08);
  frondShape.lineTo(-0.08, 0.95);
  frondShape.quadraticCurveTo(-0.24, 0.32, 0, 0);
  const frondGeo = new THREE.ShapeGeometry(frondShape, 4);
  frondGeo.rotateX(Math.PI * 0.44);
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x1e5c45,
    emissive: new THREE.Color(visualState.primary),
    emissiveIntensity: 0.22,
    metalness: 0.35,
    roughness: 0.42,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.42,
  });
  const frondMatrices = [];
  const dummy = new THREE.Object3D();
  const TIERS_F = 16;
  for (let t = 0; t < TIERS_F; t++) {
    const hNorm = t / (TIERS_F - 1);
    const tierY = TREE_FOLIAGE_BOTTOM + hNorm * TREE_FOLIAGE_H;
    const maxR = Math.max(0.26, treeEnvelopeR(hNorm));
    const boughs = Math.max(5, Math.round(11 - hNorm * 6));
    for (let b = 0; b < boughs; b++) {
      const a = t * GOLDEN_ANGLE + (b / boughs) * Math.PI * 2;
      const bLen = maxR * 0.94;
      const droopAmp = (0.44 + 0.22 * (1.0 - hNorm)) * (bLen / TREE_R);
      const steps = Math.max(2, Math.round(4 * (1 - hNorm * 0.45)));
      for (let s = 1; s <= steps; s++) {
        const f = s / steps;
        const r = f * bLen * 0.86;
        const yOff = -droopAmp * Math.sin(f * Math.PI * 0.84) + 0.14 * Math.pow(f, 3.0);
        dummy.position.set(Math.cos(a) * r, tierY + yOff, Math.sin(a) * r);
        dummy.rotation.set(0.22 * (1 - f) - 0.14 * f, -a + Math.PI * 0.5, 0);
        const sc = (0.72 - hNorm * 0.34) * (0.65 + 0.45 * (1 - f * 0.35));
        dummy.scale.set(sc * 0.85, sc, sc);
        dummy.updateMatrix();
        frondMatrices.push(dummy.matrix.clone());
      }
    }
  }
  const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, frondMatrices.length);
  frondMatrices.forEach((m, idx) => frondInst.setMatrixAt(idx, m));
  frondInst.instanceMatrix.needsUpdate = true;
  frondInst.name = "pineFronds";
  pineGroup.add(frondInst);

  // 4) 3 道纤细香槟金星轨光环（参考 NOEL 2026 高级建筑几何美感）
  const ringSpecs = [
    { r: TREE_R * 1.12, y: TREE_BOTTOM + 0.32, rx: Math.PI / 2 + 0.16, rz: 0.18 },
    { r: TREE_R * 0.92, y: TREE_BOTTOM + 2.4, rx: Math.PI / 2 - 0.22, rz: -0.26 },
    { r: TREE_R * 0.64, y: TREE_BOTTOM + 5.2, rx: Math.PI / 2 + 0.19, rz: 0.24 },
  ];
  const ringMat = new THREE.MeshBasicMaterial({
    color: visualState.highlight,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  ringSpecs.forEach((rs, idx) => {
    const rm = new THREE.Mesh(new THREE.TorusGeometry(rs.r, 0.012, 6, 96), ringMat);
    rm.position.y = rs.y;
    rm.rotation.set(rs.rx, 0, rs.rz);
    rm.name = `orbitalRing_${idx}`;
    pineGroup.add(rm);
  });

  // 隐形树体点击音律代理锥体（点击树的任意高度层，奏响对应音高八音盒音符 + 绽放星光！）
  const hitProxy = new THREE.Mesh(
    new THREE.ConeGeometry(TREE_R * 1.04, TREE_FOLIAGE_H, 16, 1, false),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = TREE_FOLIAGE_BOTTOM + TREE_FOLIAGE_H * 0.5;
  hitProxy.name = "treeHitProxy";
  treeRoot.add(hitProxy);

  treeRoot.add(pineGroup);
}

function rebuildTreeGeometry(mode) {
  if (!treePoints) return;
  const attr = treePoints.geometry.getAttribute("aTree");
  const arr = attr.array;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const tp = computeTreePoint(mode, i, PARTICLE_COUNT);
    arr[i * 3] = tp.x; arr[i * 3 + 1] = tp.y; arr[i * 3 + 2] = tp.z;
    treeHeightNorms[i] = tp.t ?? clamp((tp.y - TREE_BOTTOM) / TREE_H);
  }
  attr.needsUpdate = true;
  rebuildExtraTreeOverlay(mode);
}

function rebuildScatterGeometry(mode) {
  if (!treePoints) return;
  const attr = treePoints.geometry.getAttribute("aScatter");
  const arr = attr.array;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const sc = scatterPoint(mode, i, PARTICLE_COUNT);
    arr[i * 3] = sc.x; arr[i * 3 + 1] = sc.y; arr[i * 3 + 2] = sc.z;
  }
  attr.needsUpdate = true;
}

function recolorTreeParticles() {
  if (!treePoints) return;
  const attr = treePoints.geometry.getAttribute("aColor");
  const arr = attr.array;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const c = computeParticleColor(treeHeightNorms[i]);
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  attr.needsUpdate = true;
}

/** 额外树体艺术形态层：几何线条 / ASCII 字符 / 星座连线 */
function rebuildExtraTreeOverlay(mode) {
  if (extraTreeGroup) {
    treeRoot.remove(extraTreeGroup);
    extraTreeGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    });
  }
  extraTreeGroup = new THREE.Group();
  treeRoot.add(extraTreeGroup);

  const lineCol = new THREE.Color(visualState.highlight);
  const secCol = new THREE.Color(visualState.secondary);

  if (mode === "wireframe") {
    const pts = [];
    const ribs = 10;
    const rings = 9;
    for (let r = 0; r < ribs; r++) {
      const a = (r / ribs) * Math.PI * 2;
      for (let s = 0; s < rings; s++) {
        const t0 = s / rings;
        const t1 = (s + 1) / rings;
        const p0 = treePoint(t0, a);
        const p1 = treePoint(t1, a);
        pts.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
        const aNext = ((r + 1) / ribs) * Math.PI * 2;
        const p2 = treePoint(t0, aNext);
        pts.push(p0.x, p0.y, p0.z, p2.x, p2.y, p2.z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: lineCol, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending });
    extraTreeGroup.add(new THREE.LineSegments(geo, mat));
  } else if (mode === "constellation") {
    const nodes = [];
    for (let i = 0; i < 68; i++) {
      const t = rand(0.05, 0.96);
      const a = rand(0, Math.PI * 2);
      const p = treePoint(t, a, rand(-0.15, 0.25));
      nodes.push(new THREE.Vector3(p.x, p.y, p.z));
    }
    const linePts = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        if (nodes[i].distanceTo(nodes[j]) < 2.15) {
          linePts.push(nodes[i].x, nodes[i].y, nodes[i].z, nodes[j].x, nodes[j].y, nodes[j].z);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(linePts, 3));
    extraTreeGroup.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      color: lineCol, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending,
    })));
    const starTex = radialTexture("rgba(255,255,255,1)", "rgba(255,255,255,0.45)", "rgba(255,255,255,0)");
    const nodePos = new Float32Array(nodes.length * 3);
    nodes.forEach((n, idx) => { nodePos[idx * 3] = n.x; nodePos[idx * 3 + 1] = n.y; nodePos[idx * 3 + 2] = n.z; });
    const nGeo = new THREE.BufferGeometry();
    nGeo.setAttribute("position", new THREE.BufferAttribute(nodePos, 3));
    extraTreeGroup.add(new THREE.Points(nGeo, new THREE.PointsMaterial({
      color: visualState.star, size: 0.45, map: starTex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
    })));
  } else if (mode === "ascii") {
    const glyphs = ["*", "+", "✦", "0", "1", "❄", "★", "·"];
    const textures = glyphs.map((g, idx) => makeAsciiTexture(g, idx % 2 === 0 ? visualState.highlight : visualState.primary));
    const count = 170;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const a = i * 2.39996;
      const p = treePoint(t, a, 0.14);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textures[i % textures.length],
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      sp.position.set(p.x, p.y, p.z);
      const sc = lerp(0.55, 0.28, t);
      sp.scale.set(sc, sc, 1);
      extraTreeGroup.add(sp);
    }
  }
}

/* ============================================================
   四、极光穹顶 & 黑曜镜面湖（参考 MochiTree GLSL）
   ============================================================ */
function buildAuroraDome() {
  const th = THEMES[visualState.themeId] || THEMES.gold;
  skyUniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color(th.skyTop) },
    uMidColor: { value: new THREE.Color(th.skyMid) },
    uAuroraA: { value: new THREE.Color(th.auroraA) },
    uAuroraB: { value: new THREE.Color(th.auroraB) },
    uAuroraC: { value: new THREE.Color(th.auroraC) },
    uBoost: { value: 0 },
  };
  skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(120, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uAuroraA;
        uniform vec3 uAuroraB;
        uniform vec3 uAuroraC;
        uniform float uBoost;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uMidColor, uTopColor, smoothstep(0.42, 0.95, h));

          float w1 = sin(dir.x * 3.8 + uTime * 0.25 + sin(dir.z * 2.9 + uTime * 0.14)) * 0.5 + 0.5;
          float w2 = sin(dir.x * 6.5 - uTime * 0.20 + dir.z * 3.5) * 0.5 + 0.5;
          float w3 = cos(dir.z * 5.0 + uTime * 0.18 - dir.x * 2.4) * 0.5 + 0.5;

          float band1 = smoothstep(0.02, 0.30, dir.y) * (1.0 - smoothstep(0.38, 0.82, dir.y));
          float band2 = smoothstep(0.12, 0.48, dir.y) * (1.0 - smoothstep(0.52, 0.90, dir.y));

          float curtain1 = pow(w1 * w2, 1.55) * band1 * (0.38 + uBoost * 0.52);
          float curtain2 = pow(w2 * w3, 1.85) * band2 * (0.26 + uBoost * 0.42);

          col += mix(uAuroraA, uAuroraB, w2) * curtain1 + mix(uAuroraB, uAuroraC, w3) * curtain2;
          float horizonGlow = exp(-pow(abs(dir.y - 0.02) * 6.0, 2.0)) * 0.12;
          col += mix(uAuroraA, uAuroraC, 0.5) * horizonGlow;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);
}

function buildMirrorLake() {
  const th = THEMES[visualState.themeId] || THEMES.gold;
  iceUniforms = {
    uTime: { value: 0 },
    uRippleCenters: { value: rippleCenters },
    uRippleTimes: { value: rippleTimes },
    uLakeGlowA: { value: new THREE.Color(th.lakeA) },
    uLakeGlowB: { value: new THREE.Color(th.lakeB) },
  };
  iceMirror = new THREE.Mesh(
    new THREE.CircleGeometry(36, 96),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: iceUniforms,
      vertexShader: `
        varying vec2 vWorldXZ;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec2 uRippleCenters[5];
        uniform float uRippleTimes[5];
        uniform vec3 uLakeGlowA;
        uniform vec3 uLakeGlowB;
        varying vec2 vWorldXZ;
        varying vec3 vWorldPos;
        void main() {
          float r = length(vWorldXZ);
          float edgeFade = 1.0 - smoothstep(14.0, 34.0, r);
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 3.0);

          vec3 baseCol = vec3(0.022, 0.030, 0.045);
          float angle = atan(vWorldXZ.y, vWorldXZ.x);
          float silk = sin(r * 10.0 - uTime * 0.35) * 0.5 + 0.5;
          float caustic = sin(angle * 6.0 + uTime * 0.3) * sin(r * 1.4 - uTime * 0.42) * 0.5 + 0.5;

          float centerPool = exp(-r * r * 0.035) * 0.24;
          float outerPool = exp(-r * r * 0.012) * (0.06 + 0.04 * silk) * caustic;

          vec3 ringSum = vec3(0.0);
          for (int i = 0; i < 5; i++) {
            float age = uTime - uRippleTimes[i];
            if (age > 0.0 && age < 4.8) {
              float d = length(vWorldXZ - uRippleCenters[i]);
              float radius = age * 2.8;
              float band = exp(-pow((d - radius) * 3.2, 2.0)) * (1.0 - age / 4.8);
              ringSum += mix(uLakeGlowA, uLakeGlowB, clamp(age * 0.28, 0.0, 1.0)) * band * 0.58;
            }
          }

          vec3 col = baseCol + uLakeGlowA * centerPool + uLakeGlowB * (outerPool + fresnel * 0.1) + ringSum;
          float alpha = (0.72 + fresnel * 0.16 + length(ringSum) * 0.35) * edgeFade;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
        }
      `,
    })
  );
  iceMirror.rotation.x = -Math.PI * 0.5;
  iceMirror.position.y = TREE_BOTTOM - 0.18;
  scene.add(iceMirror);
}

export function triggerLakeRipple(x = 0, z = 0) {
  if (!iceUniforms) return;
  rippleCenters[rippleWriteIdx].set(x, z);
  rippleTimes[rippleWriteIdx] = iceUniforms.uTime.value;
  rippleWriteIdx = (rippleWriteIdx + 1) % MAX_RIPPLES;
}

/* ============================================================
   五、雪花、流星、玻璃装饰球、礼盒与星光爆发
   ============================================================ */
function buildSnow() {
  const N = 1200;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rand(-22, 22);
    pos[i * 3 + 1] = rand(TREE_BOTTOM, 18);
    pos[i * 3 + 2] = rand(-22, 22);
    vel[i] = rand(0.6, 1.8);
  }
  snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  snowGeo.userData.vel = vel;
  snowPoints = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.22,
    map: radialTexture("rgba(255,255,255,0.95)", "rgba(220,240,255,0.4)", "rgba(255,255,255,0)"),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  scene.add(snowPoints);
}

function buildMeteors() {
  meteorGroup = new THREE.Group();
  scene.add(meteorGroup);
  for (let i = 0; i < 4; i++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -2.8, 1.3, 0], 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xfff6dd, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    meteorGroup.add(line);
    meteors.push({
      mesh: line,
      active: false,
      timer: rand(2, 9) + i * 3.5,
      age: 0,
      dur: 1.1,
      start: new THREE.Vector3(),
      vel: new THREE.Vector3(),
    });
  }
}

function updateMeteors(dt) {
  if (!meteorGroup || !meteorGroup.visible) return;
  for (const m of meteors) {
    if (!m.active) {
      m.timer -= dt;
      if (m.timer <= 0) {
        m.active = true;
        m.age = 0;
        m.dur = rand(0.8, 1.4);
        m.start.set(rand(-28, 22), rand(12, 24), rand(-38, -18));
        m.vel.set(rand(18, 28), rand(-9, -14), rand(-2, 4));
        m.mesh.position.copy(m.start);
      }
    } else {
      m.age += dt;
      const p = m.age / m.dur;
      if (p >= 1) {
        m.active = false;
        m.mesh.material.opacity = 0;
        m.timer = rand(3.5, 10);
      } else {
        m.mesh.position.addScaledVector(m.vel, dt);
        m.mesh.material.opacity = Math.sin(p * Math.PI) * 0.9;
      }
    }
  }
}

function buildGlassOrnamentsAndGifts() {
  ornamentGroup = new THREE.Group();
  const sphereGeo = new THREE.SphereGeometry(0.19, 20, 16);
  const capGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.06, 10);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf6d989, metalness: 0.92, roughness: 0.18 });
  const orbMatA = new THREE.MeshPhysicalMaterial({
    color: visualState.ornament,
    metalness: 0.25,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: visualState.primary,
    emissiveIntensity: 0.25,
  });
  const orbMatB = new THREE.MeshStandardMaterial({
    color: visualState.highlight,
    metalness: 0.88,
    roughness: 0.16,
    emissive: visualState.highlight,
    emissiveIntensity: 0.2,
  });
  ornamentGroup.userData = { orbMatA, orbMatB };

  // 树身精致挂饰：玻璃彩球 + 立体鎏金小月牙挂件 + 立体五角星挂件！
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 0.24, -Math.PI * 0.6, Math.PI * 0.6, false);
  moonShape.absarc(0.11, 0, 0.18, Math.PI * 0.45, -Math.PI * 0.45, true);
  const moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
  moonGeo.center();

  const starShape2D = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
    const rad = k % 2 === 0 ? 0.24 : 0.105;
    if (k === 0) starShape2D.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else starShape2D.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  starShape2D.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape2D, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
  starGeo.center();
  const charmPalette = [
    { c: 0xffe49e, e: 0xd9a84e }, // 香槟金
    { c: 0x83dfff, e: 0x2389c9 }, // 冰晶蓝
    { c: 0xf2b8d0, e: 0xc477a1 }, // 樱花粉
    { c: 0xfff7e6, e: 0xe6cfa3 }, // 珍珠白
    { c: 0xd6a8ff, e: 0x8b5cf6 }, // 丁香紫
    { c: 0x7cefd4, e: 0x2ec4b6 }, // 薄荷星翠
  ];
  const charmMats = charmPalette.map((p) => new THREE.MeshStandardMaterial({
    color: p.c, emissive: p.e, emissiveIntensity: 0.42, metalness: 0.88, roughness: 0.16,
  }));

  for (let i = 0; i < 48; i++) {
    const t = rand(0.1, 0.88);
    const a = i * 2.39996 + rand(-0.2, 0.2);
    const p = treePoint(t, a, 0.18);
    const holder = new THREE.Group();
    if (i % 3 === 0) {
      // 多彩立体发光小月牙
      const m = new THREE.Mesh(moonGeo, charmMats[i % charmMats.length]);
      m.rotation.y = a;
      holder.add(m);
    } else if (i % 3 === 1) {
      // 多彩立体发光五角星
      const s = new THREE.Mesh(starGeo, charmMats[(i + 2) % charmMats.length]);
      s.rotation.y = a;
      holder.add(s);
    } else {
      const ball = new THREE.Mesh(sphereGeo, i % 2 === 0 ? orbMatA : orbMatB);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.2;
      holder.add(ball, cap);
    }
    holder.position.set(p.x, p.y, p.z);
    const sc = rand(0.75, 1.18);
    holder.scale.setScalar(0.001); // 开场从无到有渐进弹出
    holder.userData = { tx: p.x, ty: p.y, tz: p.z, sx: p.x * 2.2, sy: p.y + rand(-1.5, 2.5), sz: p.z * 2.2, phase: rand(0, 6.28), scaleMult: sc };
    ornamentGroup.add(holder);
  }
  ornamentGroup.userData = { orbMatA, orbMatB, moonGeo, starGeo, charmMats };
  treeRoot.add(ornamentGroup);

  // 法式高定暖金/丝绒礼盒（香槟金、丝绒酒红、奶油象牙、焦糖琥珀、午夜蓝）
  giftGroup = new THREE.Group();
  const giftSpecs = [
    { x: -2.1, z: 2.3, w: 0.95, h: 0.76, d: 0.95, ry: 0.35, col: 0x7c1d2c, rib: 0xf6d989 },
    { x: 2.4, z: 1.9, w: 0.84, h: 0.64, d: 0.84, ry: -0.45, col: 0xf2e4cc, rib: 0xc9a227 },
    { x: -2.8, z: -1.4, w: 1.04, h: 0.86, d: 0.9, ry: 0.8, col: 0xc99a3b, rib: 0xfff5dc },
    { x: 2.6, z: -1.8, w: 0.78, h: 0.70, d: 0.78, ry: -0.2, col: 0x26334d, rib: 0xf6d989 },
    { x: 0.2, z: -3.1, w: 0.88, h: 0.62, d: 0.88, ry: 0.15, col: 0xa6633c, rib: 0xffecc4 },
  ];
  for (let gi = 0; gi < giftSpecs.length; gi++) {
    const g = giftSpecs[gi];
    const box = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(g.w, g.h, g.d),
      new THREE.MeshStandardMaterial({ color: g.col, roughness: 0.36, metalness: 0.22 })
    );
    const ribMat = new THREE.MeshStandardMaterial({ color: g.rib, roughness: 0.22, metalness: 0.78, emissive: g.rib, emissiveIntensity: 0.12 });
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(g.w + 0.03, g.h + 0.02, g.d * 0.16), ribMat);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(g.w * 0.16, g.h + 0.02, g.d + 0.03), ribMat);
    const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 16), ribMat);
    bow1.position.set(-0.1, g.h * 0.5 + 0.07, 0);
    bow1.rotation.y = 0.4;
    const bow2 = bow1.clone();
    bow2.position.x = 0.1;
    bow2.rotation.y = -0.4;
    box.add(body, rib1, rib2, bow1, bow2);
    box.position.set(g.x, TREE_BOTTOM - 0.15 + g.h * 0.5, g.z);
    box.rotation.y = g.ry;
    box.scale.setScalar(0.001); // 开场从无到有依次弹出
    box.userData = { isGift: true, giftIndex: gi, popScale: 0, baseY: TREE_BOTTOM - 0.15 + g.h * 0.5 };
    box.traverse((m) => { if (m.isMesh) { m.userData.isGift = true; m.userData.giftIndex = gi; } });
    giftGroup.add(box);
  }
  scene.add(giftGroup);
}

/* ---- 礼盒爆炸：3D 飘舞彩带 + 闪耀圣诞彩蛋 + 惊喜祝福 ---- */
const confettiList = [];
const GIFT_SURPRISES = [
  "🎁 礼盒开启：喷出漫天鎏金彩带！愿你圣诞好运爆棚 ✦",
  "🥚 神秘彩蛋：解锁隐藏星光彩蛋，新年平安喜乐！",
  "🎉 惊喜礼物：收获一整年的温柔与灿烂烟火 ✦",
  "✨ 圣诞魔法：彩带与星尘为你点亮今晚的极光！",
  "🎀 幸运礼盒：所有期待都会如期而至 ✦",
];

export function explodeGiftBox(giftIdx = null) {
  if (!giftGroup || !scene) return;
  const idx = giftIdx !== null ? giftIdx : Math.floor(Math.random() * giftGroup.children.length);
  const box = giftGroup.children[idx];
  if (!box) return;

  box.userData.popScale = 1.0;
  const origin = box.position.clone();
  origin.y += 0.4;

  triggerStarBurst(origin);
  triggerLakeRipple(origin.x, origin.z);

  // 喷发 46 条 S 形卷曲金属箔彩带 + 6 颗镶金腰带多面体水晶彩蛋！
  const palette = [0xf6d989, 0xffe8c2, 0xf2b8d0, 0xd9a84e, 0xffffff, 0x83dfff, 0xe898b0];
  const group = new THREE.Group();
  const pieces = [];
  // 真实卷曲金属箔彩带几何体（波浪 S 型，旋转时闪耀金属反光）
  const ribbonGeo = new THREE.PlaneGeometry(0.11, 0.44, 1, 6);
  const rPos = ribbonGeo.attributes.position;
  for (let vi = 0; vi < rPos.count; vi++) {
    const y = rPos.getY(vi);
    rPos.setZ(vi, Math.sin(y * 12.0) * 0.055);
  }
  ribbonGeo.computeVertexNormals();
  const eggGeo = new THREE.IcosahedronGeometry(0.17, 1); // 钻石切割面水晶彩蛋

  for (let i = 0; i < 46; i++) {
    const col = palette[i % palette.length];
    const mat = new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.18,
      side: THREE.DoubleSide, transparent: true, opacity: 0.96,
    });
    const m = new THREE.Mesh(ribbonGeo, mat);
    m.position.copy(origin);
    const a = rand(0, Math.PI * 2);
    const spd = rand(1.5, 4.8);
    pieces.push({
      mesh: m,
      vx: Math.cos(a) * spd,
      vy: rand(4.4, 8.2),
      vz: Math.sin(a) * spd,
      rx: rand(-7, 7),
      ry: rand(-7, 7),
      rz: rand(-7, 7),
      isEgg: false,
    });
    group.add(m);
  }
  const bandGeo = new THREE.TorusGeometry(0.145, 0.018, 8, 18);
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xf6d989, metalness: 0.95, roughness: 0.15 });
  for (let i = 0; i < 6; i++) {
    const col = palette[i % palette.length];
    const eggWrap = new THREE.Group();
    const mat = new THREE.MeshPhysicalMaterial({
      color: col, emissive: col, emissiveIntensity: 0.28, roughness: 0.1, metalness: 0.35, clearcoat: 1.0,
    });
    const egg = new THREE.Mesh(eggGeo, mat);
    egg.scale.set(0.84, 1.24, 0.84);
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.rotation.x = Math.PI / 2;
    eggWrap.add(egg, band);
    eggWrap.position.copy(origin);
    const a = (i / 6) * Math.PI * 2 + rand(-0.2, 0.2);
    pieces.push({
      mesh: eggWrap,
      vx: Math.cos(a) * rand(1.3, 2.5),
      vy: rand(5.2, 7.6),
      vz: Math.sin(a) * rand(1.3, 2.5),
      rx: rand(-3, 3),
      ry: rand(-4, 4),
      rz: rand(-3, 3),
      isEgg: true,
    });
    group.add(eggWrap);
  }
  scene.add(group);
  confettiList.push({ group, pieces, age: 0, dur: 3.1, ribbonGeo, eggGeo });

  const msg = GIFT_SURPRISES[idx % GIFT_SURPRISES.length];
  bus.emit("ui:toast", { msg, dur: 2800 });
}

export function spawnTreeCharm(kind = "moon", count = 3) {
  if (!ornamentGroup || !ornamentGroup.userData.moonGeo) return;
  const { moonGeo, starGeo, charmMats } = ornamentGroup.userData;
  const geo = kind === "star" ? starGeo : moonGeo;
  // 计算当前镜头朝向树体的正面角度，让新生成的月牙/五角星优先绽放在你眼前这一侧！
  const camAz = camera ? Math.atan2(camera.position.x, camera.position.z) - (treeRoot ? treeRoot.rotation.y : 0) : 0;
  for (let n = 0; n < count; n++) {
    const t = rand(0.18, 0.86);
    const a = camAz + rand(-1.15, 1.15);
    const p = treePoint(t, a, 0.30);
    const holder = new THREE.Group();
    const mat = charmMats[Math.floor(Math.random() * charmMats.length)];
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = a;
    holder.add(mesh);
    holder.position.set(p.x, p.y, p.z);
    holder.scale.setScalar(0.01); // 弹出式渐显
    holder.userData = {
      tx: p.x, ty: p.y, tz: p.z,
      sx: p.x * 2.2, sy: p.y + rand(-1.5, 2.5), sz: p.z * 2.2,
      phase: rand(0, 6.28),
      scaleMult: 1.48,
    };
    ornamentGroup.add(holder);
    triggerStarBurst(new THREE.Vector3(p.x, p.y, p.z));
  }
  triggerLakeRipple(0, 0);
}

export function setTreeGrowth(val) {
  growthTarget = clamp(val, 0, 1);
}
export function setTreeGrowthImmediate(val) {
  growthTarget = growthCur = clamp(val, 0, 1);
}
export function setCinemaExposure(mult) {
  cinemaExposureTarget = clamp(mult, 0.05, 1.5);
}
export function setCinemaExposureImmediate(mult) {
  cinemaExposureTarget = cinemaExposureMult = clamp(mult, 0.05, 1.5);
}
export function setDecorReveal(patch = {}) {
  Object.assign(decorReveal, patch);
}
export function setCodeSurge(level) {
  codeSurgeTarget = clamp(level, 0, 1);
}
export function setCrescentMorph(level) {
  crescentTarget = clamp(level, 0, 1);
}
export function setStarMorph(level) {
  starMorphTarget = clamp(level, 0, 1);
}
export function renderSnapshotFrame() {
  if (renderer && scene && camera) renderer.render(scene, camera);
}

/** 精致法式高定珠光水滴气球（LatheGeometry 饱满水滴廓形 + 金色扎口环 + S形飘逸丝带 + 暖光内晕） */
function buildBalloons() {
  balloonGroup = new THREE.Group();
  // 法式香槟金 / 珠光玫瑰金 / 奶油象牙 / 琥珀金 / 冰晶银蓝
  const cols = [0xf6d989, 0xf3c1cf, 0xfff5e4, 0xd9a84e, 0xdbeafe, 0xe8b4c8];
  const specs = [
    [-3.7, 1.4, 2.5], [3.9, 1.9, 2.2], [-4.3, 2.8, -1.6],
    [4.2, 2.4, -1.9], [-2.3, 4.0, 3.3], [2.5, 4.2, 3.1],
  ];
  // 真实水滴型气球轮廓
  const profile = [
    new THREE.Vector2(0.0, -0.56),
    new THREE.Vector2(0.055, -0.54),
    new THREE.Vector2(0.032, -0.49),
    new THREE.Vector2(0.16, -0.38),
    new THREE.Vector2(0.32, -0.18),
    new THREE.Vector2(0.41, 0.08),
    new THREE.Vector2(0.38, 0.30),
    new THREE.Vector2(0.24, 0.45),
    new THREE.Vector2(0.0, 0.50),
  ];
  const bGeo = new THREE.LatheGeometry(profile, 28);
  const knotGeo = new THREE.TorusGeometry(0.042, 0.012, 8, 14);
  const knotMat = new THREE.MeshStandardMaterial({ color: 0xf6d989, metalness: 0.92, roughness: 0.16 });
  // 优雅 S 形弯曲飘带
  const sCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.54, 0),
    new THREE.Vector3(0.08, -0.92, 0.04),
    new THREE.Vector3(-0.07, -1.35, -0.04),
    new THREE.Vector3(0.06, -1.78, 0.03),
  ]);
  const sGeo = new THREE.TubeGeometry(sCurve, 22, 0.01, 5, false);
  const sMat = new THREE.MeshStandardMaterial({ color: 0xf6d989, metalness: 0.78, roughness: 0.25, transparent: true, opacity: 0.72 });
  const glowTex = radialTexture("rgba(255,248,230,0.65)", "rgba(246,217,137,0.22)", "rgba(246,217,137,0)");

  specs.forEach(([x, y, z], i) => {
    const g = new THREE.Group();
    const col = cols[i % cols.length];
    const mat = new THREE.MeshPhysicalMaterial({
      color: col,
      metalness: 0.42,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.7,
      emissive: col,
      emissiveIntensity: 0.14,
    });
    const body = new THREE.Mesh(bGeo, mat);
    const knot = new THREE.Mesh(knotGeo, knotMat);
    knot.rotation.x = Math.PI / 2;
    knot.position.y = -0.51;
    const str = new THREE.Mesh(sGeo, sMat);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: col, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(1.65, 1.65, 1);
    halo.position.y = 0.05;
    g.add(body, knot, str, halo);
    g.position.set(x, y, z);
    g.userData = { baseY: y, phase: rand(0, 6.28), idx: i };
    g.scale.setScalar(0.001);
    balloonGroup.add(g);
  });
  scene.add(balloonGroup);
}

/** 3D 涌动代码与星愿文字流（高定代码艺术感！） */
function makeCodeLineTexture(text, colorHex) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 84;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 512, 84);
  ctx.font = '500 28px "Consolas","JetBrains Mono","Noto Serif SC",monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 16;
  ctx.fillStyle = colorHex;
  ctx.fillText(text, 256, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCodeSurge() {
  codeSurgeGroup = new THREE.Group();
  const lines = [
    "Merry Christmas ✦",
    "const star = createLight(2026);",
    "renderAurora(gold, ice, pink);",
    "while (winter) { shine(); }",
    "drawSpiralTree(28000);",
    "export const wish = 'Forever';",
    "particles.morphTo(MOON);",
    "01 10 ✦ 11 00 ❄ 01",
    "May all your wishes come true",
  ];
  const colors = ["#F6D989", "#83DFFF", "#F2B8D0", "#FFF2C6", "#64DFDF"];
  // 放在远景深空背景层（z = -24 .. -12, x = -22 .. 22），绝不遮挡前景圣诞树！
  for (let i = 0; i < 24; i++) {
    const tex = makeCodeLineTexture(lines[i % lines.length], colors[i % colors.length]);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    const x = rand(-22, 22);
    const y = rand(-4, 14);
    const z = rand(-26, -13);
    sp.position.set(x, y, z);
    sp.scale.set(5.4, 0.88, 1);
    sp.userData = { x, y, z, speed: rand(0.65, 1.35), phase: rand(0, 6.28) };
    codeSurgeGroup.add(sp);
  }
  codeSurgeGroup.visible = false;
  scene.add(codeSurgeGroup);
}

/** 触发星光粒子爆发（OK手势或点击角色庆祝时） */
export function triggerStarBurst(origin = new THREE.Vector3(0, 1.5, 0)) {
  if (!scene) return;
  if (burstPoints) {
    scene.remove(burstPoints);
    burstPoints.geometry.dispose();
    burstPoints.material.dispose();
  }
  const N = 160;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z;
    const th = rand(0, Math.PI * 2);
    const ph = Math.acos(2 * Math.random() - 1);
    const sp = rand(2.5, 7.5);
    vel[i * 3] = Math.sin(ph) * Math.cos(th) * sp;
    vel[i * 3 + 1] = Math.cos(ph) * sp + 1.5;
    vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: visualState.star,
    size: 0.34,
    map: radialTexture("rgba(255,255,255,1)", "rgba(255,235,180,0.45)", "rgba(255,200,120,0)"),
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  burstPoints = new THREE.Points(geo, mat);
  scene.add(burstPoints);
  burstData = { vel, age: 0, dur: 1.6 };
  if (skyUniforms) skyUniforms.uBoost.value = 1.0;
}

/** 底部同心光环 */
function buildGroundRings() {
  ringGroup = new THREE.Group();
  const radii = [2.6, 3.4, 4.3, 5.4];
  const glowTex = radialTexture("rgba(255,255,255,0.95)", "rgba(180,220,255,0.35)", "rgba(120,170,255,0)");
  const th = THEMES[visualState.themeId] || THEMES.gold;
  radii.forEach((radius, ri) => {
    const count = 900 + ri * 250;
    const pos = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.01, 0.01);
      const r = radius + rand(-0.12, 0.12);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = TREE_BOTTOM - 0.15 + rand(-0.05, 0.05);
      pos[i * 3 + 2] = Math.sin(a) * r;
      sizes[i] = rand(0.7, 1.5);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    const mat = new THREE.PointsMaterial({
      color: th.ringColors[ri % th.ringColors.length],
      size: 0.16, map: glowTex, transparent: true, opacity: 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    const ring = new THREE.Points(geo, mat);
    ring.userData.speed = (ri % 2 === 0 ? 1 : -1) * (0.03 + ri * 0.012);
    ringGroup.add(ring);
  });
  treeRoot.add(ringGroup);
}

/** 14 芒立体棱晶星核几何体（精准复刻 NOEL 2026 双层反向旋转璀璨星核） */
function buildCrownStarGeometry() {
  const pts = [];
  const dirs = [
    [1, 0, 0], [-1, 0, 0], [0, 1.38, 0], [0, -1.20, 0], [0, 0, 1], [0, 0, -1],
    [0.64, 0.64, 0.64], [-0.64, 0.64, 0.64], [0.64, -0.64, 0.64], [-0.64, -0.64, 0.64],
    [0.64, 0.64, -0.64], [-0.64, 0.64, -0.64], [0.64, -0.64, -0.64], [-0.64, -0.64, -0.64],
  ];
  for (const d of dirs) {
    const len = Math.hypot(d[0], d[1], d[2]);
    const dir = [d[0] / len, d[1] / len, d[2] / len];
    const up = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let tx = up[1] * dir[2] - up[2] * dir[1];
    let ty = up[2] * dir[0] - up[0] * dir[2];
    let tz = up[0] * dir[1] - up[1] * dir[0];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    const bx = dir[1] * tz - dir[2] * ty;
    const by = dir[2] * tx - dir[0] * tz;
    const bz = dir[0] * ty - dir[1] * tx;
    const baseR = len > 1.0 ? 0.21 : 0.14;
    for (let i = 0; i < 4; i++) {
      const a0 = (i / 4) * Math.PI * 2;
      const a1 = ((i + 1) / 4) * Math.PI * 2;
      const p0 = [(tx * Math.cos(a0) + bx * Math.sin(a0)) * baseR, (ty * Math.cos(a0) + by * Math.sin(a0)) * baseR, (tz * Math.cos(a0) + bz * Math.sin(a0)) * baseR];
      const p1 = [(tx * Math.cos(a1) + bx * Math.sin(a1)) * baseR, (ty * Math.cos(a1) + by * Math.sin(a1)) * baseR, (tz * Math.cos(a1) + bz * Math.sin(a1)) * baseR];
      pts.push(...p0, ...p1, ...d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 树顶双层棱晶星核 Crown Star（参考 NOEL 2026：内外双星核反向旋转 + 星芒光环 + 环绕微尘） */
function buildTopHeart() {
  heartGroup = new THREE.Group();
  const starGeo = buildCrownStarGeometry();
  const outerMat = new THREE.MeshStandardMaterial({
    color: visualState.star,
    emissive: new THREE.Color(visualState.star),
    emissiveIntensity: 1.35,
    metalness: 0.92,
    roughness: 0.14,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(visualState.highlight),
    emissiveIntensity: 1.65,
    metalness: 0.96,
    roughness: 0.08,
  });
  const outerStar = new THREE.Mesh(starGeo, outerMat);
  outerStar.scale.setScalar(0.76);
  outerStar.name = "crownStarOuter";

  const innerStar = new THREE.Mesh(starGeo, innerMat);
  innerStar.scale.setScalar(0.52);
  innerStar.rotation.y = Math.PI / 4;
  innerStar.name = "crownStarInner";

  // 纤细金环环绕星核
  const crownHaloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.016, 8, 48),
    new THREE.MeshBasicMaterial({
      color: visualState.star, transparent: true, opacity: 0.52,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  crownHaloRing.rotation.x = Math.PI * 0.38;
  crownHaloRing.name = "crownHaloRing";

  // 环绕星核的细腻星光微尘
  const dustPts = [];
  for (let i = 0; i < 320; i++) {
    const u = Math.random(), v = Math.random();
    const th = u * Math.PI * 2, ph = Math.acos(2 * v - 1);
    const rr = rand(0.42, 1.05);
    dustPts.push(Math.sin(ph) * Math.cos(th) * rr, Math.cos(ph) * rr, Math.sin(ph) * Math.sin(th) * rr);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.Float32BufferAttribute(dustPts, 3));
  heartPointsMat = new THREE.PointsMaterial({
    color: visualState.star, size: 0.11, map: radialTexture("rgba(255,255,255,1)", "rgba(255,228,180,0.5)", "rgba(255,180,120,0)"),
    transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  heartGroup.add(outerStar, innerStar, crownHaloRing, new THREE.Points(dustGeo, heartPointsMat));
  heartGroup.position.set(0, TREE_BOTTOM + TREE_H + 0.56, 0);

  heartLight = new THREE.PointLight(visualState.star, 4.2, 26, 1.5);
  heartGroup.add(heartLight);

  heartGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture("rgba(255,252,238,0.96)", "rgba(255,224,164,0.45)", "rgba(255,180,120,0)"),
    color: visualState.star, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.90,
  }));
  heartGlow.scale.set(3.8, 3.8, 1);
  heartGroup.add(heartGlow);

  heartAura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture("rgba(255,238,206,0.52)", "rgba(255,205,155,0.20)", "rgba(255,180,120,0)"),
    color: visualState.highlight, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55,
  }));
  heartAura.scale.set(6.8, 6.8, 1);
  heartGroup.add(heartAura);

  treeRoot.add(heartGroup);
}

function buildStars() {
  const N = 1600;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const warm = new THREE.Color(0xffd9b8), cool = new THREE.Color(0xbfe0ff), white = new THREE.Color(0xffffff);
  for (let i = 0; i < N; i++) {
    const r = rand(38, 105), th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
    pos[i * 3 + 1] = Math.cos(ph) * r;
    pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    const roll = Math.random();
    const base = roll < 0.14 ? warm : roll < 0.32 ? cool : white;
    const w = rand(0.35, 1);
    col[i * 3] = base.r * w; col[i * 3 + 1] = base.g * w; col[i * 3 + 2] = base.b * w;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({
    size: 0.62, vertexColors: true, transparent: true, opacity: 0.82,
    sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending,
    map: radialTexture("rgba(255,255,255,1)", "rgba(255,255,255,0.25)", "rgba(255,255,255,0)"),
  })));
}

/* ============================================================
   六、实时主题 & 颜色编辑同步
   ============================================================ */
let showcaseScaleBoost = 1.0;
const _tColBg = new THREE.Color();
const _tColPrimary = new THREE.Color();
const _tColSecondary = new THREE.Color();
const _tColHighlight = new THREE.Color();
const _tColStar = new THREE.Color();
const _tColSkyMid = new THREE.Color();

export function setShowcaseTreeScale(s) {
  showcaseScaleBoost = clamp(s, 0.8, 1.5);
}

function syncSceneToVisualState(rebuildTree = false, rebuildScatter = false) {
  if (!booted) return;
  const th = THEMES[visualState.themeId] || THEMES.gold;

  document.documentElement.style.setProperty("--theme-accent", visualState.highlight);
  document.documentElement.style.setProperty("--theme-bg", visualState.bg);

  // 目标色彩写入缓冲，每帧平滑插值过渡（彻底告别生硬变色！）
  _tColBg.set(visualState.bg).multiplyScalar(0.55); // 更深邃静谧的暗夜环境，凸显树身璀璨
  _tColPrimary.set(visualState.primary);
  _tColSecondary.set(visualState.secondary);
  _tColHighlight.set(visualState.highlight);
  _tColStar.set(visualState.star);
  _tColSkyMid.set(visualState.bg).multiplyScalar(0.6).lerp(_tColPrimary, 0.14);

  if (treeUniforms) {
    treeUniforms.uGlow.value = visualState.bloom;
    treeUniforms.uDensity.value = visualState.particleDensity;
  }

  if (skyDome) skyDome.visible = !!visualState.effects.aurora;
  if (iceMirror) iceMirror.visible = !!visualState.effects.lake;
  if (snowPoints) snowPoints.visible = !!visualState.effects.snow;
  if (meteorGroup) meteorGroup.visible = !!visualState.effects.meteors;
  if (ornamentGroup) {
    ornamentGroup.visible = !!visualState.effects.ornaments;
    ornamentGroup.userData.orbMatA.color.set(visualState.ornament);
    ornamentGroup.userData.orbMatA.emissive.set(visualState.primary);
    ornamentGroup.userData.orbMatB.color.set(visualState.highlight);
    ornamentGroup.userData.orbMatB.emissive.set(visualState.highlight);
  }
  if (giftGroup) giftGroup.visible = !!visualState.effects.gifts;

  if (rebuildTree) rebuildTreeGeometry(visualState.treeMode);
  else rebuildExtraTreeOverlay(visualState.treeMode);
  if (rebuildScatter) rebuildScatterGeometry(visualState.scatterMode);

  bus.emit("visual:changed", { ...visualState });
}

let themeLocked = false;
try { themeLocked = localStorage.getItem("xmas-theme-locked") === "1"; } catch (_) {}

export function isThemeLocked() { return themeLocked; }
export function setThemeLocked(on) {
  themeLocked = !!on;
  try { localStorage.setItem("xmas-theme-locked", themeLocked ? "1" : "0"); } catch (_) {}
  bus.emit("visual:changed", { ...visualState, themeLocked });
  return themeLocked;
}

export function applyTheme(themeId, switchTreeMode = true, force = false) {
  if (themeLocked && !force) {
    return visualState;
  }
  const th = THEMES[themeId] || THEMES.gold;
  const prevTree = visualState.treeMode;
  visualState.themeId = th.id;
  visualState.bg = th.bg;
  visualState.primary = th.primary;
  visualState.secondary = th.secondary;
  visualState.highlight = th.highlight;
  visualState.star = th.star;
  visualState.ornament = th.ornament;
  if (switchTreeMode && th.defaultTreeMode) {
    visualState.treeMode = th.defaultTreeMode;
  }
  syncSceneToVisualState(visualState.treeMode !== prevTree, false);
  return visualState;
}

export function updateVisualConfig(patch = {}) {
  const prevTree = visualState.treeMode;
  const prevScatter = visualState.scatterMode;
  if (patch.effects) {
    visualState.effects = { ...visualState.effects, ...patch.effects };
    delete patch.effects;
  }
  Object.assign(visualState, patch);
  if (patch.performance === "turbo") {
    // 极致高帧模式（60-120 FPS）：DPR=1.0 + 关闭沉重 CSS 毛玻璃回读 + 丝滑粒子密度
    visualState.particleDensity = patch.particleDensity ?? 0.62;
    renderer?.setPixelRatio(1);
    document.body.classList.add("perf-turbo");
  } else if (patch.performance === "eco") {
    visualState.particleDensity = Math.min(visualState.particleDensity, 0.45);
    renderer?.setPixelRatio(1);
    document.body.classList.add("perf-turbo");
  } else if (patch.performance === "high") {
    renderer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    document.body.classList.remove("perf-turbo");
  } else if (patch.performance === "cinema") {
    renderer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    document.body.classList.remove("perf-turbo");
  }
  if (treeUniforms && renderer) treeUniforms.uDpr.value = renderer.getPixelRatio();
  syncSceneToVisualState(visualState.treeMode !== prevTree, visualState.scatterMode !== prevScatter);
  return visualState;
}

export function getVisualState() {
  return visualState;
}

/* ============================================================
   七、照片（相框 + 光晕 + 各自出场动效，完整保留）
   ============================================================ */
const ENTRANCES = [
  (p) => ({ s: 0.25 + 0.75 * smoothstep(0, 1, p) + Math.sin(p * Math.PI) * 0.28, ry: 0, rz: 0, y: 0, o: smoothstep(0, 0.25, p) }),
  (p) => ({ s: smoothstep(0, 1, p), ry: (1 - p) * Math.PI, rz: 0, y: 0, o: smoothstep(0, 0.4, p) }),
  (p) => ({ s: smoothstep(0, 1, p), ry: 0, rz: (1 - p) * Math.PI * 2, y: (1 - p) * 5, o: smoothstep(0, 0.5, p) }),
  (p) => ({ s: 1, ry: p < 0.5 ? (0.5 - p) * Math.PI * 2 : 0, rz: 0, y: 0, o: smoothstep(0, 0.2, p) }),
  (p) => {
    const c = 1.70158, c3 = c + 1;
    const e = 1 + c3 * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
    return { s: clamp(e, 0, 1.45), ry: 0, rz: 0, y: (1 - p) * -2, o: smoothstep(0, 0.3, p) };
  },
  (p) => ({ s: smoothstep(0, 1, p) * (1 + Math.sin(p * Math.PI * 3) * 0.06), ry: 0, rz: (1 - p) * 0.5, y: (1 - p) * -3.5, o: smoothstep(0, 0.45, p) }),
];

function createPhotoObject(rec) {
  const glowTex = radialTexture("rgba(255,240,220,0.9)", "rgba(255,200,150,0.35)", "rgba(255,170,110,0)");
  const tex = frameTexture(rec.src, rec.caption);
  const group = new THREE.Group();
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 1.02),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false })
  );
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 2.1),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  halo.position.z = -0.05;
  group.add(halo, plane);
  treeRoot.add(group);

  // 黄金角斐波那契螺旋排布：支持用户一次上传几十张照片，均匀环绕整棵树绝不堆叠重叠！
  const idx = photoObjects.length;
  const t = 0.12 + ((idx * 0.6180339) % 1) * 0.76;
  const angle = idx * 2.39996;
  const tree = treePoint(t, angle, 0.36 + (idx % 3) * 0.14);
  const sc = scatterPoint("nebula");
  const obj = {
    id: rec.id, group, plane, halo, tex,
    tx: tree.x, ty: tree.y, tz: tree.z,
    sx: sc.x, sy: sc.y, sz: sc.z,
    baseRotY: rand(-0.3, 0.3), phase: rand(0, 6.28),
    style: rec.id % ENTRANCES.length,
    enterStart: clock ? clock.getElapsedTime() : 0,
    enterDur: rand(0.85, 1.35),
    highlight: 0, highlightTarget: 0,
  };
  rec._obj = obj;
  photoObjects.push(obj);
  return obj;
}

export function addPhoto(src, caption) {
  const rec = { id: nextPhotoId(), src, caption: caption || "圣诞回忆" };
  photos.push(rec);
  if (booted) createPhotoObject(rec);
  bus.emit("photo:added", rec);
  return rec;
}
export function removePhoto(id) {
  const i = photos.findIndex(p => p.id === id);
  if (i >= 0) photos.splice(i, 1);
  const oi = photoObjects.findIndex(o => o.id === id);
  if (oi >= 0) {
    const o = photoObjects[oi];
    treeRoot.remove(o.group);
    o.plane.geometry.dispose(); o.plane.material.dispose();
    o.halo.geometry.dispose(); o.halo.material.map?.dispose(); o.halo.material.dispose();
    o.tex.dispose();
    photoObjects.splice(oi, 1);
  }
  bus.emit("photo:removed", id);
}
export function getScreenPhotos() {
  if (!booted) return [];
  treeRoot.updateMatrixWorld(true);
  const W = window.innerWidth, H = window.innerHeight;
  return photoObjects.map(o => {
    _v.copy(o.group.position); treeRoot.localToWorld(_v);
    const ndc = _v.clone().project(camera);
    return {
      id: o.id,
      x: (ndc.x * 0.5 + 0.5) * W, y: (-ndc.y * 0.5 + 0.5) * H,
      nx: ndc.x * 0.5 + 0.5, ny: -ndc.y * 0.5 + 0.5,
      visible: ndc.z < 1,
    };
  }).filter(p => p.visible);
}
export function highlightPhoto(id, on) {
  const o = photoObjects.find(x => x.id === id);
  if (o) o.highlightTarget = on ? 1 : 0;
}
export function pulsePhoto(id) {
  const o = photoObjects.find(x => x.id === id);
  if (o) o.highlightTarget = 1;
}

/* ============================================================
   八、主循环
   ============================================================ */
let spreadCur = 0;
let heartCur = 0;
let growthCur = 1.0;
let growthTarget = 1.0;
let scaleCur = 1;
let spinCur = 0;
let fadeCur = 1;
let animClockTime = 0;

function updatePhotos(time, fade = 1) {
  for (const o of photoObjects) {
    let s = 1, ry = 0, rz = 0, oy = 0, opa = 1;
    if (o.enterStart >= 0) {
      const p = clamp((time - o.enterStart) / o.enterDur);
      const st = ENTRANCES[o.style](p);
      s = st.s; ry = st.ry; rz = st.rz; oy = st.y; opa = st.o;
      if (p >= 1) o.enterStart = -1;
    }
    o.highlight += (o.highlightTarget - o.highlight) * 0.12;
    const k = clamp(spreadCur, 0, 1);
    const bob = Math.sin(time * 0.9 + o.phase) * 0.12;
    o.group.position.set(
      lerp(o.tx, o.sx, k),
      lerp(o.ty, o.sy, k) + oy + bob,
      lerp(o.tz, o.sz, k)
    );
    o.group.scale.setScalar(s * (1 + 0.35 * o.highlight));
    o.group.lookAt(camera.position);
    o.group.rotateY(o.baseRotY + ry);
    o.group.rotateZ(rz);
    o.plane.material.opacity = opa * fade * photoRevealCur;
    o.halo.material.opacity = ((0.28 + 0.14 * Math.sin(time * 1.8 + o.phase)) * opa + o.highlight * 0.45) * fade * photoRevealCur;
    o.group.visible = photoRevealCur > 0.02;
  }
}

let fpsFrames = 0;
let fpsLastTime = performance.now();

function animate() {
  requestAnimationFrame(animate);
  fpsFrames++;
  const nowPerf = performance.now();
  if (nowPerf - fpsLastTime >= 600) {
    const fps = Math.round((fpsFrames * 1000) / (nowPerf - fpsLastTime));
    const el = document.getElementById("fps-badge");
    if (el) el.textContent = `${fps} FPS`;
    fpsFrames = 0;
    fpsLastTime = nowPerf;
  }
  const rawDt = Math.min(clock.getDelta(), 0.05);
  const dt = rawDt * visualState.animSpeed;
  animClockTime += dt;
  const time = animClockTime;

  // 手势 → 形态（支持丝滑切换：握拳聚树 / 张开绽放 / 比心变大爱心 / 比C变大月牙 / 比三角变大五角星）
  const heartTarget = (gesture.heart || gesture.showcaseHeart) ? 1 : 0;
  const moonTarget = (gesture.cShape || crescentTarget > 0.01) ? 1 : 0;
  const starTarget = (gesture.starShape || starMorphTarget > 0.01) ? 1 : 0;
  const isMorphingShape = heartTarget > 0.5 || moonTarget > 0.5 || starTarget > 0.5;

  let target = smoothstep(0.16, 0.82, gesture.openness);
  if (!gesture.handPresent) target = 0;
  if (isMorphingShape) target = 0; // 汇聚成爱心/月牙/五角星时，禁止像张手那样散开！
  if (gesture.pinch) target = 0.12; // 捏合抓取角色时保持圣诞树优美清晰，不再把树炸散挡视线！
  if (gesture.ok && !isMorphingShape) target = 1;
  spreadCur += (target - spreadCur) * (1 - Math.exp(-rawDt * 5.2));
  gesture.spread = spreadCur;

  heartCur += (heartTarget - heartCur) * (1 - Math.exp(-rawDt * 3.6));
  crescentCur += (moonTarget - crescentCur) * (1 - Math.exp(-rawDt * 3.8));
  starShapeCur += (starTarget - starShapeCur) * (1 - Math.exp(-rawDt * 3.8));
  growthCur += (growthTarget - growthCur) * (1 - Math.exp(-rawDt * 3.5));
  cinemaExposureMult += (cinemaExposureTarget - cinemaExposureMult) * (1 - Math.exp(-rawDt * 2.2));
  codeSurgeCur += (codeSurgeTarget - codeSurgeCur) * (1 - Math.exp(-rawDt * 2.5));
  photoRevealCur += (((decorReveal.photos ?? 1) * smoothstep(0.62, 0.94, assembleCur)) - photoRevealCur) * (1 - Math.exp(-rawDt * 3.8));
  renderer.toneMappingExposure = visualState.glow * cinemaExposureMult;

  let fadeTarget = 1;
  if (gesture.wishActive) fadeTarget = 0.14;
  fadeCur += (fadeTarget - fadeCur) * (1 - Math.exp(-rawDt * (gesture.wishActive ? 4.5 : 4.2)));

  const sTarget = (gesture.handPresent ? clamp(gesture.scale, 0.55, 1.75) : 1) * showcaseScaleBoost;
  scaleCur += (sTarget - scaleCur) * (1 - Math.exp(-rawDt * 2.4));
  treeRoot.scale.setScalar(scaleCur);

  // 每帧丝滑插值所有主题色彩（2.6 速率既丝滑又肉眼清晰可见每一轮鲜明变色！）
  const colLerp = 1 - Math.exp(-rawDt * 2.6);
  scene.background.lerp(_tColBg, colLerp);
  scene.fog.color.lerp(_tColBg, colLerp);
  if (treeUniforms) {
    treeUniforms.uColPrimary.value.lerp(_tColPrimary, colLerp);
    treeUniforms.uColSecondary.value.lerp(_tColSecondary, colLerp);
    treeUniforms.uColHighlight.value.lerp(_tColHighlight, colLerp);
    treeUniforms.uColStar.value.lerp(_tColStar, colLerp);
  }
  if (skyUniforms) {
    skyUniforms.uTopColor.value.lerp(_tColBg, colLerp);
    skyUniforms.uMidColor.value.lerp(_tColSkyMid, colLerp);
    skyUniforms.uAuroraA.value.lerp(_tColHighlight, colLerp);
    skyUniforms.uAuroraB.value.lerp(_tColSecondary, colLerp);
  }
  if (iceUniforms) {
    iceUniforms.uLakeGlowA.value.lerp(_tColHighlight, colLerp);
    iceUniforms.uLakeGlowB.value.lerp(_tColPrimary, colLerp);
  }
  if (heartPointsMat) heartPointsMat.color.lerp(_tColStar, colLerp);
  if (heartLight) heartLight.color.lerp(_tColStar, colLerp);
  if (heartGlow) heartGlow.material.color.lerp(_tColStar, colLerp);
  if (heartAura) heartAura.material.color.lerp(_tColHighlight, colLerp);
  if (rimLightA) rimLightA.color.lerp(_tColHighlight, colLerp);
  if (rimLightB) rimLightB.color.lerp(_tColSecondary, colLerp);
  if (coreLight) coreLight.color.lerp(_tColStar, colLerp);
  if (ringGroup) {
    const cols = [_tColHighlight, _tColSecondary, _tColStar, _tColPrimary];
    ringGroup.children.forEach((r, i) => r.material.color.lerp(cols[i % cols.length], colLerp));
  }

  spinCur += (gesture.spin - spinCur) * (1 - Math.exp(-rawDt * 6));
  const spinBoost = gesture.ok ? 0.5 : 0;
  treeRoot.rotation.y += dt * (0.06 + spreadCur * 0.12 + spinCur + spinBoost);
  treeRoot.position.y = Math.sin(time * 0.7) * 0.08;

  // 双股流光丝带 + 暖金串灯珠 + 实体松树骨架：开场入场与演示动画时均从树底缓慢向上生长显现！
  const shapeMask = Math.max(0, (1 - spreadCur) * (1 - heartCur) * (1 - crescentCur) * (1 - starShapeCur) * fadeCur);
  const entranceLineProg = smoothstep(0.18, 0.96, assembleCur);
  const ribbonProg = Math.min(growthCur, entranceLineProg);
  const ribbonFade = smoothstep(0.0, 0.12, ribbonProg);

  const ribbon = treeRoot.getObjectByName("spiralRibbon");
  if (ribbon) {
    ribbon.material.color.lerp(_tColHighlight, colLerp);
    ribbon.material.opacity = 0.56 * shapeMask * ribbonFade;
    const totalIdx = ribbon.geometry.index ? ribbon.geometry.index.count : 0;
    if (totalIdx > 0) ribbon.geometry.setDrawRange(0, Math.floor(totalIdx * ribbonProg));
  }
  const ribbon2 = treeRoot.getObjectByName("spiralRibbon2");
  if (ribbon2) {
    ribbon2.material.opacity = 0.34 * shapeMask * ribbonFade;
    const totalIdx2 = ribbon2.geometry.index ? ribbon2.geometry.index.count : 0;
    if (totalIdx2 > 0) ribbon2.geometry.setDrawRange(0, Math.floor(totalIdx2 * ribbonProg));
  }
  const fairyBeads = treeRoot.getObjectByName("fairyBeads");
  if (fairyBeads) {
    fairyBeads.geometry.setDrawRange(0, Math.floor(96 * ribbonProg));
    fairyBeads.material.opacity = (0.72 + 0.25 * Math.sin(time * 3.0)) * shapeMask * ribbonFade;
  }
  const pineGroup = treeRoot.getObjectByName("pineStructureGroup");
  if (pineGroup) {
    const pineVis = shapeMask * smoothstep(0.18, 0.92, growthCur) * smoothstep(0.45, 0.96, assembleCur);
    pineGroup.visible = pineVis > 0.02;
    if (pineGroup.visible) {
      const fronds = pineGroup.getObjectByName("pineFronds");
      if (fronds) {
        fronds.material.emissive.lerp(_tColPrimary, colLerp);
        fronds.material.opacity = 0.40 * pineVis;
      }
      const trunk = pineGroup.getObjectByName("pineTrunk");
      if (trunk) trunk.material.opacity = 0.92 * pineVis;
      for (let ri = 0; ri < 3; ri++) {
        const ring = pineGroup.getObjectByName(`orbitalRing_${ri}`);
        if (ring) {
          ring.material.color.lerp(_tColHighlight, colLerp);
          ring.material.opacity = 0.20 * pineVis;
          ring.rotation.z += rawDt * (ri % 2 === 0 ? 0.08 : -0.06);
        }
      }
    }
  }
  if (penHead) {
    const isGrowing = ribbonProg > 0.008 && ribbonProg < 0.992;
    penHead.visible = isGrowing;
    if (isGrowing) {
      const angle = ribbonProg * 5.5 * Math.PI * 2;
      const r = treeEnvelopeR(ribbonProg) + 0.26;
      penHead.position.set(Math.cos(angle) * r, TREE_FOLIAGE_BOTTOM + ribbonProg * TREE_FOLIAGE_H, Math.sin(angle) * r);
    }
  }

  // 远景深空背景代码流（柔和隐约飘浮在远方夜空，高级景深感，绝不遮挡前景圣诞树）
  if (codeSurgeGroup) {
    codeSurgeGroup.visible = codeSurgeCur > 0.01;
    if (codeSurgeGroup.visible) {
      codeSurgeGroup.children.forEach((sp) => {
        const u = sp.userData;
        u.y += rawDt * u.speed;
        if (u.y > 14.5) u.y = -4.5;
        sp.position.set(u.x + Math.sin(time * 0.35 + u.phase) * 0.6, u.y, u.z);
        const hNorm = clamp((u.y + 4.5) / 19.0);
        sp.material.opacity = Math.sin(hNorm * Math.PI) * codeSurgeCur * 0.42;
      });
    }
  }

  // 悬浮 3D 节日气球渐现与轻柔漂浮
  if (balloonGroup) {
    balloonGroup.visible = decorReveal.balloons > 0.01;
    if (balloonGroup.visible) {
      balloonGroup.children.forEach((b) => {
        const targetS = decorReveal.balloons;
        const curS = b.scale.x + (targetS - b.scale.x) * (1 - Math.exp(-rawDt * 3.5));
        b.scale.setScalar(Math.max(0.001, curS));
        b.position.y = b.userData.baseY + Math.sin(time * 1.1 + b.userData.phase) * 0.35;
        b.rotation.z = Math.sin(time * 0.8 + b.userData.phase) * 0.08;
      });
    }
  }

  // 手掌位置微调视角（柔和阻尼 + NaN 安全保护，绝不导致相机丢失或画面空白）
  const px = Number.isFinite(gesture.palmX) ? gesture.palmX : 0.5;
  const py = Number.isFinite(gesture.palmY) ? gesture.palmY : 0.5;
  if (gesture.handPresent && !gesture.ok) {
    const targetX = clamp((px - 0.5) * 2.2, -2.5, 2.5);
    const targetY = clamp(0.4 + (0.5 - py) * 1.4, -1.5, 2.5);
    controls.target.x += (targetX - controls.target.x) * (1 - Math.exp(-rawDt * 2.2));
    controls.target.y += (targetY - controls.target.y) * (1 - Math.exp(-rawDt * 2.2));
  } else {
    controls.target.x += (0 - controls.target.x) * (1 - Math.exp(-rawDt * 1.5));
    controls.target.y += (0.2 - controls.target.y) * (1 - Math.exp(-rawDt * 1.5));
  }
  if (!Number.isFinite(controls.target.x) || !Number.isFinite(controls.target.y)) {
    controls.target.set(0, 0.2, 0);
  }

  // 开场 360° 星尘漩涡汇聚 + 螺旋丝带/挂饰/照片/礼盒/角色从无到有渐进诞生（~5.8 秒）
  if (assembleCur < 1) {
    assembleCur = Math.min(1, assembleCur + rawDt / 5.8);
    bus.emit("scene:entrance-progress", assembleCur);
    if (assembleCur >= 0.94 && !assembleFinishedFired) {
      assembleFinishedFired = true;
      triggerStarBurst(new THREE.Vector3(0, TREE_BOTTOM + TREE_H + 0.5, 0));
      triggerLakeRipple(0, 0);
    }
  }
  treeUniforms.uAssemble.value = assembleCur;
  treeUniforms.uSpread.value = spreadCur;
  treeUniforms.uHeart.value = heartCur;
  treeUniforms.uCrescent.value = crescentCur;
  treeUniforms.uStar.value = starShapeCur;
  treeUniforms.uGrowth.value = growthCur;
  treeUniforms.uTime.value = time;
  treeUniforms.uFade.value = fadeCur;
  if (treeReflectionPoints) {
    treeReflectionPoints.visible = visualState.effects.iceMirror !== false && fadeCur > 0.05;
    treeReflectionUniforms.uReflectAlpha.value = 0.28 * (1 - spreadCur * 0.55) * assembleCur;
  }

  // 更新礼盒弹性复原 + 渐显缩放 + 彩带/彩蛋喷发物理
  if (giftGroup) {
    const giftMasterRev = decorReveal.gifts * smoothstep(0.68, 0.95, assembleCur);
    giftGroup.visible = !!visualState.effects.gifts && giftMasterRev > 0.005;
    for (const box of giftGroup.children) {
      const gi = box.userData.giftIndex || 0;
      const rev = decorReveal.gifts * smoothstep(0.66 + gi * 0.035, 0.84 + gi * 0.035, assembleCur);
      if (box.userData.popScale > 0.001) {
        box.userData.popScale = Math.max(0, box.userData.popScale - rawDt * 2.2);
        const s = (1 + Math.sin(box.userData.popScale * Math.PI * 3) * 0.25 * box.userData.popScale) * rev;
        box.scale.set(s, rev / Math.sqrt(Math.max(0.1, s / Math.max(0.01, rev))), s);
        box.position.y = box.userData.baseY + Math.sin(box.userData.popScale * Math.PI) * 0.45;
      } else {
        const cs = box.scale.x + (rev - box.scale.x) * (1 - Math.exp(-rawDt * 5.2));
        box.scale.setScalar(Math.max(0.001, cs));
      }
    }
  }
  for (let i = confettiList.length - 1; i >= 0; i--) {
    const cf = confettiList[i];
    cf.age += rawDt;
    const p = cf.age / cf.dur;
    if (p >= 1) {
      scene.remove(cf.group);
      cf.pieces.forEach((pc) => {
        pc.mesh.traverse?.((o) => { if (o.isMesh && o.material) o.material.dispose(); });
      });
      cf.ribbonGeo.dispose();
      cf.eggGeo.dispose();
      confettiList.splice(i, 1);
    } else {
      for (const pc of cf.pieces) {
        pc.vy -= (pc.isEgg ? 6.5 : 4.2) * rawDt;
        pc.vx *= 1 - rawDt * 0.6;
        pc.vz *= 1 - rawDt * 0.6;
        pc.mesh.position.x += pc.vx * rawDt;
        pc.mesh.position.y += pc.vy * rawDt;
        pc.mesh.position.z += pc.vz * rawDt;
        pc.mesh.rotation.x += pc.rx * rawDt;
        pc.mesh.rotation.y += pc.ry * rawDt;
        pc.mesh.rotation.z += pc.rz * rawDt;
        if (pc.mesh.position.y < TREE_BOTTOM - 0.1) {
          pc.mesh.position.y = TREE_BOTTOM - 0.1;
          pc.vy = Math.abs(pc.vy) * 0.35;
        }
        if (!pc.isEgg && pc.mesh.material?.transparent) pc.mesh.material.opacity = Math.max(0, 1 - p * p);
      }
    }
  }

  if (skyUniforms) {
    skyUniforms.uTime.value = time;
    skyUniforms.uBoost.value = Math.max(0, skyUniforms.uBoost.value - rawDt * 0.55);
  }
  if (iceUniforms) {
    iceUniforms.uTime.value = time;
  }

  // 雪花飘落
  if (snowPoints && snowPoints.visible) {
    const pos = snowGeo.getAttribute("position");
    const vel = snowGeo.userData.vel;
    for (let i = 0; i < vel.length; i++) {
      let y = pos.getY(i) - vel[i] * dt * 1.3;
      let x = pos.getX(i) + Math.sin(time * 0.6 + i) * dt * 0.25;
      if (y < TREE_BOTTOM - 0.3) {
        y = 17.5;
        x = rand(-22, 22);
      }
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;
  }

  updateMeteors(rawDt);

  // 玻璃彩球 + 月牙 + 五角星挂饰：开场随树体从下往上逐个从无到有绽放！
  if (ornamentGroup && ornamentGroup.visible) {
    const k = clamp(spreadCur, 0, 1);
    const rev = decorReveal.ornaments;
    ornamentGroup.children.forEach((h) => {
      const u = h.userData;
      h.position.set(
        lerp(u.tx, u.sx, k),
        lerp(u.ty, u.sy, k) + Math.sin(time * 1.4 + u.phase) * 0.05,
        lerp(u.tz, u.sz, k)
      );
      const hNorm = clamp((u.ty - TREE_FOLIAGE_BOTTOM) / TREE_FOLIAGE_H, 0, 1);
      const ornEntrance = smoothstep(0.46 + hNorm * 0.30, 0.66 + hNorm * 0.30, assembleCur);
      const targetS = (1 - 0.35 * k) * (0.85 + 0.15 * fadeCur) * rev * ornEntrance * (u.scaleMult || 1);
      const curS = h.scale.x + (targetS - h.scale.x) * (1 - Math.exp(-rawDt * 5.2));
      h.scale.setScalar(Math.max(0.001, curS));
    });
  }

  // 星光爆发更新
  if (burstPoints && burstData) {
    burstData.age += rawDt;
    const p = burstData.age / burstData.dur;
    if (p >= 1) {
      scene.remove(burstPoints);
      burstPoints.geometry.dispose();
      burstPoints.material.dispose();
      burstPoints = null;
      burstData = null;
    } else {
      const pos = burstPoints.geometry.getAttribute("position");
      const vel = burstData.vel;
      for (let i = 0; i < vel.length / 3; i++) {
        vel[i * 3 + 1] -= 4.2 * rawDt;
        pos.setXYZ(
          i,
          pos.getX(i) + vel[i * 3] * rawDt,
          pos.getY(i) + vel[i * 3 + 1] * rawDt,
          pos.getZ(i) + vel[i * 3 + 2] * rawDt
        );
      }
      pos.needsUpdate = true;
      burstPoints.material.opacity = 1 - p * p;
    }
  }

  ringGroup.children.forEach(r => {
    r.rotation.y += dt * r.userData.speed * (1 + spreadCur);
    r.material.opacity = (0.35 + spreadCur * 0.4) * fadeCur;
  });

  const pulse = 0.85 + 0.15 * Math.sin(time * 2.1);
  const topReveal = smoothstep(0.88, 1.0, growthCur) * (1 - heartCur) * (1 - crescentCur) * (1 - starShapeCur);
  heartLight.intensity = (2.8 + pulse * 1.2) * fadeCur * topReveal;
  heartGlow.material.opacity = (0.6 + pulse * 0.3) * fadeCur * topReveal;
  heartPointsMat.opacity = 0.95 * fadeCur * topReveal;
  heartGlow.scale.setScalar(3.0 + pulse * 0.5);
  // 树顶双层棱晶星核：反向自转 + 脉动呼吸 + 随入场动画亮起
  if (heartGroup) {
    const outerStar = heartGroup.getObjectByName("crownStarOuter");
    const innerStar = heartGroup.getObjectByName("crownStarInner");
    const haloRing = heartGroup.getObjectByName("crownHaloRing");
    if (outerStar) {
      outerStar.rotation.y += rawDt * 0.42;
      outerStar.material.color.lerp(_tColStar, colLerp);
      outerStar.material.emissive.lerp(_tColStar, colLerp);
    }
    if (innerStar) {
      innerStar.rotation.y -= rawDt * 0.68;
      innerStar.rotation.x += rawDt * 0.24;
      innerStar.material.emissive.lerp(_tColHighlight, colLerp);
    }
    if (haloRing) {
      haloRing.rotation.z += rawDt * 0.55;
      haloRing.material.color.lerp(_tColStar, colLerp);
    }
    const crownReveal = smoothstep(0.62, 0.98, assembleCur) * smoothstep(0.75, 1.0, growthCur);
    const crownMask = Math.max(0.001, crownReveal * (1 - heartCur) * (1 - crescentCur) * (1 - starShapeCur));
    heartGroup.scale.setScalar((0.96 + 0.06 * Math.sin(time * 2.2)) * crownMask);
  }
  heartGroup.rotation.z = Math.sin(time * 0.5) * 0.05;

  updatePhotos(time, fadeCur);

  // 调用外部注册的更新钩子（例如 3D 角色系统）
  for (const fn of updateHooks) {
    try { fn(rawDt, time, spreadCur); } catch (e) { console.error("[updateHook]", e); }
  }

  controls.update();
  renderer.render(scene, camera);
}

/* ============================================================
   九、启动
   ============================================================ */
export function bootScene(initialThemeId = "gold") {
  if (booted) return;
  booted = true;
  visualState = createDefaultVisualState(initialThemeId);

  const canvas = document.getElementById("scene-canvas");
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    stencil: false,
    desynchronized: true, // 低延迟直出，冲刺 200-300+ 高刷丝滑帧率
    powerPreference: "high-performance",
    preserveDrawingBuffer: false, // 零拷贝交换链（导出贺卡时按需 renderSnapshotFrame）
  });
  const maxDpr = (visualState.performance === "turbo" || visualState.performance === "eco") ? 1 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  if (visualState.performance === "turbo" || visualState.performance === "eco") {
    document.body.classList.add("perf-turbo");
  }
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = visualState.glow;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(visualState.bg);
  scene.fog = new THREE.FogExp2(visualState.bg, 0.009);

  // PBR 环境反射贴图，让玻璃装饰、金属、3D 玩偶角色拥有高级高光质感
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  } catch (_) {}

  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 420);
  camera.position.set(0, 1.5, 19.6);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 7;
  controls.maxDistance = 36;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.target.set(0, 0.2, 0);

  // 影棚级三点布光 + 树心暖光（整体偏深邃暗夜，让发光圣诞树成为绝对主角）
  hemiLight = new THREE.HemisphereLight(0xffeeda, 0x0a101d, 0.58);
  scene.add(hemiLight);
  keyLight = new THREE.DirectionalLight(0xfff4e0, 0.95);
  keyLight.position.set(7, 13, 9);
  scene.add(keyLight);
  rimLightA = new THREE.PointLight(visualState.highlight, 1.8, 32);
  rimLightA.position.set(-8, 4, -5);
  scene.add(rimLightA);
  rimLightB = new THREE.PointLight(visualState.secondary, 1.5, 32);
  rimLightB.position.set(8, 3.5, -5);
  scene.add(rimLightB);
  coreLight = new THREE.PointLight(visualState.star, 2.2, 18);
  coreLight.position.set(0, 0.5, 0);
  scene.add(coreLight);

  clock = new THREE.Clock();

  treeRoot = new THREE.Group();
  scene.add(treeRoot);

  buildAuroraDome();
  buildMirrorLake();
  buildStars();
  buildSnow();
  buildMeteors();
  buildTreeParticles();
  buildGroundRings();
  buildTopHeart();
  buildGlassOrnamentsAndGifts();
  buildBalloons();
  buildCodeSurge();
  rebuildExtraTreeOverlay(visualState.treeMode);

  photos.forEach(createPhotoObject);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (treeUniforms) treeUniforms.uDpr.value = Math.min(window.devicePixelRatio || 1, 2);
  });

  // 鼠标点击交互：① 点树下礼盒 -> 彩带彩蛋爆发；② 点圣诞树任意高度层 -> 奏响对应音律八音盒 + 星光涟漪！
  const giftRay = new THREE.Raycaster();
  const giftNdc = new THREE.Vector2();
  let downX = 0, downY = 0;
  renderer.domElement.addEventListener("pointerdown", (e) => { downX = e.clientX; downY = e.clientY; });
  renderer.domElement.addEventListener("click", (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return; // 拖拽视角不误触
    const rect = renderer.domElement.getBoundingClientRect();
    giftNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    giftNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    giftRay.setFromCamera(giftNdc, camera);
    if (giftGroup && giftGroup.visible) {
      const hits = giftRay.intersectObjects(giftGroup.children, true);
      if (hits.length) {
        const gi = hits[0].object.userData.giftIndex;
        if (gi !== undefined) { explodeGiftBox(gi); return; }
      }
    }
    const proxy = treeRoot.getObjectByName("treeHitProxy");
    if (proxy && spreadCur < 0.35 && heartCur < 0.35 && crescentCur < 0.35 && starShapeCur < 0.35) {
      const th = giftRay.intersectObject(proxy, false);
      if (th.length) {
        const pt = th[0].point;
        const hNorm = clamp((pt.y - TREE_FOLIAGE_BOTTOM) / TREE_FOLIAGE_H, 0, 1);
        triggerStarBurst(pt);
        triggerLakeRipple(pt.x * 0.5, pt.z * 0.5);
        bus.emit("tree:tier-clicked", { hNorm, point: pt });
      }
    }
  });

  syncSceneToVisualState(false, false);
  animate();
  bus.emit("scene:ready");
  console.log("✅ 3D 圣诞数字艺术空间场景就绪");
}
