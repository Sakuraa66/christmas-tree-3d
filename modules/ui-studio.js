// ============================================================
// modules/ui-studio.js — 高级视觉主题工坊 + 真实角色图鉴 + 摄像头一键启动 + 分享/贺卡
// 大众版 (christmas.html) 与专属版 (personal.html) 完全共用此模块
// ============================================================
import {
  THEMES, CORE_THEME_IDS, EXTRA_THEME_IDS, TREE_MODES, SCATTER_MODES,
} from "./themes.js";
import {
  applyTheme, updateVisualConfig, getVisualState, renderer, addPhoto,
  isThemeLocked, setThemeLocked, renderSnapshotFrame,
} from "../main.js";
import {
  CHARACTER_CATALOG,
  getCharacterInstances, getSelectedCharacterId, selectCharacter,
  addCharacterInstance, removeCharacterInstance, updateCharacterInstance,
  triggerDominoWave, setPartyMode, isPartyMode, resetDefaultCharacters,
  clearAllCharacters, toggleCharacterPlacement,
  exportCharactersState, importCharactersState,
} from "./characters.js";
import { audioEngine } from "./audio.js";
import { startShowcase, stopShowcase, isShowcasePlaying } from "./showcase.js";
import { bus, photos } from "../store.js";

let displayMode = window.XMAS_MODE === "personal" ? "personal" : "public";
const isPersonalPage = () => displayMode === "personal";

const greetingState = {
  title: "Merry Christmas",
  to: "Alice",
  from: "Tom",
  wish: "Wish you a wonderful Christmas!",
};

function parsePersonalParams() {
  const sp = new URLSearchParams(window.location.search);
  const modeParam = (sp.get("mode") || "").toLowerCase();
  if (modeParam === "personal") displayMode = "personal";
  else if (modeParam === "public") displayMode = "public";
  else if (sp.get("to") || sp.get("from") || sp.get("wish")) displayMode = "personal";

  if (sp.get("to")) greetingState.to = sp.get("to").slice(0, 60);
  if (sp.get("from")) greetingState.from = sp.get("from").slice(0, 60);
  if (sp.get("wish")) greetingState.wish = sp.get("wish").slice(0, 240);
  if (sp.get("title")) greetingState.title = sp.get("title").slice(0, 80);
  const themeParam = (sp.get("theme") || "").toLowerCase();
  return THEMES[themeParam] ? themeParam : "gold";
}

function setDisplayMode(mode) {
  displayMode = mode === "personal" ? "personal" : "public";
  renderPersonalCard();
  syncModeUI();
}

function syncModeUI() {
  const isP = isPersonalPage();
  document.getElementById("sh-mode-public")?.classList.toggle("sd-btn--accent", !isP);
  document.getElementById("sh-mode-personal")?.classList.toggle("sd-btn--accent", isP);
  const qBtn = document.getElementById("quick-mode-btn");
  const qLbl = document.getElementById("quick-mode-label");
  if (qBtn) qBtn.classList.toggle("is-active", isP);
  if (qLbl) qLbl.textContent = isP ? "私人专属" : "全体公开";
}

function renderPersonalCard() {
  const banner = document.getElementById("personal-banner");
  const dedication = document.getElementById("dedication");
  if (!banner) return;

  if (isPersonalPage()) {
    banner.hidden = false;
    if (dedication) dedication.style.display = "none";
    document.getElementById("pb-title").textContent = greetingState.to
      ? `${greetingState.title}, ${greetingState.to}`
      : greetingState.title;
    document.getElementById("pb-from").textContent = greetingState.from
      ? `From ${greetingState.from}`
      : "";
    document.getElementById("pb-wish").textContent = greetingState.wish;
  } else {
    banner.hidden = true;
    if (dedication) dedication.style.display = "";
  }
}

/* ============================================================
   一、注入 Studio 抽屉、摄像头快捷激活条与弹窗 DOM
   ============================================================ */
