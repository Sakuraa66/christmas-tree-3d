// ============================================================
// modules/characters.js — 真实角色图集 + MochiTree 9角度360°转台软体着色器
// + 鼠标拖拽 + 摄像头食指悬停/捏合抓取拖拽 + 多米诺波 + 派对模式
// ============================================================
import * as THREE from "three";
import {
  scene, camera, renderer, controls, treeRoot, TREE_BOTTOM, TREE_H, TREE_R,
  radialTexture, triggerLakeRipple, triggerStarBurst, registerUpdateHook,
} from "../main.js";
import { gesture, bus } from "../store.js";
import { audioEngine } from "./audio.js";

const NAIWA_FRAMES = [
  "./assets/characters/naiwa/references/sp-back.webp",
  "./assets/characters/naiwa/references/sp-turn-1.webp",
  "./assets/characters/naiwa/references/sp-turn-2.webp",
  "./assets/characters/naiwa/references/sp-turn-3.webp",
  "./assets/characters/naiwa/references/sp-side.webp",
  "./assets/characters/naiwa/references/sp-turn-5.webp",
  "./assets/characters/naiwa/references/sp-turn-6.webp",
  "./assets/characters/naiwa/references/sp-turn-7.webp",
  "./assets/characters/naiwa/references/sp-front-base.webp",
];

export const CHARACTER_CATALOG = [
  {
    id: "naiwa",
    name: "奶蛙 / 奶娃",
    enName: "Naiwa",
    tag: "用户原图 · 双姿态软体Q弹",
    accent: "#F5D248",
    thumb: "./assets/characters/naiwa/sprite.png",
    altThumb: "./assets/characters/naiwa/sprite_alt.png",
    isTurntable: false,
    species: "用户实拍原图奶蛙（站立抱肚 + 功夫挥手双姿态切换 / 体积守恒软体挤压）",
    author: "用户提供原图 · 软体物理参考 MochiTree (MIT)",
    license: "演示用途 · 待版权审核",
    actions: [
      { id: "idle", label: "自然抱肚" },
      { id: "wave", label: "功夫挥手" },
      { id: "sway", label: "左右摇晃" },
      { id: "squat", label: "软糯半蹲" },
      { id: "happy", label: "Q弹欢呼" },
      { id: "dance", label: "派对摇摆" },
      { id: "christmas", label: "圣诞庆祝" },
    ],
    defaultPos: [0, 0, 4.3],
    defaultScale: 1.25,
  },
  {
    id: "chiikawa",
    name: "吉伊卡哇",
    enName: "Chiikawa",
    tag: "真实原图 · 软体互动",
    accent: "#FFB7CE",
    thumb: "./assets/characters/chiikawa/sprite.png",
    species: "吉伊卡哇（ちいかわ）真实官方风格形象",
    author: "ナガノ (Nagano) / Spiralcute",
    license: "版权归原作者 · 非商演示",
    actions: [
      { id: "idle", label: "自然待机" },
      { id: "jump", label: "开心跳跃" },
      { id: "happy", label: "开心庆祝" },
      { id: "dance", label: "摇摆跳舞" },
      { id: "sleep", label: "打盹休息" },
      { id: "christmas", label: "圣诞祝福" },
    ],
    defaultPos: [-2.8, 0, 3.3],
    defaultScale: 1.15,
  },
  {
    id: "capylulu",
    name: "水豚噜噜",
    enName: "Capylulu",
    tag: "用户原图 · 头顶橘子双姿态",
    accent: "#F6D879",
    thumb: "./assets/characters/capylulu/sprite.png",
    altThumb: "./assets/characters/capylulu/sprite_alt.png",
    species: "水豚噜噜（黄色圆滚滚 + 头顶橘子 + 橙色短裤）用户原图双姿态",
    author: "铁罐（北京）文化传媒有限公司",
    license: "版权归版权方 · 非商演示",
    actions: [
      { id: "idle", label: "招手待机" },
      { id: "happy", label: "举手欢呼" },
      { id: "sway", label: "佛系摇摆" },
      { id: "squat", label: "软糯放松" },
      { id: "dance", label: "派对摇摆" },
      { id: "christmas", label: "圣诞庆祝" },
    ],
    defaultPos: [2.9, 0, 3.2],
    defaultScale: 1.18,
  },
  {
    id: "dafeiyu",
    name: "大肥鱼",
    enName: "Dafeiyu · Whale Girl",
    tag: "用户原图 · 头顶饭盆双姿态",
    accent: "#60A5FA",
    thumb: "./assets/characters/dafeiyu/sprite.png",
    altThumb: "./assets/characters/dafeiyu/sprite_alt.png",
    species: "DeepSeek 社区二创鲸鱼娘（乖巧待机 + 头顶不锈钢大饭盆双姿态）",
    author: "社区二创（上善无形 / ZipZipPipe 等）",
    license: "CC BY-NC-SA 4.0（署名·非商·相同方式共享）",
    actions: [
      { id: "idle", label: "乖巧待机" },
      { id: "happy", label: "头顶饭盆" },
      { id: "float", label: "星光漂浮" },
      { id: "dance", label: "鲸尾摇摆" },
      { id: "sleep", label: "摸鱼打瞌睡" },
      { id: "christmas", label: "圣诞干饭" },
    ],
    defaultPos: [-4.0, 0.25, 0.9],
    defaultScale: 1.2,
  },
  {
    id: "daodungou",
    name: "刀盾狗",
    enName: "Daodungou",
    tag: "用户原图 · 站立挥刀双姿态",
    accent: "#D99B52",
    thumb: "./assets/characters/daodungou/sprite.png",
    altThumb: "./assets/characters/daodungou/sprite_alt.png",
    species: "3D 毛绒站立刀盾柴犬（正面持刀盾 + 侧面出刀双姿态）",
    author: "互联网社区迷因二创",
    license: "迷因二创 · 非商演示",
    actions: [
      { id: "idle", label: "正面站岗" },
      { id: "wave", label: "侧面挥刀" },
      { id: "sway", label: "左右巡逻" },
      { id: "jump", label: "刀盾出击" },
      { id: "dance", label: "刀盾战舞" },
      { id: "christmas", label: "守护圣诞树" },
    ],
    defaultPos: [4.0, 0, 0.8],
    defaultScale: 1.2,
  },
  {
    id: "mochadandan",
    name: "抹茶旦旦",
    enName: "Mochadandan",
    tag: "抹茶绿小鳄鱼 · 真实原图",
    accent: "#88C070",
    thumb: "./assets/characters/mochadandan/sprite.png",
    species: "抹茶旦旦（抹茶绿呆萌小鳄鱼）真实原图",
    author: "兜里有羊",
    license: "版权归原作者 · 非商演示",
    actions: [
      { id: "idle", label: "呆萌待机" },
      { id: "sway", label: "左右摇晃" },
      { id: "jump", label: "开心蹦跳" },
      { id: "dance", label: "搞怪跳舞" },
      { id: "christmas", label: "圣诞蹦迪" },
    ],
    defaultPos: [-2.2, 0, -3.4],
    defaultScale: 1.15,
  },
  {
    id: "baitiao",
    name: "呆猫八条",
    enName: "Baitiao",
    tag: "用户原图 · 眯眼/眨眼双姿态",
    accent: "#E2E8F0",
    thumb: "./assets/characters/baitiao/sprite.png",
    altThumb: "./assets/characters/baitiao/sprite_alt.png",
    species: "呆猫八条（灰白软萌腮红小猫 · 眯眼 + 俏皮眨眼双姿态）",
    author: "淑熊 (@呆猫八条)",
    license: "自用允许 · 禁商用 · 需署名",
    actions: [
      { id: "idle", label: "乖巧眯眼" },
      { id: "happy", label: "俏皮眨眼" },
      { id: "sway", label: "可爱摇摆" },
      { id: "squat", label: "软糯坐下" },
      { id: "dance", label: "猫步摇摆" },
      { id: "christmas", label: "圣诞小猫" },
    ],
    defaultPos: [2.3, 0, -3.3],
    defaultScale: 1.12,
  },
  {
    id: "hajifeng",
    name: "哈基峰 / 哈吉蜂",
    enName: "Hajifeng · Bee-Cat",
    tag: "新角色 · 战术小蜜蜂双姿态",
    accent: "#F2C24D",
    thumb: "./assets/characters/hajifeng/sprite.png",
    altThumb: "./assets/characters/hajifeng/sprite_alt.png",
    species: "毛绒战术小蜜蜂猫（头戴通讯耳机 / 黄黑蜂纹 / 透明蜂翼 / 医疗小背包）",
    author: "用户提供三视图参考 · 网络二创",
    license: "个人演示用途 · 待审核",
    actions: [
      { id: "idle", label: "正面待命" },
      { id: "float", label: "嗡嗡巡航" },
      { id: "wave", label: "侧面起飞" },
      { id: "happy", label: "治疗支援" },
      { id: "dance", label: "蜂翼摇摆" },
      { id: "christmas", label: "圣诞空降" },
    ],
    defaultPos: [-2.6, 0.25, 3.4],
    defaultScale: 1.15,
  },
];

const GROUND_Y = TREE_BOTTOM - 0.16;

/* ============================================================
   一、MochiTree 原版 3×3 9角度转台 GPU 图集 + 真实角色贴图加载
   ============================================================ */
let naiwaAtlasTex = null;
const spriteTextures = new Map();
const texLoader = new THREE.TextureLoader();

function ensureNaiwaAtlas() {
  if (naiwaAtlasTex) return naiwaAtlasTex;
  const cell = 450;
  const canvas = document.createElement("canvas");
  canvas.width = cell * 3;
  canvas.height = cell * 3;
  const ctx = canvas.getContext("2d");

  naiwaAtlasTex = new THREE.CanvasTexture(canvas);
  naiwaAtlasTex.flipY = false;
  naiwaAtlasTex.colorSpace = THREE.SRGBColorSpace;
  naiwaAtlasTex.minFilter = THREE.LinearFilter;
  naiwaAtlasTex.magFilter = THREE.LinearFilter;

  NAIWA_FRAMES.forEach((src, idx) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = idx % 3;
      const r = Math.floor(idx / 3);
      ctx.clearRect(c * cell, r * cell, cell, cell);
      // Fit image preserving aspect ratio inside cell
      const scale = Math.min((cell - 16) / img.width, (cell - 16) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, c * cell + (cell - dw) / 2, r * cell + (cell - dh) / 2, dw, dh);
      naiwaAtlasTex.needsUpdate = true;
    };
    img.src = src;
  });
  return naiwaAtlasTex;
}

function getSpriteTexture(id, url) {
  if (spriteTextures.has(id)) return spriteTextures.get(id);
  const tex = texLoader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  spriteTextures.set(id, tex);
  return tex;
}

/* ============================================================
   二、GPU 流变软体着色器（体积守恒挤压 + 3D 凸面浮雕 + 360°转台）
   ============================================================ */
const sharedQuadGeo = new THREE.PlaneGeometry(1.75, 1.75, 14, 20);
sharedQuadGeo.translate(0, 0.88, 0); // 底部锚定在 y = 0 地面！

function createNaiwaTurntableMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    alphaTest: 0.08,
    uniforms: {
      uAtlas: { value: ensureNaiwaAtlas() },
      uAngleIdx: { value: 8.0 },
      uFlipX: { value: 0.0 },
      uSquish: { value: 0.0 },
      uSwayPhase: { value: 0.0 },
      uWiggleAmp: { value: 0.03 },
      uHover: { value: 0.0 },
    },
    vertexShader: `
      uniform float uSquish;
      uniform float uSwayPhase;
      uniform float uWiggleAmp;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float v = uv.y; // 0 at feet, 1 at crown
        vec3 p = position;
        float bell = 0.45 + 0.75 * sin(v * 3.14159265);
        float stretchY = clamp(1.0 + uSquish * 0.42 * bell, 0.58, 1.48);
        float scaleX = 1.0 / sqrt(stretchY);
        p.y *= stretchY;
        p.x *= scaleX;
        // 顶部柔和摆动
        p.x += sin(uSwayPhase + v * 2.1) * uWiggleAmp * pow(v, 1.35);
        // 3D 立体软糖浮雕凸起
        p.z += sin(uv.x * 3.14159265) * sin(uv.y * 3.14159265) * 0.24;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uAngleIdx;
      uniform float uFlipX;
      uniform float uHover;
      varying vec2 vUv;
      vec4 sampleCell(float idx, float flip) {
        float c = mod(idx, 3.0);
        float r = floor(idx / 3.0);
        vec2 local = vec2(vUv.x, 1.0 - vUv.y);
        if (flip > 0.5 && idx > 0.5 && idx < 7.5) {
          local.x = 1.0 - local.x;
        }
        local = clamp(local, vec2(0.004), vec2(0.996));
        return texture2D(uAtlas, (vec2(c, r) + local) / 3.0);
      }
      void main() {
        float idx0 = clamp(floor(uAngleIdx), 0.0, 8.0);
        float idx1 = clamp(idx0 + 1.0, 0.0, 8.0);
        float frac = smoothstep(0.0, 1.0, uAngleIdx - idx0);
        vec4 texel = mix(sampleCell(idx0, uFlipX), sampleCell(idx1, uFlipX), frac);
        if (texel.a < 0.08) discard;
        texel.rgb += vec3(0.14, 0.12, 0.06) * uHover;
        gl_FragColor = texel;
      }
    `,
  });
}

function createSoftSpriteMaterial(tex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    alphaTest: 0.08,
    uniforms: {
      uMap: { value: tex },
      uSquish: { value: 0.0 },
      uSwayPhase: { value: 0.0 },
      uWiggleAmp: { value: 0.03 },
      uHover: { value: 0.0 },
    },
    vertexShader: `
      uniform float uSquish;
      uniform float uSwayPhase;
      uniform float uWiggleAmp;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float v = uv.y;
        vec3 p = position;
        float bell = 0.45 + 0.75 * sin(v * 3.14159265);
        float stretchY = clamp(1.0 + uSquish * 0.40 * bell, 0.60, 1.45);
        float scaleX = 1.0 / sqrt(stretchY);
        p.y *= stretchY;
        p.x *= scaleX;
        p.x += sin(uSwayPhase + v * 2.1) * uWiggleAmp * pow(v, 1.35);
        p.z += sin(uv.x * 3.14159265) * sin(uv.y * 3.14159265) * 0.18;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uHover;
      varying vec2 vUv;
      void main() {
        vec4 texel = texture2D(uMap, vUv);
        if (texel.a < 0.08) discard;
        texel.rgb += vec3(0.15, 0.13, 0.08) * uHover;
        gl_FragColor = texel;
      }
    `,
  });
}

function createSantaHat() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc81d32, roughness: 0.5 });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 22), white);
  brim.rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.52, 18), red);
  cone.position.set(0.05, 0.24, 0);
  cone.rotation.z = -0.22;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), white);
  pom.position.set(0.16, 0.48, 0);
  g.add(brim, cone, pom);
  g.position.set(0, 1.62, 0.12);
  g.visible = false;
  return g;
}

/* ============================================================
   三、角色实例、手势食指/抓取游标、鼠标拖拽与多米诺派对
   ============================================================ */
let charGroup = null;
let instances = [];
let nextInstId = 1;
let selectedId = null;
let partyMode = false;
let initialized = false;

// 3D 手势星光魔杖光标（食指指向 / 捏合抓取时在 3D 空间真实可见！）
let handCursorGroup = null;
let handCursorCore = null;
let handCursorRing = null;
let gestureGrabInst = null;
let hoveredInst = null;

// Mouse Raycaster & Drag
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND_Y);
const dragIntersect = new THREE.Vector3();
let draggingInst = null;
let dragOffset = new THREE.Vector3();
let pointerDownPos = { x: 0, y: 0 };
let pointerMoved = false;

let lastGestureOkPulse = 0;
let lastGesturePeacePulse = 0;
let lastGestureClapPulse = 0;
let lastGestureMode = "idle";
let treeOrnamentIdx = 0;

function computeTreeHangSlot(idx) {
  const heights = [0.22, 0.36, 0.50, 0.64, 0.76, 0.30, 0.56, 0.42, 0.70];
  const t = heights[idx % heights.length];
  const angle = idx * 2.39996 + 0.55;
  const r = TREE_R * Math.pow(1 - t, 0.86) + 0.32;
  return new THREE.Vector3(Math.cos(angle) * r, TREE_BOTTOM + t * TREE_H - 0.55, Math.sin(angle) * r);
}

export function getCharacterInstances() { return instances; }
export function getSelectedCharacterId() { return selectedId; }
export function isPartyMode() { return partyMode; }
export function selectCharacter(id) { selectedId = id; bus.emit("characters:changed"); }