function injectStudioDOM() {
  const host = document.getElementById("experience");
  if (!host || document.getElementById("studio-root")) return;

  const wrap = document.createElement("div");
  wrap.id = "studio-root";
  wrap.innerHTML = `
    <!-- 显眼的快捷操作胶囊：一键播放生成演示动画 + 开启摄像头手势 -->
    <div class="cam-cta-group" id="cam-cta-group">
      <button class="cam-cta cam-cta--demo" id="showcase-cta-btn" type="button" title="无需摄像头，一键播放圣诞树生成与全部特效演示动画">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>
        <span id="showcase-cta-label">播放圣诞树生成演示</span>
      </button>
      <button class="cam-cta" id="cam-cta-btn" type="button" title="点击授权摄像头，用手势实时操控圣诞树与角色">
        <span class="cam-cta__dot"></span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
          <rect x="2.5" y="6.5" width="13" height="11" rx="2"/><path d="M15.5 10l6-3v10l-6-3z"/>
        </svg>
        <span>开启摄像头手势</span>
      </button>
    </div>

    <!-- 专属版个性化祝福卡片（仅 personal.html 显示） -->
    <aside class="personal-banner" id="personal-banner" hidden>
      <div class="pb-kicker">✦ Exclusive Edition</div>
      <h2 class="pb-title" id="pb-title">Merry Christmas, Alice</h2>
      <div class="pb-from" id="pb-from">From Tom</div>
      <div class="pb-rule"><span></span><i>✦</i><span></span></div>
      <p class="pb-wish" id="pb-wish">Wish you a wonderful Christmas!</p>
      <button class="pb-edit-btn" id="pb-edit-btn" type="button">编辑祝福与姓名</button>
    </aside>

    <!-- 左下角奢华极简主题与派对控制坞 -->
    <div class="theme-quickbar" id="theme-quickbar" aria-label="快捷主题切换">
      ${CORE_THEME_IDS.map((id) => {
        const t = THEMES[id];
        return `<button class="tq-btn" data-theme="${id}" title="${t.name} · ${t.zhName}">
          <span class="tq-dot" style="background:linear-gradient(135deg,${t.primary},${t.highlight})"></span>
          <span>${t.zhName}</span>
        </button>`;
      }).join("")}
      <button class="tq-btn" id="quick-lock-theme-btn" title="锁定当前主题，防止手势或演示自动变色">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>
        <span id="quick-lock-label">锁定主题</span>
      </button>
      <span class="tq-sep"></span>
      <button class="tq-btn tq-party" id="quick-party-btn" title="开启多角色派对模式">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3l2.2 5.2L20 10l-5.8 1.8L12 17l-2.2-5.2L4 10l5.8-1.8L12 3z"/></svg>
        <span>派对</span>
      </button>
      <button class="tq-btn" id="quick-domino-btn" title="触发多米诺摇晃波">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/></svg>
        <span>多米诺</span>
      </button>
      <button class="tq-btn" id="quick-mode-btn" title="一键切换全体公开模式与私人专属祝福模式">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 000-7.8z"/></svg>
        <span id="quick-mode-label">全体公开</span>
      </button>
      <span class="tq-sep"></span>
      <span class="fps-badge" id="fps-badge" title="实时渲染帧率">-- FPS</span>
    </div>

    <!-- 1. 主题与实时颜色编辑器抽屉 -->
    <section class="studio-drawer" id="theme-drawer" aria-label="主题与颜色编辑器">
      <div class="sd-head">
        <div>
          <div class="sd-eyebrow">ATELIER · COLOR &amp; FORM</div>
          <h2>主题 · 树体形态 · 实时调色</h2>
        </div>
        <button class="sd-close" data-close="theme-drawer" aria-label="关闭">×</button>
      </div>
      <div class="sd-body">
        <div class="sd-section">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div class="sd-label" style="margin:0;">四套高定圣诞主题</div>
            <button class="sd-btn sd-btn--accent" id="drawer-lock-theme-btn" type="button" style="padding:5px 11px;font-size:11.5px;">🔓 锁定当前主题</button>
          </div>
          <div class="sd-theme-grid">
            ${CORE_THEME_IDS.map((id) => {
              const t = THEMES[id];
              return `<button class="sd-theme-card" data-theme="${id}">
                <span class="sd-swatch" style="background:linear-gradient(135deg,${t.bg} 8%,${t.primary} 52%,${t.highlight} 100%)"></span>
                <b>${t.name}</b><small>${t.zhName}</small>
              </button>`;
            }).join("")}
          </div>
          <div class="sd-label" style="margin-top:12px">扩展艺术主题</div>
          <div class="sd-chip-row">
            ${EXTRA_THEME_IDS.map((id) => {
              const t = THEMES[id];
              return `<button class="sd-chip" data-theme="${id}">${t.zhName}</button>`;
            }).join("")}
          </div>
        </div>

        <div class="sd-section">
          <div class="sd-label">树体艺术形态</div>
          <div class="sd-chip-row" id="tree-mode-row">
            ${TREE_MODES.map((m) => `<button class="sd-chip" data-tree-mode="${m.id}" title="${m.desc}">${m.name}</button>`).join("")}
          </div>
          <div class="sd-label" style="margin-top:12px">张开手掌散开形态</div>
          <div class="sd-chip-row" id="scatter-mode-row">
            ${SCATTER_MODES.map((m) => `<button class="sd-chip" data-scatter-mode="${m.id}">${m.name}</button>`).join("")}
          </div>
        </div>

        <div class="sd-section">
          <div class="sd-label">实时颜色编辑器</div>
          <div class="sd-color-grid">
            <label><span>背景色</span><input type="color" id="col-bg"></label>
            <label><span>树体主色</span><input type="color" id="col-primary"></label>
            <label><span>渐变辅色</span><input type="color" id="col-secondary"></label>
            <label><span>粒子高光</span><input type="color" id="col-highlight"></label>
            <label><span>装饰物色</span><input type="color" id="col-ornament"></label>
            <label><span>树顶星光</span><input type="color" id="col-star"></label>
          </div>
        </div>

        <div class="sd-section">
          <div class="sd-label">光影与粒子参数</div>
          <div class="sd-slider-row"><span>曝光 / 辉光</span><input type="range" id="sl-glow" min="0.7" max="1.8" step="0.05"><b id="val-glow">1.15</b></div>
          <div class="sd-slider-row"><span>Bloom 亮度</span><input type="range" id="sl-bloom" min="0.5" max="1.8" step="0.05"><b id="val-bloom">1.00</b></div>
          <div class="sd-slider-row"><span>粒子密度</span><input type="range" id="sl-density" min="0.25" max="1.0" step="0.05"><b id="val-density">100%</b></div>
          <div class="sd-slider-row"><span>动画速度</span><input type="range" id="sl-speed" min="0.2" max="2.2" step="0.1"><b id="val-speed">1.0x</b></div>
        </div>

        <div class="sd-section">
          <div class="sd-label">环境特效与性能</div>
          <div class="sd-toggle-grid">
            <label><input type="checkbox" id="fx-aurora" checked> 极光穹顶</label>
            <label><input type="checkbox" id="fx-lake" checked> 黑曜镜面湖</label>
            <label><input type="checkbox" id="fx-snow" checked> 飘雪粒子</label>
            <label><input type="checkbox" id="fx-meteors" checked> 夜空流星</label>
            <label><input type="checkbox" id="fx-ornaments" checked> 玻璃彩球</label>
            <label><input type="checkbox" id="fx-gifts" checked> 树下礼盒</label>
          </div>
          <div class="sd-label" style="margin-top:12px">帧率与画质档位（解决卡顿）</div>
          <div class="sd-chip-row">
            <button class="sd-chip" id="perf-turbo">极致高帧 60-120FPS</button>
            <button class="sd-chip" id="perf-high">均衡高画质 60FPS</button>
            <button class="sd-chip" id="perf-cinema">电影全特效</button>
            <button class="sd-chip" id="perf-eco">节能省电</button>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. Character Gallery 角色图鉴抽屉（带真实角色高清预览图） -->
    <section class="studio-drawer" id="gallery-drawer" aria-label="角色图鉴与编辑器">
      <div class="sd-head">
        <div>
          <div class="sd-eyebrow">CHARACTER GALLERY</div>
          <h2>七位卡通角色图鉴</h2>
        </div>
        <button class="sd-close" data-close="gallery-drawer" aria-label="关闭">×</button>
      </div>
      <div class="sd-body">
        <div class="sd-tip">点击角色可触发软体挤压与动作；拖拽或用<b>摄像头捏合手势</b>可直接在 3D 空间抓起并移动角色！</div>

        <div class="sd-party-bar">
          <button class="sd-btn sd-btn--accent" id="gal-party-btn">开启派对模式</button>
          <button class="sd-btn" id="gal-domino-btn">多米诺</button>
          <button class="sd-btn" id="gal-clear-btn">清空全部</button>
          <button class="sd-btn" id="gal-reset-btn">恢复默认</button>
        </div>

        <div class="sd-section">
          <div class="sd-label">全部 8 位角色（真实素材 · 点击自由挂树上或放树下）</div>
          <div class="sd-char-grid" id="char-catalog-grid">
            ${CHARACTER_CATALOG.map((c) => `
              <div class="sd-char-card">
                <div class="sd-char-top">
                  <img class="sd-char-thumb" src="${c.thumb}" alt="${c.name}" loading="lazy">
                  <div class="sd-char-info">
                    <b>${c.name}</b>
                    <small>${c.tag}</small>
                    <div class="sd-char-meta">${c.author} · ${c.license}</div>
                  </div>
                  <div class="sd-char-btns">
                    <button class="sd-add-btn" data-add-char="${c.id}" data-place="tree">+ 挂树上</button>
                    <button class="sd-add-btn" data-add-char="${c.id}" data-place="ground">+ 树下</button>
                  </div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="sd-section">
          <div class="sd-label">场景中的角色实例 (<span id="char-inst-count">0</span>)</div>
          <div class="sd-inst-list" id="char-inst-list"></div>
        </div>

        <div class="sd-section" id="char-inspector" hidden>
          <div class="sd-label">选中角色编辑：<span id="insp-name"></span></div>
          <div class="sd-chip-row" id="insp-actions"></div>
          <div class="sd-slider-row" style="margin-top:8px"><span>缩放</span><input type="range" id="insp-scale" min="0.5" max="2.4" step="0.05"><b id="insp-scale-v">1.0</b></div>
          <div class="sd-slider-row"><span>旋转</span><input type="range" id="insp-rot" min="-3.14" max="3.14" step="0.05"><b id="insp-rot-v">0°</b></div>
          <div class="sd-slider-row"><span>左右 X</span><input type="range" id="insp-x" min="-8" max="8" step="0.1"><b id="insp-x-v">0</b></div>
          <div class="sd-slider-row"><span>高度 Y</span><input type="range" id="insp-y" min="0" max="5" step="0.1"><b id="insp-y-v">0</b></div>
          <div class="sd-slider-row"><span>前后 Z</span><input type="range" id="insp-z" min="-8" max="8" step="0.1"><b id="insp-z-v">0</b></div>
          <div class="sd-toggle-grid" style="margin-top:8px">
            <label><input type="checkbox" id="insp-vis" checked> 显示角色</label>
            <label><input type="checkbox" id="insp-anim" checked> 启用动画</label>
            <label><input type="checkbox" id="insp-hat"> 佩戴圣诞帽</label>
          </div>
          <div class="sm-actions" style="margin-top:10px">
            <button class="sd-btn sd-btn--accent" id="insp-toggle-place" style="flex:1">切换：挂树上 ↔ 放地面</button>
            <button class="sd-btn sd-btn--danger" id="insp-del">删除</button>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. 分享 / 专属祝福编辑 / 保存贺卡 / JSON 导入导出弹窗 -->
    <div class="studio-modal" id="share-modal" role="dialog" aria-modal="true" aria-label="分享与贺卡">
      <div class="sm-scrim" data-close="share-modal"></div>
      <div class="sm-card">
        <div class="sd-head">
          <div>
            <div class="sd-eyebrow">SHARE &amp; GREETING CARD</div>
            <h2>专属祝福 · 分享 · 保存贺卡</h2>
          </div>
          <button class="sd-close" data-close="share-modal" aria-label="关闭">×</button>
        </div>
        <div class="sd-body">
          <div class="sd-section">
            <div class="sd-label">场景模式（全体公开 ↔ 私人专属，合二为一自由切换）</div>
            <div class="sm-actions" style="margin-bottom:10px">
              <button class="sd-btn sd-btn--accent" id="sh-mode-public" type="button">全体公开模式</button>
              <button class="sd-btn" id="sh-mode-personal" type="button">私人专属祝福模式</button>
            </div>
            <div class="sd-label">定制专属圣诞祝福（编辑姓名与祝福后可一键生成专属链接）</div>
            <div class="sm-form">
              <label><span>祝福标题</span><input type="text" id="sh-title" placeholder="Merry Christmas"></label>
              <label><span>收件人 (to)</span><input type="text" id="sh-to" placeholder="Alice"></label>
              <label><span>发送者 (from)</span><input type="text" id="sh-from" placeholder="Tom"></label>
              <label><span>自定义祝福 (wish)</span><textarea id="sh-wish" rows="2" placeholder="Wish you a wonderful Christmas!"></textarea></label>
            </div>
            <div class="sm-actions">
              <button class="sd-btn sd-btn--accent" id="sh-apply">应用为私人专属</button>
              <button class="sd-btn" id="sh-copy-url">复制专属链接</button>
              <button class="sd-btn" id="sh-copy-public">复制全体链接</button>
            </div>
          </div>

          <div class="sd-section">
            <div class="sd-label">保存高清贺卡 &amp; 完整场景存档（JSON）</div>
            <div class="sm-actions">
              <button class="sd-btn sd-btn--accent" id="sh-save-card">保存高清贺卡 PNG</button>
              <button class="sd-btn" id="sh-export-json">导出 JSON</button>
              <button class="sd-btn" id="sh-import-json">导入 JSON</button>
              <input type="file" id="sh-json-file" accept=".json,application/json" hidden>
            </div>
            <p class="sd-char-meta" style="margin-top:8px">照片与长祝福不塞入 URL，可通过 JSON 完整导入导出。</p>
          </div>
        </div>
      </div>
    </div>
  `;
  host.appendChild(wrap);
}

/* ============================================================
   二、极细线条 SVG 顶栏按钮（去除杂乱 emoji，高级美术馆质感）
   ============================================================ */
function injectTopbarButtons() {
  const nav = document.querySelector(".top-actions");
  if (!nav || document.getElementById("theme-studio-btn")) return;

  const frag = document.createDocumentFragment();
  const makeBtn = (id, label, title, svgPath) => {
    const b = document.createElement("button");
    b.className = "icon-btn icon-btn--wide";
    b.id = id;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${svgPath}</svg><span>${label}</span>`;
    return b;
  };
  const sep = () => { const s = document.createElement("span"); s.className = "action-rule"; return s; };

  frag.appendChild(makeBtn("theme-studio-btn", "主题", "主题与实时颜色编辑器",
    `<circle cx="12" cy="12" r="8.5"/><circle cx="9.5" cy="9.5" r="1.2" fill="currentColor"/><circle cx="14.5" cy="9.5" r="1.2" fill="currentColor"/><circle cx="10" cy="14.5" r="1.2" fill="currentColor"/>`));
  frag.appendChild(makeBtn("gallery-studio-btn", "角色", "角色图鉴与软体互动",
    `<circle cx="12" cy="8.5" r="3.5"/><path d="M5.5 19.5c1-3.8 3.6-5.5 6.5-5.5s5.5 1.7 6.5 5.5"/>`));
  frag.appendChild(makeBtn("audio-studio-btn", "音乐", "开启/关闭星穹八音盒与圣诞音乐（默认关闭）",
    `<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>`));
  frag.appendChild(makeBtn("track-studio-btn", "切歌", "切换圣诞音乐曲目（冬夜星穹 / 铃儿响叮当 / 平安夜 / 祝你圣诞快乐）",
    `<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>`));
  frag.appendChild(makeBtn("snapshot-studio-btn", "留影", "一键定格当前 3D 圣诞树高清留影 PNG",
    `<path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>`));
  frag.appendChild(makeBtn("share-studio-btn", "分享", "分享链接 · 保存贺卡 · JSON 存档",
    `<path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M12 3v12M8 7l4-4 4 4"/>`));
  frag.appendChild(sep());

  nav.insertBefore(frag, nav.firstChild);
}