export function addCharacterInstance(typeId, opts = {}) {
  const spec = CHARACTER_CATALOG.find((c) => c.id === typeId) || CHARACTER_CATALOG[0];
  const id = nextInstId++;
  const placement = opts.placement === "tree" ? "tree" : "ground";
  const existingCount = instances.filter((x) => x.typeId === spec.id).length;
  const angleOffset = existingCount * 0.9;

  let startVec;
  if (placement === "tree") {
    startVec = opts.position
      ? new THREE.Vector3(opts.position[0], opts.position[1], opts.position[2])
      : computeTreeHangSlot(treeOrnamentIdx++);
  } else {
    const basePos = opts.position || [
      spec.defaultPos[0] + Math.cos(angleOffset) * existingCount * 1.2,
      spec.defaultPos[1],
      spec.defaultPos[2] + Math.sin(angleOffset) * existingCount * 1.2,
    ];
    startVec = new THREE.Vector3(basePos[0], GROUND_Y + basePos[1], basePos[2]);
  }

  const scale = opts.scale ?? (placement === "tree" ? 0.68 : spec.defaultScale);
  const rotY = opts.rotationY ?? 0;

  const root = new THREE.Group();
  const billboard = new THREE.Group();
  root.add(billboard);

  // 挂在圣诞树上时，头顶增加金色丝线与挂环（参考 MochiTree 圣诞挂饰质感）
  if (placement === "tree") {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf6d989, metalness: 0.85, roughness: 0.2 });
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), goldMat);
    thread.position.set(0, 1.88, 0);
    const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 16), goldMat);
    clasp.position.set(0, 2.08, 0);
    billboard.add(thread, clasp);
  }

  const shaderMat = spec.isTurntable
    ? createNaiwaTurntableMaterial()
    : createSoftSpriteMaterial(getSpriteTexture(spec.id, spec.thumb));
  const altTex = spec.altThumb ? getSpriteTexture(spec.id + "_alt", spec.altThumb) : null;
  const baseTex = !spec.isTurntable ? getSpriteTexture(spec.id, spec.thumb) : null;

  const mesh = new THREE.Mesh(sharedQuadGeo, shaderMat);
  mesh.userData.instanceId = id;
  billboard.add(mesh);

  // 柔和星光背晕
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture("rgba(255,250,235,0.85)", "rgba(246,217,137,0.28)", "rgba(246,217,137,0)"),
    color: spec.accent,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  aura.position.set(0, 0.85, -0.12);
  aura.scale.set(2.3, 2.3, 1);
  billboard.add(aura);

  // 3D 圣诞帽（可选）
  const hat = createSantaHat();
  billboard.add(hat);

  // 地面选中光环
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.74, 32),
    new THREE.MeshBasicMaterial({ color: spec.accent, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  root.add(ring);

  // 隐形宽碰撞球，让点击和手势抓取更灵敏
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.88, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.88;
  hitMesh.userData.instanceId = id;
  root.add(hitMesh);

  root.position.copy(startVec);
  root.scale.setScalar(scale);
  if (placement === "tree" && treeRoot) {
    treeRoot.add(root);
  } else {
    charGroup.add(root);
  }

  const inst = {
    id,
    typeId: spec.id,
    placement,
    name: spec.name,
    spec,
    root,
    billboard,
    mesh,
    shaderMat,
    baseTex,
    altTex,
    aura,
    hat,
    ring,
    hitMesh,
    homePos: startVec.clone(),
    pos: startVec.clone(),
    scatterPos: startVec.clone().multiplyScalar(2.15),
    scale,
    rotationY: rotY,
    visible: opts.visible ?? true,
    animated: opts.animated ?? true,
    santaHat: opts.santaHat ?? false,
    action: opts.action || "idle",
    squish: 0,
    squishVel: 0,
    tiltZ: 0,
    hover: 0,
    phase: Math.random() * Math.PI * 2,
  };
  hat.visible = inst.santaHat;
  root.visible = inst.visible;

  instances.push(inst);
  selectedId = id;
  triggerSquish(inst, -5.0);
  bus.emit("characters:changed");
  return inst;
}

export function removeCharacterInstance(id) {
  const idx = instances.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const inst = instances[idx];
  inst.root.parent?.remove(inst.root);
  inst.shaderMat.dispose();
  inst.aura.material.dispose();
  inst.ring.geometry.dispose();
  inst.ring.material.dispose();
  inst.hitMesh.geometry.dispose();
  inst.hitMesh.material.dispose();
  instances.splice(idx, 1);
  if (selectedId === id) selectedId = instances[0]?.id ?? null;
  bus.emit("characters:changed");
}

export function updateCharacterInstance(id, patch = {}) {
  const inst = instances.find((x) => x.id === id);
  if (!inst) return;
  if (patch.scale !== undefined) { inst.scale = patch.scale; inst.root.scale.setScalar(inst.scale); }
  if (patch.rotationY !== undefined) inst.rotationY = patch.rotationY;
  if (patch.x !== undefined) { inst.pos.x = patch.x; inst.homePos.x = patch.x; }
  if (patch.y !== undefined) { inst.pos.y = GROUND_Y + patch.y; inst.homePos.y = GROUND_Y + patch.y; }
  if (patch.z !== undefined) { inst.pos.z = patch.z; inst.homePos.z = patch.z; }
  if (patch.visible !== undefined) { inst.visible = patch.visible; inst.root.visible = inst.visible; }
  if (patch.animated !== undefined) inst.animated = patch.animated;
  if (patch.santaHat !== undefined) { inst.santaHat = patch.santaHat; inst.hat.visible = inst.santaHat; }
  if (patch.action !== undefined) {
    inst.action = patch.action;
    triggerSquish(inst, -4.2);
    audioEngine.play("bell", Math.random());
  }
  bus.emit("characters:changed");
}

export function triggerSquish(inst, impulse = -5.5) {
  if (inst) inst.squishVel += impulse;
}

export function triggerDominoWave(sourceInst = null) {
  const origin = sourceInst ? sourceInst.pos : new THREE.Vector3(0, GROUND_Y, 0);
  triggerLakeRipple(origin.x, origin.z);
  audioEngine.play("sparkle");
  for (const inst of instances) {
    if (!inst.visible) continue;
    const dist = inst.pos.distanceTo(origin);
    setTimeout(() => {
      triggerSquish(inst, inst.typeId === "naiwa" ? -7.2 : -5.5);
      inst.tiltZ += (Math.random() > 0.5 ? 1 : -1) * 0.28;
      audioEngine.play("squish", Math.min(1, dist / 10));
    }, Math.min(900, dist * 95));
  }
}

export function setPartyMode(on) {
  partyMode = !!on;
  if (partyMode) {
    audioEngine.play("party");
    triggerDominoWave(null);
    triggerStarBurst(new THREE.Vector3(0, 1.0, 0));
  }
  bus.emit("characters:changed");
  return partyMode;
}

export function setCharactersVisible(vis) {
  for (const inst of instances) {
    inst.visible = vis;
    inst.root.visible = vis;
  }
  bus.emit("characters:changed");
}

export function clearAllCharacters() {
  while (instances.length) removeCharacterInstance(instances[0].id);
  treeOrnamentIdx = 0;
  selectedId = null;
  bus.emit("characters:changed");
}

export function toggleCharacterPlacement(id) {
  const inst = instances.find((x) => x.id === id);
  if (!inst) return;
  const nextPlace = inst.placement === "tree" ? "ground" : "tree";
  const opts = {
    placement: nextPlace,
    santaHat: inst.santaHat,
    action: inst.action,
    animated: inst.animated,
    visible: inst.visible,
  };
  const typeId = inst.typeId;
  removeCharacterInstance(id);
  addCharacterInstance(typeId, opts);
}

export function resetDefaultCharacters() {
  clearAllCharacters();
  // 默认保持画面清爽（仅树下放 1 只奶蛙），树上挂谁完全由你在「角色图鉴」自由决定！
  addCharacterInstance("naiwa", { placement: "ground" });
  selectedId = instances[0]?.id ?? null;
  bus.emit("characters:changed");
}

export function exportCharactersState() {
  return instances.map((i) => ({
    typeId: i.typeId,
    position: [+i.homePos.x.toFixed(2), +(i.homePos.y - GROUND_Y).toFixed(2), +i.homePos.z.toFixed(2)],
    scale: +i.scale.toFixed(2),
    rotationY: +i.rotationY.toFixed(2),
    visible: i.visible,
    animated: i.animated,
    santaHat: i.santaHat,
    action: i.action,
  }));
}

export function importCharactersState(list) {
  if (!Array.isArray(list) || !list.length) return;
  while (instances.length) removeCharacterInstance(instances[0].id);
  for (const item of list) addCharacterInstance(item.typeId, item);
  bus.emit("characters:changed");
}

/* ============================================================
   四、手势实时 3D 交互（食指悬停星光棒 + 捏合真实抓取拖拽角色）
   ============================================================ */
function buildHandCursor() {
  handCursorGroup = new THREE.Group();
  handCursorCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.95 })
  );
  handCursorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.38, 28),
    new THREE.MeshBasicMaterial({ color: 0x83dfff, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture("rgba(255,255,255,1)", "rgba(246,217,137,0.5)", "rgba(246,217,137,0)"),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  glow.scale.set(1.8, 1.8, 1);
  handCursorGroup.add(handCursorCore, handCursorRing, glow);
  handCursorGroup.visible = false;
  scene.add(handCursorGroup);
}

function hitTestAtNormalized(nx, ny) {
  if (!charGroup || !camera) return null;
  pointerNDC.set(nx * 2 - 1, -(ny * 2 - 1));
  raycaster.setFromCamera(pointerNDC, camera);
  const targets = instances.filter((i) => i.visible).map((i) => i.root);
  const hits = raycaster.intersectObjects(targets, true);
  for (const h of hits) {
    const id = h.object.userData.instanceId;
    if (id) {
      const inst = instances.find((x) => x.id === id);
      if (inst && inst.visible) return inst;
    }
  }
  return null;
}

function projectHandToGround(nx, ny) {
  pointerNDC.set(nx * 2 - 1, -(ny * 2 - 1));
  raycaster.setFromCamera(pointerNDC, camera);
  const out = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(dragPlane, out)) {
    out.x = Math.max(-8.5, Math.min(8.5, out.x));
    out.z = Math.max(-8.5, Math.min(8.5, out.z));
    return out;
  }
  return null;
}

function updateHandInteraction(dt, time) {
  if (!handCursorGroup) return;

  // OK 手势边沿触发：星光爆发 + 全员庆祝
  if (gesture.okPulse !== lastGestureOkPulse) {
    lastGestureOkPulse = gesture.okPulse;
    triggerStarBurst(new THREE.Vector3(0, 1.2, 0));
    audioEngine.play("sparkle");
    for (const inst of instances) {
      triggerSquish(inst, -6.4);
      inst.action = "christmas";
    }
  }
  // ✌️ 剪刀手边沿触发：切换派对狂欢模式！
  if (gesture.peacePulse !== lastGesturePeacePulse) {
    lastGesturePeacePulse = gesture.peacePulse;
    setPartyMode(!partyMode);
  }
  // 👏 双手合掌撞击边沿触发：星光烟花大撞击波 + 全员多米诺弹跳摇晃！
  if (gesture.clapPulse !== lastGestureClapPulse) {
    lastGestureClapPulse = gesture.clapPulse;
    triggerStarBurst(new THREE.Vector3(0, 1.6, 0));
    triggerStarBurst(new THREE.Vector3(-2.5, 0.5, 2.5));
    triggerDominoWave(null);
    for (const inst of instances) {
      inst.tiltZ += (Math.random() > 0.5 ? 1 : -1) * 0.45;
      triggerSquish(inst, -8.2);
    }
  }
  if (gesture.handPresent && gesture.mode === "open" && lastGestureMode !== "open") {
    for (const inst of instances) {
      triggerSquish(inst, -4.0);
      if (inst.action === "idle") inst.action = "happy";
    }
  }
  if (gesture.handPresent && gesture.mode === "fist" && lastGestureMode !== "fist") {
    for (const inst of instances) {
      if (inst.action === "happy" || inst.action === "christmas") inst.action = "idle";
    }
  }
  lastGestureMode = gesture.mode;

  // 食指指向 / 捏合抓取：显示 3D 星光魔杖并真实抓取/拖拽角色！
  const showWand = gesture.handPresent && (gesture.point || gesture.pinch);
  handCursorGroup.visible = showWand;

  if (!showWand) {
    if (gestureGrabInst) {
      // 松开捏合：放下角色并产生 Q 弹回弹与湖面涟漪
      triggerSquish(gestureGrabInst, -6.5);
      triggerLakeRipple(gestureGrabInst.pos.x, gestureGrabInst.pos.z);
      audioEngine.play("bounce", 0.5);
      gestureGrabInst = null;
    }
    hoveredInst = null;
    return;
  }

  const hx = gesture.pinch ? gesture.pinchX : gesture.pointX;
  const hy = gesture.pinch ? gesture.pinchY : gesture.pointY;
  const groundPt = projectHandToGround(hx, hy);

  if (groundPt) {
    handCursorGroup.position.lerp(new THREE.Vector3(groundPt.x, GROUND_Y + 1.0, groundPt.z), 0.35);
    handCursorRing.lookAt(camera.position);
    handCursorRing.rotation.z = time * (gesture.pinch ? 4.5 : 2.0);
    handCursorRing.material.color.set(gesture.pinch ? 0xf6d989 : 0x83dfff);
    handCursorCore.scale.setScalar(gesture.pinch ? 1.35 : 0.9);
  }

  // 检测食指/捏合命中的角色
  const hit = hitTestAtNormalized(hx, hy);

  if (gesture.pinch) {
    if (!gestureGrabInst) {
      // 优先抓取命中角色，否则抓取离指尖最近的角色（半径 2.8 内）
      let pick = hit;
      if (!pick && groundPt) {
        let bestD = 3.8;
        for (const inst of instances) {
          if (!inst.visible) continue;
          const d = Math.hypot(inst.pos.x - groundPt.x, inst.pos.z - groundPt.z);
          if (d < bestD) { bestD = d; pick = inst; }
        }
      }
      if (pick) {
        gestureGrabInst = pick;
        selectedId = pick.id;
        triggerSquish(pick, 3.0);
        audioEngine.play("pickup");
        bus.emit("ui:toast", { msg: `👌 已抓起 ${pick.name} · 移动手掌自由拖拽`, dur: 1600 });
        bus.emit("characters:changed");
      }
    }
    if (gestureGrabInst && groundPt) {
      const vx = groundPt.x - gestureGrabInst.pos.x;
      gestureGrabInst.tiltZ = Math.max(-0.42, Math.min(0.42, -vx * 0.8));
      gestureGrabInst.pos.x += (groundPt.x - gestureGrabInst.pos.x) * 0.32;
      gestureGrabInst.pos.z += (groundPt.z - gestureGrabInst.pos.z) * 0.32;
      gestureGrabInst.pos.y = GROUND_Y + 0.65;
      gestureGrabInst.homePos.x = gestureGrabInst.pos.x;
      gestureGrabInst.homePos.z = gestureGrabInst.pos.z;
    }
  } else {
    // 非捏合：如果之前抓着角色，现在松手放下
    if (gestureGrabInst) {
      triggerSquish(gestureGrabInst, -6.5);
      triggerLakeRipple(gestureGrabInst.pos.x, gestureGrabInst.pos.z);
      audioEngine.play("bounce", 0.5);
      gestureGrabInst = null;
    }
    // 食指悬停互动：碰到角色立刻 Q 弹抖动 + 涟漪！
    if (hit && hit !== hoveredInst) {
      hoveredInst = hit;
      selectedId = hit.id;
      triggerSquish(hit, -5.2);
      triggerLakeRipple(hit.pos.x, hit.pos.z);
      audioEngine.play("squish", 0.5);
      bus.emit("characters:changed");
    } else if (!hit) {
      hoveredInst = null;
    }
  }
}