/* ============================================================
   三、同步主题 CSS 变量与 UI 状态
   ============================================================ */
function closeAllDrawers() {
  ["theme-drawer", "gallery-drawer", "share-modal"].forEach((id) => {
    document.getElementById(id)?.classList.remove("is-open");
  });
}

function toggleDrawer(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const willOpen = !el.classList.contains("is-open");
  closeAllDrawers();
  if (willOpen) el.classList.add("is-open");
}

function syncVisualUI() {
  const s = getVisualState();
  const th = THEMES[s.themeId] || THEMES.gold;
  const rootEl = document.documentElement;
  rootEl.style.setProperty("--theme-accent", s.highlight);
  rootEl.style.setProperty("--theme-primary", s.primary);
  rootEl.style.setProperty("--theme-bg", s.bg);
  rootEl.style.setProperty("--theme-glow", th.uiGlow || "rgba(246,217,137,0.35)");
  rootEl.style.setProperty("--gold", s.highlight);
  rootEl.style.setProperty("--gold-bright", s.star);

  const locked = isThemeLocked();
  const lockBtn = document.getElementById("quick-lock-theme-btn");
  const lockLbl = document.getElementById("quick-lock-label");
  if (lockBtn) lockBtn.classList.toggle("is-active", locked);
  if (lockLbl) lockLbl.textContent = locked ? "已锁定" : "锁定主题";
  const drawerLockBtn = document.getElementById("drawer-lock-theme-btn");
  if (drawerLockBtn) {
    drawerLockBtn.textContent = locked ? "🔒 已锁定当前主题（点击解锁）" : "🔓 锁定当前主题配色";
    drawerLockBtn.classList.toggle("is-active", locked);
  }

  document.querySelectorAll("[data-theme]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.theme === s.themeId);
  });
  document.querySelectorAll("[data-tree-mode]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.treeMode === s.treeMode);
  });
  document.querySelectorAll("[data-scatter-mode]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.scatterMode === s.scatterMode);
  });
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  setVal("col-bg", s.bg);
  setVal("col-primary", s.primary);
  setVal("col-secondary", s.secondary);
  setVal("col-highlight", s.highlight);
  setVal("col-ornament", s.ornament);
  setVal("col-star", s.star);

  setVal("sl-glow", s.glow);
  setVal("sl-bloom", s.bloom);
  setVal("sl-density", s.particleDensity);
  setVal("sl-speed", s.animSpeed);
  const setText = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  setText("val-glow", Number(s.glow).toFixed(2));
  setText("val-bloom", Number(s.bloom).toFixed(2));
  setText("val-density", Math.round(s.particleDensity * 100) + "%");
  setText("val-speed", Number(s.animSpeed).toFixed(1) + "x");

  ["aurora", "lake", "snow", "meteors", "ornaments", "gifts"].forEach((k) => {
    const cb = document.getElementById("fx-" + k);
    if (cb) cb.checked = !!s.effects[k];
  });
  document.getElementById("perf-turbo")?.classList.toggle("is-active", s.performance === "turbo");
  document.getElementById("perf-high")?.classList.toggle("is-active", s.performance === "high");
  document.getElementById("perf-cinema")?.classList.toggle("is-active", s.performance === "cinema");
  document.getElementById("perf-eco")?.classList.toggle("is-active", s.performance === "eco");
}

function syncCharacterUI() {
  const list = getCharacterInstances();
  const selId = getSelectedCharacterId();
  const party = isPartyMode();

  const pBtn1 = document.getElementById("gal-party-btn");
  const pBtn2 = document.getElementById("quick-party-btn");
  if (pBtn1) {
    pBtn1.textContent = party ? "停止派对模式" : "开启派对模式";
    pBtn1.classList.toggle("is-active", party);
  }
  if (pBtn2) pBtn2.classList.toggle("is-active", party);

  const countEl = document.getElementById("char-inst-count");
  if (countEl) countEl.textContent = String(list.length);

  const listEl = document.getElementById("char-inst-list");
  if (listEl) {
    listEl.innerHTML = "";
    list.forEach((inst) => {
      const chip = document.createElement("button");
      chip.className = "sd-inst-chip" + (inst.id === selId ? " is-active" : "");
      chip.innerHTML = `<img src="${inst.spec.thumb}" alt=""><span>${inst.name} #${inst.id}</span>`;
      chip.addEventListener("click", () => selectCharacter(inst.id));
      listEl.appendChild(chip);
    });
  }

  const insp = document.getElementById("char-inspector");
  const sel = list.find((x) => x.id === selId);
  if (!insp) return;
  if (!sel) { insp.hidden = true; return; }
  insp.hidden = false;
  document.getElementById("insp-name").textContent = `${sel.name} #${sel.id}`;

  const actRow = document.getElementById("insp-actions");
  actRow.innerHTML = "";
  sel.spec.actions.forEach((a) => {
    const b = document.createElement("button");
    b.className = "sd-chip" + (sel.action === a.id ? " is-active" : "");
    b.textContent = a.label;
    b.addEventListener("click", () => updateCharacterInstance(sel.id, { action: a.id }));
    actRow.appendChild(b);
  });

  const groundY = -4.96;
  document.getElementById("insp-scale").value = sel.scale;
  document.getElementById("insp-scale-v").textContent = sel.scale.toFixed(2);
  document.getElementById("insp-rot").value = sel.rotationY;
  document.getElementById("insp-rot-v").textContent = Math.round((sel.rotationY * 180) / Math.PI) + "°";
  document.getElementById("insp-x").value = sel.homePos.x;
  document.getElementById("insp-x-v").textContent = sel.homePos.x.toFixed(1);
  document.getElementById("insp-y").value = Math.max(0, sel.homePos.y - groundY);
  document.getElementById("insp-y-v").textContent = Math.max(0, sel.homePos.y - groundY).toFixed(1);
  document.getElementById("insp-z").value = sel.homePos.z;
  document.getElementById("insp-z-v").textContent = sel.homePos.z.toFixed(1);
  document.getElementById("insp-vis").checked = sel.visible;
  document.getElementById("insp-anim").checked = sel.animated;
  document.getElementById("insp-hat").checked = sel.santaHat;
}