/* ============================================================
   五、每帧更新角色软体物理、360° 转台视角与动作
   ============================================================ */
function updateCharacter(inst, dt, time) {
  if (!inst.visible) return;

  const isSelected = inst.id === selectedId;
  const isHovered = inst === hoveredInst || inst === gestureGrabInst;
  inst.hover += ((isHovered ? 1 : 0) - inst.hover) * (1 - Math.exp(-dt * 10));
  inst.ring.material.opacity = isSelected ? 0.58 + 0.22 * Math.sin(time * 4) : inst.hover * 0.45;

  // 软体阻尼弹簧
  const stiffness = inst.typeId === "naiwa" ? 56 : 70;
  const damping = inst.typeId === "naiwa" ? 4.8 : 6.2;
  inst.squishVel += (-stiffness * inst.squish - damping * inst.squishVel) * dt;
  inst.squish += inst.squishVel * dt;
  inst.squish = Math.max(-0.55, Math.min(0.55, inst.squish));
  inst.tiltZ *= Math.exp(-dt * 6.5);

  // 动作参数计算
  const activeAction = partyMode ? "dance" : inst.action;
  const t = time + inst.phase;
  let hopY = 0;
  let wiggle = 0.028;
  let extraSquish = Math.sin(t * 2.2) * 0.04;
  if (inst.animated) {
    if (activeAction === "sway") { wiggle = 0.14; inst.tiltZ += Math.sin(t * 3.5) * 0.015; }
    else if (activeAction === "squat") { extraSquish = -0.22 * (0.5 + 0.5 * Math.sin(t * 3.4)); }
    else if (activeAction === "jump") { hopY = Math.abs(Math.sin(t * 5.0)) * 0.65; extraSquish = Math.sin(t * 5.0) * 0.14; }
    else if (activeAction === "happy" || activeAction === "christmas" || activeAction === "wave") { hopY = Math.abs(Math.sin(t * 4.6)) * 0.42; wiggle = 0.11; }
    else if (activeAction === "dance") { hopY = Math.abs(Math.sin(t * 6.0)) * 0.34; wiggle = 0.16; extraSquish = Math.sin(t * 6.0) * 0.12; }
    else if (activeAction === "float") { hopY = 0.48 + Math.sin(t * 2.1) * 0.22; wiggle = 0.07; }
    else if (activeAction === "sleep") { extraSquish = -0.1 + Math.sin(t * 1.2) * 0.04; wiggle = 0.01; }
  } else {
    wiggle = 0; extraSquish = 0;
  }

  // 位置更新：树上挂饰随粒子散开一起飘散绽放，地面角色支持握拳靠拢
  if (inst.placement === "tree") {
    const k = Math.max(0, Math.min(1, gesture.spread || 0));
    inst.pos.lerpVectors(inst.homePos, inst.scatterPos, k * 0.85);
    inst.root.position.set(inst.pos.x, inst.pos.y + Math.sin(t * 1.8) * 0.08 + hopY * 0.4, inst.pos.z);
    // 抵消 treeRoot 的旋转，让树上角色始终正面朝向相机！
    const worldPos = new THREE.Vector3();
    inst.root.getWorldPosition(worldPos);
    const camAz = Math.atan2(camera.position.x - worldPos.x, camera.position.z - worldPos.z);
    inst.billboard.rotation.y = camAz - (treeRoot ? treeRoot.rotation.y : 0);
    inst.billboard.rotation.z = inst.tiltZ + Math.sin(t * 2.1) * 0.06;
  } else {
    if (draggingInst !== inst && gestureGrabInst !== inst) {
      let tx = inst.homePos.x;
      let tz = inst.homePos.z;
      if (gesture.handPresent && gesture.mode === "fist") {
        tx *= 0.72;
        tz *= 0.72;
      }
      inst.pos.x += (tx - inst.pos.x) * (1 - Math.exp(-dt * 4.5));
      inst.pos.z += (tz - inst.pos.z) * (1 - Math.exp(-dt * 4.5));
      inst.pos.y += (inst.homePos.y - inst.pos.y) * (1 - Math.exp(-dt * 8));
    }
    inst.root.position.set(inst.pos.x, inst.pos.y + hopY, inst.pos.z);
    const dx = camera.position.x - inst.pos.x;
    const dz = camera.position.z - inst.pos.z;
    const camAzimuth = Math.atan2(dx, dz);
    inst.billboard.rotation.y = camAzimuth;
    inst.billboard.rotation.z = inst.tiltZ;
  }

  if (inst.spec.isTurntable) {
    let rel = camAzimuth - inst.rotationY;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    // rel = 0 => Front (frame 8), |rel| = PI => Back (frame 0)
    const angleNorm = 1.0 - Math.abs(rel) / Math.PI;
    inst.shaderMat.uniforms.uAngleIdx.value = angleNorm * 8.0;
    inst.shaderMat.uniforms.uFlipX.value = rel < 0 ? 1.0 : 0.0;
  }

  inst.shaderMat.uniforms.uSquish.value = inst.squish + extraSquish;
  inst.shaderMat.uniforms.uSwayPhase.value = t * 3.2;
  inst.shaderMat.uniforms.uWiggleAmp.value = wiggle;
  inst.shaderMat.uniforms.uHover.value = inst.hover;

  // 双姿态真实图片切换（奶蛙站立抱肚 <-> 功夫挥手；水豚噜噜招手 <-> 举手欢呼）
  if (inst.altTex && inst.baseTex && inst.shaderMat.uniforms.uMap) {
    const useAlt = activeAction === "wave" || activeAction === "happy" || activeAction === "christmas" ||
      (activeAction === "dance" && Math.sin(t * 2.5) > 0) || activeAction === "squat";
    inst.shaderMat.uniforms.uMap.value = useAlt ? inst.altTex : inst.baseTex;
  }
}