/* ============================================================
   四、保存高清贺卡 PNG & 分享链接 & JSON 导入导出
   ============================================================ */
function buildPersonalShareUrl() {
  const url = new URL("./index.html", window.location.href);
  url.searchParams.set("mode", "personal");
  if (greetingState.to) url.searchParams.set("to", greetingState.to);
  if (greetingState.from) url.searchParams.set("from", greetingState.from);
  if (greetingState.wish) url.searchParams.set("wish", greetingState.wish);
  if (greetingState.title && greetingState.title !== "Merry Christmas") {
    url.searchParams.set("title", greetingState.title);
  }
  url.searchParams.set("theme", getVisualState().themeId);
  return url.toString();
}

function buildPublicShareUrl() {
  const url = new URL("./index.html", window.location.href);
  url.searchParams.set("mode", "public");
  url.searchParams.set("theme", getVisualState().themeId);
  return url.toString();
}

function takeCleanSnapshot() {
  const glCanvas = renderer?.domElement || document.getElementById("scene-canvas");
  if (!glCanvas) return;

  // 胶片快门闪光反馈 + 清脆星光铃音
  const flash = document.createElement("div");
  flash.style.cssText = "position:fixed;inset:0;z-index:9998;background:#fff;opacity:0.52;pointer-events:none;transition:opacity 0.32s ease;";
  document.body.appendChild(flash);
  requestAnimationFrame(() => { flash.style.opacity = "0"; });
  setTimeout(() => flash.remove(), 360);
  audioEngine.playTierNote(0.88);

  renderSnapshotFrame();
  const w = glCanvas.width || window.innerWidth;
  const h = glCanvas.height || window.innerHeight;
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  const ctx = out.getContext("2d");
  ctx.drawImage(glCanvas, 0, 0, w, h);

  // 右下角极简美术馆留影角标
  const vs = getVisualState();
  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255, 248, 232, 0.78)";
  ctx.font = `400 ${Math.max(14, Math.round(w * 0.013))}px "Cormorant Garamond","Georgia","Noto Serif SC",serif`;
  const tag = isPersonalPage() && greetingState.to
    ? `NOEL 2026 · For ${greetingState.to}`
    : "NOEL 2026 · A Christmas Wish";
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 10;
  ctx.fillText(tag, w - Math.round(w * 0.025), h - Math.round(h * 0.032));
  ctx.restore();

  const a = document.createElement("a");
  a.download = `christmas-tree-snapshot-${vs.themeId}-${Date.now().toString().slice(-5)}.png`;
  a.href = out.toDataURL("image/png");
  a.click();
  bus.emit("ui:toast", { msg: "📸 留影已定格并保存为高清 PNG ✦", dur: 2400 });
}