const CHAR_QUOTES = {
  naiwa: ["Q弹~ 别戳我肚子！", "奶蛙功夫挥手 ✦", "软fufu 圣诞快乐~", "捏我一下会回弹哦！"],
  chiikawa: ["呀哈~ 圣诞快乐！", "小可爱来贴贴 ✦", "好喜欢这棵星光树！"],
  capylulu: ["头顶橘子，松弛感拉满 🍊", "水豚噜噜祝你无内耗 ✦", "举手欢呼！圣诞快乐~"],
  dafeiyu: ["干饭时间到！🍚", "大肥鱼飘过来祝福你 ✦", "星光配白米饭真香~"],
  daodungou: ["我的刀盾！守护圣诞树 ⚔️", "呆滞但坚定地站岗中…", "刀盾合击！圣诞快乐 ✦"],
  mochadandan: ["抹茶能量 100% 满格！", "摇晃摇晃~ 圣诞蹦迪 ✦", "今天也要可可爱爱！"],
  baitiao: ["呼噜呼噜~ 圣诞快乐", "呆猫八条正在看着你 ✦", "软萌贴贴，好运连连~"],
  hajifeng: ["嗡嗡~ 哈吉蜂战术支援就位！🐝", "随身医疗背包已备好，平安喜乐 ✦", "起飞巡航圣诞树！圣诞快乐~"],
};