function saveGreetingCardPNG() {
  const glCanvas = renderer?.domElement || document.getElementById("scene-canvas");
  if (!glCanvas) return;

  const w = 1440, h = 960;
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  const ctx = out.getContext("2d");

  const vs = getVisualState();
  ctx.fillStyle = vs.bg;
  ctx.fillRect(0, 0, w, h);

  const sr = glCanvas.width / Math.max(1, glCanvas.height);
  const dr = w / h;
  let sw = glCanvas.width, sh = glCanvas.height, sx = 0, sy = 0;
  if (sr > dr) { sw = sh * dr; sx = (glCanvas.width - sw) / 2; }
  else { sh = sw / dr; sy = (glCanvas.height - sh) / 2; }
  renderSnapshotFrame();
  ctx.drawImage(glCanvas, sx, sy, sw, sh, 0, 0, w, h);

  ctx.strokeStyle = vs.highlight;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.65;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.globalAlpha = 1;

  const grad = ctx.createLinearGradient(0, h - 280, 0, h);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,0.75)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, h - 280, w, 280);

  ctx.textAlign = "center";
  ctx.fillStyle = vs.star;
  ctx.font = '500 46px "Cormorant Garamond","Georgia","Noto Serif SC",serif';
  const headline = isPersonalPage() && greetingState.to
    ? `${greetingState.title}, ${greetingState.to}`
    : "Merry Christmas · 圣诞快乐";
  ctx.fillText(headline, w / 2, h - 140);

  ctx.fillStyle = vs.highlight;
  ctx.font = '400 24px "Noto Serif SC","Songti SC",serif';
  ctx.fillText(isPersonalPage() ? greetingState.wish : "愿这一树星光，落进你的掌心", w / 2, h - 92);

  if (isPersonalPage() && greetingState.from) {
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = 'italic 22px "Cormorant Garamond","Georgia",serif';
    ctx.fillText(`From ${greetingState.from}`, w / 2, h - 52);
  }

  const a = document.createElement("a");
  a.download = `christmas-card-${vs.themeId}.png`;
  a.href = out.toDataURL("image/png");
  a.click();
  bus.emit("ui:toast", { msg: "高清圣诞贺卡 PNG 已保存 ✦", dur: 2600 });
}