function spawnReactionBubble(inst, text) {
  if (!camera || !renderer) return;
  const worldPos = inst.root.position.clone();
  worldPos.y += 2.1 * inst.scale;
  const ndc = worldPos.project(camera);
  if (ndc.z > 1) return;
  const sx = (ndc.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-ndc.y * 0.5 + 0.5) * window.innerHeight;

  const el = document.createElement("div");
  el.className = "char-bubble";
  el.textContent = text;
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1900);
}

/* ============================================================
   六、鼠标点击戳肚子挤压 + 拖拽移动
   ============================================================ */
function bindMouseInteractions() {
  const dom = renderer.domElement;

  dom.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    pointerDownPos = { x: e.clientX, y: e.clientY };
    pointerMoved = false;
    const rect = dom.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const hit = hitTestAtNormalized(nx, ny);
    if (!hit) return;

    draggingInst = hit;
    selectedId = hit.id;
    controls.enabled = false;

    const pt = projectHandToGround(nx, ny);
    if (pt) dragOffset.copy(draggingInst.pos).sub(pt);
    triggerSquish(draggingInst, 2.8);
    audioEngine.play("pickup");
    bus.emit("characters:changed");
  });

  window.addEventListener("pointermove", (e) => {
    if (!draggingInst) return;
    if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) pointerMoved = true;
    if (!pointerMoved) return;

    const rect = dom.getBoundingClientRect();
    const pt = projectHandToGround((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    if (pt) {
      const nextX = Math.max(-8.5, Math.min(8.5, pt.x + dragOffset.x));
      const nextZ = Math.max(-8.5, Math.min(8.5, pt.z + dragOffset.z));
      draggingInst.tiltZ = Math.max(-0.42, Math.min(0.42, -(nextX - draggingInst.pos.x) * 0.9));
      draggingInst.pos.set(nextX, GROUND_Y + 0.45, nextZ);
      draggingInst.homePos.x = nextX;
      draggingInst.homePos.z = nextZ;
    }
  });

  window.addEventListener("pointerup", () => {
    if (!draggingInst) return;
    const inst = draggingInst;
    draggingInst = null;
    controls.enabled = true;

    if (!pointerMoved) {
      triggerSquish(inst, inst.typeId === "naiwa" ? -8.5 : -6.5);
      inst.tiltZ += (Math.random() > 0.5 ? 1 : -1) * 0.26;
      triggerLakeRipple(inst.pos.x, inst.pos.z);
      triggerStarBurst(new THREE.Vector3(inst.pos.x, inst.pos.y + 1.0, inst.pos.z));
      audioEngine.play("squish", inst.typeId === "naiwa" ? 0.35 : 0.65);

      const actions = inst.spec.actions;
      const nextAct = actions[(actions.findIndex((a) => a.id === inst.action) + 1) % actions.length];
      inst.action = nextAct.id;

      const quotes = CHAR_QUOTES[inst.typeId] || [`${inst.name} · ${nextAct.label}`];
      const quote = quotes[Math.floor(Math.random() * quotes.length)];
      spawnReactionBubble(inst, quote);

      // 连锁多米诺摇晃波：按距离依次传导给周围所有伙伴！
      for (const other of instances) {
        if (other.id === inst.id || !other.visible) continue;
        const dist = other.pos.distanceTo(inst.pos);
        setTimeout(() => {
          triggerSquish(other, -4.4);
          other.tiltZ += (Math.random() > 0.5 ? 1 : -1) * 0.22;
          triggerLakeRipple(other.pos.x, other.pos.z);
          audioEngine.play("bell", Math.min(1, dist / 12));
        }, Math.min(750, Math.round(dist * 95)));
      }
      bus.emit("ui:toast", { msg: `${inst.name}：${quote}`, dur: 2000 });
    } else {
      triggerSquish(inst, -6.2);
      triggerLakeRipple(inst.pos.x, inst.pos.z);
      audioEngine.play("bounce", 0.5);
    }
    bus.emit("characters:changed");
  });
}

export function initCharacterSystem() {
  if (initialized) return;
  initialized = true;

  charGroup = new THREE.Group();
  charGroup.scale.setScalar(0.001); // 开场先隐藏，随圣诞树入场动画尾声从无到有 Q 弹登场！
  scene.add(charGroup);
  let entrancePopped = false;
  bus.on("scene:entrance-progress", (p) => {
    if (!charGroup) return;
    const t = Math.max(0, Math.min(1, (p - 0.76) / 0.22));
    const eased = t * t * (3 - 2 * t);
    charGroup.scale.setScalar(Math.max(0.001, eased));
    if (p >= 0.88 && !entrancePopped) {
      entrancePopped = true;
      for (const inst of instances) triggerSquish(inst, -5.5);
    }
  });

  ensureNaiwaAtlas();
  buildHandCursor();
  resetDefaultCharacters();
  bindMouseInteractions();

  registerUpdateHook((dt, time) => {
    updateHandInteraction(dt, time);
    for (const inst of instances) updateCharacter(inst, dt, time);
  });

  console.log("✅ 真实角色图集 + MochiTree 360° 奶蛙软体 + 手势食指/抓取系统已就绪");
}