function exportSceneJSON() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    greeting: { ...greetingState },
    visual: getVisualState(),
    characters: exportCharactersState(),
    photos: photos.map((p) => ({ src: p.src, caption: p.caption })),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `christmas-tree-scene-${Date.now()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  bus.emit("ui:toast", { msg: "完整场景与祝福已导出为 JSON ✦", dur: 2600 });
}

function importSceneJSON(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.greeting) { Object.assign(greetingState, data.greeting); renderPersonalCard(); syncShareForm(); }
      if (data.visual) updateVisualConfig(data.visual);
      if (Array.isArray(data.characters)) importCharactersState(data.characters);
      if (Array.isArray(data.photos)) data.photos.forEach((p) => { if (p.src) addPhoto(p.src, p.caption); });
      syncVisualUI(); syncCharacterUI();
      bus.emit("ui:toast", { msg: "已成功导入 JSON 圣诞场景 ✦", dur: 2600 });
    } catch (err) {
      bus.emit("ui:toast", { msg: "JSON 文件格式无效", dur: 2600 });
    }
  };
  reader.readAsText(file);
}

function syncShareForm() {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
  set("sh-title", greetingState.title);
  set("sh-to", greetingState.to);
  set("sh-from", greetingState.from);
  set("sh-wish", greetingState.wish);
}

function bindEvents() {
  // 一键播放/停止「圣诞树生成演示动画」（无需摄像头！）
  document.getElementById("showcase-cta-btn")?.addEventListener("click", () => {
    if (isShowcasePlaying()) stopShowcase();
    else startShowcase();
  });
  bus.on("showcase:changed", (playing) => {
    const lbl = document.getElementById("showcase-cta-label");
    const btn = document.getElementById("showcase-cta-btn");
    if (lbl) lbl.textContent = playing ? "停止演示动画" : "播放圣诞树生成演示";
    if (btn) btn.classList.toggle("is-active", playing);
  });

  // 显眼摄像头 CTA 按钮 -> 直接触发原摄像头启动流程
  document.getElementById("cam-cta-btn")?.addEventListener("click", () => {
    bus.emit("camera:request-start");
  });
  bus.on("camera:started", () => {
    const cta = document.getElementById("cam-cta-btn");
    if (cta) cta.classList.add("is-hidden");
  });

  document.getElementById("snapshot-studio-btn")?.addEventListener("click", takeCleanSnapshot);
  bus.on("tree:tier-clicked", ({ hNorm }) => {
    audioEngine.playTierNote(hNorm);
  });

  document.getElementById("theme-studio-btn")?.addEventListener("click", () => toggleDrawer("theme-drawer"));
  document.getElementById("gallery-studio-btn")?.addEventListener("click", () => toggleDrawer("gallery-drawer"));
  document.getElementById("share-studio-btn")?.addEventListener("click", () => { syncShareForm(); toggleDrawer("share-modal"); });
  document.getElementById("pb-edit-btn")?.addEventListener("click", () => { syncShareForm(); toggleDrawer("share-modal"); });

  const audioBtn = document.getElementById("audio-studio-btn");
  const trackBtn = document.getElementById("track-studio-btn");
  audioBtn?.addEventListener("click", () => {
    const on = audioEngine.toggleAudio();
    const t = audioEngine.currentTrack;
    bus.emit("ui:toast", { msg: on ? `🎵 正在播放：${t.name} ✦` : "音乐与音效已关闭", dur: 2400 });
  });
  trackBtn?.addEventListener("click", () => {
    const t = audioEngine.nextTrack();
    bus.emit("ui:toast", { msg: `🎵 已切换曲目：${t.name} ✦`, dur: 2400 });
  });
  audioEngine.onChange(({ enabled, track }) => {
    audioBtn?.classList.toggle("is-active", enabled);
    if (trackBtn && track) {
      const span = trackBtn.querySelector("span");
      if (span) span.textContent = enabled ? track.shortName : "切歌";
      trackBtn.classList.toggle("is-active", enabled);
    }
  });

  document.querySelectorAll("[data-close]").forEach((b) => {
    b.addEventListener("click", () => document.getElementById(b.dataset.close)?.classList.remove("is-open"));
  });

  const locked = isThemeLocked();
  const lockBtn = document.getElementById("quick-lock-theme-btn");
  const lockLbl = document.getElementById("quick-lock-label");
  if (lockBtn) lockBtn.classList.toggle("is-active", locked);
  if (lockLbl) lockLbl.textContent = locked ? "已锁定" : "锁定主题";
  const drawerLockBtn = document.getElementById("drawer-lock-theme-btn");
  if (drawerLockBtn) {
    drawerLockBtn.textContent = locked ? "🔒 已锁定当前主题（点击解锁）" : "🔓 锁定当前主题配色";
    drawerLockBtn.classList.toggle("is-active", locked);
  }

  const toggleLock = () => {
    const next = setThemeLocked(!isThemeLocked());
    syncVisualUI();
    bus.emit("ui:toast", { msg: next ? "🔒 已锁定当前主题（手势与演示不再自动换色）" : "🔓 已解锁主题，可自由变色 ✦", dur: 2200 });
  };
  document.getElementById("quick-lock-theme-btn")?.addEventListener("click", toggleLock);
  document.getElementById("drawer-lock-theme-btn")?.addEventListener("click", toggleLock);

  document.querySelectorAll("[data-theme]").forEach((b) => {
    b.addEventListener("click", () => {
      if (isThemeLocked()) {
        bus.emit("ui:toast", { msg: "🔒 当前主题已锁定，请先点左下角「已锁定」解锁", dur: 2200 });
        return;
      }
      applyTheme(b.dataset.theme, true);
      audioEngine.play("sparkle");
      syncVisualUI();
      const t = THEMES[b.dataset.theme];
      bus.emit("ui:toast", { msg: `已切换主题：${t.name} · ${t.zhName} ✦`, dur: 2000 });
    });
  });

  document.querySelectorAll("[data-tree-mode]").forEach((b) => {
    b.addEventListener("click", () => { updateVisualConfig({ treeMode: b.dataset.treeMode }); audioEngine.play("bell", 0.6); syncVisualUI(); });
  });
  document.querySelectorAll("[data-scatter-mode]").forEach((b) => {
    b.addEventListener("click", () => { updateVisualConfig({ scatterMode: b.dataset.scatterMode }); audioEngine.play("bell", 0.8); syncVisualUI(); });
  });

  [
    ["col-bg", "bg"], ["col-primary", "primary"], ["col-secondary", "secondary"],
    ["col-highlight", "highlight"], ["col-ornament", "ornament"], ["col-star", "star"],
  ].forEach(([id, key]) => {
    document.getElementById(id)?.addEventListener("input", (e) => updateVisualConfig({ [key]: e.target.value }));
  });

  document.getElementById("sl-glow")?.addEventListener("input", (e) => { updateVisualConfig({ glow: parseFloat(e.target.value) }); syncVisualUI(); });
  document.getElementById("sl-bloom")?.addEventListener("input", (e) => { updateVisualConfig({ bloom: parseFloat(e.target.value) }); syncVisualUI(); });
  document.getElementById("sl-density")?.addEventListener("input", (e) => { updateVisualConfig({ particleDensity: parseFloat(e.target.value) }); syncVisualUI(); });
  document.getElementById("sl-speed")?.addEventListener("input", (e) => { updateVisualConfig({ animSpeed: parseFloat(e.target.value) }); syncVisualUI(); });

  ["aurora", "lake", "snow", "meteors", "ornaments", "gifts"].forEach((k) => {
    document.getElementById("fx-" + k)?.addEventListener("change", (e) => updateVisualConfig({ effects: { [k]: e.target.checked } }));
  });

  document.getElementById("perf-turbo")?.addEventListener("click", () => { updateVisualConfig({ performance: "turbo", particleDensity: 0.62 }); syncVisualUI(); bus.emit("ui:toast", { msg: "已切换极致高帧模式（60-120 FPS）✦", dur: 2000 }); });
  document.getElementById("perf-high")?.addEventListener("click", () => { updateVisualConfig({ performance: "high", particleDensity: 0.85 }); syncVisualUI(); });
  document.getElementById("perf-cinema")?.addEventListener("click", () => { updateVisualConfig({ performance: "cinema", particleDensity: 1.0 }); syncVisualUI(); });
  document.getElementById("perf-eco")?.addEventListener("click", () => { updateVisualConfig({ performance: "eco", particleDensity: 0.45 }); syncVisualUI(); });

  document.querySelectorAll("[data-add-char]").forEach((b) => {
    b.addEventListener("click", () => {
      const place = b.dataset.place || "ground";
      const inst = addCharacterInstance(b.dataset.addChar, { placement: place });
      audioEngine.play("bounce", 0.55);
      bus.emit("ui:toast", { msg: `已将 ${inst.name} ${place === "tree" ? "挂上圣诞树" : "放到树下湖畔"} ✦`, dur: 2000 });
    });
  });

  const toggleParty = () => {
    const on = setPartyMode(!isPartyMode());
    bus.emit("ui:toast", { msg: on ? "角色派对模式已开启 ✦" : "派对模式已关闭", dur: 2200 });
  };
  document.getElementById("gal-party-btn")?.addEventListener("click", toggleParty);
  document.getElementById("quick-party-btn")?.addEventListener("click", toggleParty);
  document.getElementById("gal-domino-btn")?.addEventListener("click", () => triggerDominoWave(null));
  document.getElementById("quick-domino-btn")?.addEventListener("click", () => triggerDominoWave(null));
  document.getElementById("gal-clear-btn")?.addEventListener("click", () => { clearAllCharacters(); bus.emit("ui:toast", { msg: "已清空全部角色，现在可自由决定把谁挂树上 ✦", dur: 2200 }); });
  document.getElementById("gal-reset-btn")?.addEventListener("click", () => { resetDefaultCharacters(); bus.emit("ui:toast", { msg: "已恢复清爽默认 ✦", dur: 1800 }); });
  document.getElementById("insp-toggle-place")?.addEventListener("click", () => {
    const id = getSelectedCharacterId();
    if (id) { toggleCharacterPlacement(id); bus.emit("ui:toast", { msg: "已切换角色位置（树上 ↔ 地面）✦", dur: 1800 }); }
  });

  const editSel = (patch) => { const id = getSelectedCharacterId(); if (id) updateCharacterInstance(id, patch); };
  document.getElementById("insp-scale")?.addEventListener("input", (e) => editSel({ scale: parseFloat(e.target.value) }));
  document.getElementById("insp-rot")?.addEventListener("input", (e) => editSel({ rotationY: parseFloat(e.target.value) }));
  document.getElementById("insp-x")?.addEventListener("input", (e) => editSel({ x: parseFloat(e.target.value) }));
  document.getElementById("insp-y")?.addEventListener("input", (e) => editSel({ y: parseFloat(e.target.value) }));
  document.getElementById("insp-z")?.addEventListener("input", (e) => editSel({ z: parseFloat(e.target.value) }));
  document.getElementById("insp-vis")?.addEventListener("change", (e) => editSel({ visible: e.target.checked }));
  document.getElementById("insp-anim")?.addEventListener("change", (e) => editSel({ animated: e.target.checked }));
  document.getElementById("insp-hat")?.addEventListener("change", (e) => editSel({ santaHat: e.target.checked }));
  document.getElementById("insp-del")?.addEventListener("click", () => { const id = getSelectedCharacterId(); if (id) removeCharacterInstance(id); });

  const pullForm = () => {
    greetingState.title = document.getElementById("sh-title").value.trim() || "Merry Christmas";
    greetingState.to = document.getElementById("sh-to").value.trim();
    greetingState.from = document.getElementById("sh-from").value.trim();
    greetingState.wish = document.getElementById("sh-wish").value.trim() || "Wish you a wonderful Christmas!";
  };
  document.getElementById("quick-mode-btn")?.addEventListener("click", () => {
    setDisplayMode(isPersonalPage() ? "public" : "personal");
    bus.emit("ui:toast", { msg: isPersonalPage() ? "💌 已切换为私人专属祝福模式 ✦" : "🌐 已切换为全体公开模式 ✦", dur: 2000 });
  });
  document.getElementById("sh-mode-public")?.addEventListener("click", () => {
    setDisplayMode("public");
    bus.emit("ui:toast", { msg: "🌐 已切换为全体公开模式 ✦", dur: 2000 });
  });
  document.getElementById("sh-mode-personal")?.addEventListener("click", () => {
    pullForm();
    setDisplayMode("personal");
    bus.emit("ui:toast", { msg: "💌 已切换为私人专属祝福模式 ✦", dur: 2000 });
  });
  document.getElementById("sh-apply")?.addEventListener("click", () => {
    pullForm(); setDisplayMode("personal");
    bus.emit("ui:toast", { msg: "💌 专属祝福已应用到当前页面 ✦", dur: 2200 });
  });
  document.getElementById("sh-copy-url")?.addEventListener("click", async () => {
    pullForm();
    const url = buildPersonalShareUrl();
    try { await navigator.clipboard.writeText(url); bus.emit("ui:toast", { msg: "💌 私人专属链接已复制，可直接发微信 ✦", dur: 2600 }); }
    catch (_) { window.prompt("复制以下专属链接：", url); }
  });
  document.getElementById("sh-copy-public")?.addEventListener("click", async () => {
    const url = buildPublicShareUrl();
    try { await navigator.clipboard.writeText(url); bus.emit("ui:toast", { msg: "🌐 全体公开链接已复制，可直接发微信 ✦", dur: 2600 }); }
    catch (_) { window.prompt("复制以下全体链接：", url); }
  });
  document.getElementById("sh-save-card")?.addEventListener("click", saveGreetingCardPNG);
  document.getElementById("sh-export-json")?.addEventListener("click", exportSceneJSON);
  document.getElementById("sh-import-json")?.addEventListener("click", () => document.getElementById("sh-json-file").click());
  document.getElementById("sh-json-file")?.addEventListener("change", (e) => { importSceneJSON(e.target.files?.[0]); e.target.value = ""; });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAllDrawers(); });
  bus.on("characters:changed", syncCharacterUI);
  bus.on("visual:changed", syncVisualUI);
}

export function initStudioUI() {
  const initialTheme = parsePersonalParams();
  injectTopbarButtons();
  injectStudioDOM();
  bindEvents();
  renderPersonalCard();
  syncModeUI();
  syncVisualUI();
  syncCharacterUI();
  return initialTheme;
}
