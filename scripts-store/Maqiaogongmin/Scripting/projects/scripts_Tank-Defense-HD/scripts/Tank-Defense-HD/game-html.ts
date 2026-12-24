import { GAME_CONFIG } from "./game-config"
import { SPRITES } from "./sprites"

function safeInlineJson(value: unknown): string {
  return JSON.stringify(value).replace(/<\//g, "<\\/")
}

export function buildGameHtml(initialSaveJson: string): string {
  let parsedSave: unknown = GAME_CONFIG.defaultSave
  try {
    parsedSave = JSON.parse(initialSaveJson)
  } catch {
    parsedSave = GAME_CONFIG.defaultSave
  }

  const configJson = safeInlineJson(GAME_CONFIG)
  const saveJson = safeInlineJson(parsedSave)
  const spritesJson = safeInlineJson(SPRITES)

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>坦克塔防 HD</title>
<style>
  :root {
    --safe-top: env(safe-area-inset-top, 0px);
    --safe-bottom: env(safe-area-inset-bottom, 0px);
    --btn-blue: linear-gradient(180deg, #3b82f6 0%, #1d4ed8 55%, #1e3a8a 100%);
    --btn-cyan: linear-gradient(180deg, #38bdf8 0%, #0284c7 55%, #0c4a6e 100%);
    --btn-orange: linear-gradient(180deg, #fb923c 0%, #ea580c 55%, #9a3412 100%);
    --btn-gold: linear-gradient(180deg, #fde047 0%, #eab308 60%, #a16207 100%);
    --btn-green: linear-gradient(180deg, #4ade80 0%, #16a34a 60%, #14532d 100%);
    --btn-red: linear-gradient(180deg, #fb7185 0%, #e11d48 60%, #881337 100%);
  }
  * {
    box-sizing: border-box;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #0b1120;
    color: #f8fafc;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
    touch-action: none;
  }
  #app {
    position: relative;
    width: 100%;
    height: 100dvh;
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #0b1120;
  }
  #top-hud {
    position: relative;
    z-index: 10;
    flex-shrink: 0;
    padding: calc(var(--safe-top) + 6px) 10px 7px;
    background: linear-gradient(180deg, #0f172a 0%, #1e293b 100%);
    border-bottom: 2px solid rgba(148, 163, 184, 0.35);
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .circle-btn {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 2px solid #93c5fd;
    background: var(--btn-blue);
    color: #fff;
    font-weight: 800;
    font-size: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 3px 8px rgba(0, 0, 0, 0.55), inset 0 2px 3px rgba(255, 255, 255, 0.45);
    cursor: pointer;
    flex-shrink: 0;
    position: relative;
    padding: 0;
  }
  .circle-btn:active { transform: scale(0.92); }
  .circle-btn.active {
    border-color: #fde047;
    box-shadow: 0 0 0 2px #fde047, 0 0 12px rgba(250, 204, 21, 0.65), inset 0 2px 3px rgba(255, 255, 255, 0.5);
  }
  .circle-btn.muted {
    background: linear-gradient(180deg, #475569, #1e293b);
    border-color: #64748b;
    color: #94a3b8;
  }
  .bars-col {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .bar-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .bar-shell {
    flex: 1;
    height: 15px;
    border-radius: 999px;
    background: linear-gradient(180deg, #020617, #0f172a);
    border: 1.5px solid rgba(203, 213, 225, 0.55);
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.7);
    position: relative;
    overflow: hidden;
  }
  .bar-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.12s linear;
    box-shadow: inset 0 2px 2px rgba(255, 255, 255, 0.35);
  }
  #hp-fill { background: linear-gradient(180deg, #4ade80, #16a34a); }
  #wave-fill { background: linear-gradient(180deg, #fb923c, #dc2626); }
  #energy-fill { background: linear-gradient(180deg, #38bdf8, #0284c7); }
  .bar-label {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 800;
    color: #fff;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.95);
    letter-spacing: 0.3px;
  }
  .level-pill {
    font-size: 11px;
    font-weight: 800;
    color: #fef08a;
    background: linear-gradient(180deg, #334155, #0f172a);
    border: 1.5px solid rgba(250, 204, 21, 0.65);
    border-radius: 8px;
    padding: 2px 7px;
    white-space: nowrap;
  }
  .top-utils {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
  }
  #stage-wrap {
    position: relative;
    flex: 1;
    min-height: 0;
    width: 100%;
    overflow: hidden;
  }
  #game-canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
  #banner-toast {
    position: absolute;
    top: 14px;
    left: 50%;
    transform: translateX(-50%) scale(0.92);
    background: linear-gradient(180deg, rgba(15, 23, 42, 0.95), rgba(30, 41, 59, 0.95));
    border: 1.5px solid #fde047;
    color: #fef08a;
    padding: 6px 16px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 800;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.2s, transform 0.2s;
    white-space: nowrap;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55);
    z-index: 12;
  }
  #banner-toast.show {
    opacity: 1;
    transform: translateX(-50%) scale(1);
  }
  #bottom-hud {
    position: relative;
    z-index: 10;
    flex-shrink: 0;
    padding: 8px 10px calc(max(var(--safe-bottom), 22px) + 6px);
    background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%);
    border-top: 2px solid rgba(148, 163, 184, 0.35);
    box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.55);
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
  }
  .left-status {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 136px;
  }
  .currency-box {
    display: flex;
    align-items: center;
    justify-content: space-around;
    gap: 8px;
    background: linear-gradient(180deg, #0f172a, #1e293b);
    border: 1.5px solid rgba(148, 163, 184, 0.45);
    border-radius: 10px;
    padding: 3px 8px;
    font-size: 12px;
    font-weight: 800;
  }
  .gold-txt { color: #facc15; }
  .silver-txt { color: #e2e8f0; }
  .mini-actions {
    display: flex;
    gap: 6px;
  }
  .wpn-toggle-btn {
    flex: 1.35;
    height: 36px;
    border-radius: 10px;
    border: 2px solid #7dd3fc;
    background: var(--btn-cyan);
    color: #fff;
    font-size: 11px;
    font-weight: 900;
    cursor: pointer;
    padding: 0 7px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    box-shadow: 0 2px 10px rgba(56, 189, 248, 0.42), inset 0 2px 2px rgba(255, 255, 255, 0.35);
    white-space: nowrap;
  }
  .wpn-toggle-btn.he-mode {
    border-color: #fde047;
    background: var(--btn-orange);
    box-shadow: 0 2px 10px rgba(251, 146, 60, 0.48), inset 0 2px 2px rgba(255, 255, 255, 0.35);
  }
  .wpn-toggle-btn:active { transform: scale(0.93); }
  .wpn-tier-tag {
    font-size: 9px;
    background: rgba(2, 6, 23, 0.45);
    border-radius: 5px;
    padding: 1px 4px;
    color: #fef08a;
  }
  .mini-btn {
    flex: 0.95;
    height: 36px;
    border-radius: 10px;
    border: 1.5px solid rgba(148, 163, 184, 0.5);
    background: linear-gradient(180deg, #334155, #1e293b);
    color: #f8fafc;
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;
    padding: 0 6px;
    position: relative;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.4);
    white-space: nowrap;
  }
  .mini-btn.accent {
    background: var(--btn-green);
    border-color: #86efac;
  }
  .mini-btn:active { transform: scale(0.94); }
  .alert-dot {
    position: absolute;
    top: -4px;
    right: -4px;
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: #ef4444;
    border: 1.5px solid #fef08a;
    display: none;
  }
  .alert-dot.show { display: block; }
  .skills-area {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-width: 232px;
  }
  .skills-row {
    display: flex;
    justify-content: flex-end;
    gap: 5px;
  }
  .skill-btn {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    border: 2px solid #cbd5e1;
    background: radial-gradient(circle at 30% 25%, #2563eb, #0f172a);
    color: #fff;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    position: relative;
    cursor: pointer;
    overflow: hidden;
    font-weight: 800;
    font-size: 10px;
    padding: 0;
    box-shadow: 0 3px 8px rgba(0, 0, 0, 0.6), inset 0 2px 3px rgba(255, 255, 255, 0.35);
  }
  .skill-btn.ready {
    border-color: #fde047;
    box-shadow: 0 0 12px rgba(250, 204, 21, 0.55), inset 0 2px 3px rgba(255, 255, 255, 0.4);
  }
  .skill-btn.locked {
    background: linear-gradient(180deg, #475569, #1e293b);
    border-color: #94a3b8;
    opacity: 0.82;
  }
  .skill-btn.disabled {
    opacity: 0.52;
  }
  .skill-cost {
    position: absolute;
    bottom: 2px;
    right: 4px;
    font-size: 9px;
    font-weight: 900;
    color: #fef08a;
    text-shadow: 0 1px 2px #000;
  }
  .skill-cd {
    position: absolute;
    inset: 0;
    background: rgba(2, 6, 23, 0.76);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 900;
    color: #f8fafc;
  }
  .overlay {
    position: absolute;
    inset: 0;
    z-index: 30;
    background: rgba(2, 6, 23, 0.78);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }
  .overlay.open { display: flex; }
  .modal {
    width: 100%;
    max-width: 396px;
    max-height: 84vh;
    background: linear-gradient(180deg, #1e293b, #0f172a);
    border: 1.5px solid rgba(148, 163, 184, 0.45);
    border-radius: 18px;
    padding: 15px;
    display: flex;
    flex-direction: column;
    gap: 11px;
    box-shadow: 0 22px 50px rgba(0, 0, 0, 0.7);
  }
  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .modal-title {
    font-size: 17px;
    font-weight: 800;
    color: #fef08a;
  }
  .tabs {
    display: flex;
    gap: 5px;
  }
  .tab-btn {
    flex: 1;
    padding: 7px 3px;
    border-radius: 10px;
    border: 1px solid rgba(148, 163, 184, 0.35);
    background: #0f172a;
    color: #cbd5e1;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    position: relative;
  }
  .tab-btn.active {
    background: #2563eb;
    border-color: #93c5fd;
    color: #fff;
  }
  .modal-body {
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-right: 2px;
  }
  .card {
    background: rgba(15, 23, 42, 0.86);
    border: 1px solid rgba(148, 163, 184, 0.28);
    border-radius: 12px;
    padding: 10px 11px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .card-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    flex: 1;
  }
  .aux-thumb {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: radial-gradient(circle, rgba(30, 41, 59, 0.96), rgba(15, 23, 42, 0.96));
    border: 1.5px solid rgba(148, 163, 184, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .aux-thumb.lv2 { border-color: rgba(74, 222, 128, 0.7); }
  .aux-thumb.lv3 { border-color: rgba(250, 204, 21, 0.88); box-shadow: 0 0 10px rgba(250, 204, 21, 0.28); }
  .aux-thumb img {
    width: 34px;
    height: 34px;
    object-fit: contain;
  }
  .card-info {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .card-title {
    font-size: 13px;
    font-weight: 800;
    color: #f8fafc;
  }
  .card-sub {
    font-size: 11px;
    color: #94a3b8;
    line-height: 1.35;
  }
  .evo-pill {
    display: inline-block;
    font-size: 10px;
    font-weight: 800;
    color: #fde047;
    background: rgba(234, 179, 8, 0.16);
    border: 1px solid rgba(250, 204, 21, 0.45);
    border-radius: 6px;
    padding: 0 5px;
    margin-left: 4px;
  }
  .buy-btn {
    min-width: 76px;
    padding: 8px 9px;
    border-radius: 10px;
    border: none;
    font-size: 12px;
    font-weight: 800;
    color: #fff;
    background: var(--btn-green);
    cursor: pointer;
    flex-shrink: 0;
  }
  .buy-btn.gold { background: var(--btn-gold); color: #1e293b; }
  .buy-btn.orange { background: var(--btn-orange); }
  .buy-btn:disabled {
    background: #334155;
    color: #94a3b8;
    cursor: not-allowed;
  }
  .primary-row {
    display: flex;
    gap: 8px;
  }
  .action-btn {
    flex: 1;
    padding: 11px 12px;
    border-radius: 12px;
    border: none;
    font-size: 13px;
    font-weight: 800;
    color: #fff;
    background: var(--btn-blue);
    cursor: pointer;
  }
  .action-btn.green { background: var(--btn-green); }
  .action-btn.orange { background: var(--btn-orange); }
  .action-btn.red { background: var(--btn-red); }
  .action-btn.slate { background: #334155; }
  .summary-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }
  .stat-box {
    background: #0f172a;
    border: 1px solid rgba(148, 163, 184, 0.25);
    border-radius: 10px;
    padding: 8px 10px;
    text-align: center;
  }
  .stat-box small {
    display: block;
    font-size: 11px;
    color: #94a3b8;
  }
  .stat-box strong {
    font-size: 15px;
    color: #f8fafc;
  }
</style>
</head>
<body>
<div id="app">
  <div id="top-hud">
    <button id="pause-btn" class="circle-btn" aria-label="暂停">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.5"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5"/></svg>
    </button>
    <div class="bars-col">
      <div class="bar-row">
        <div class="bar-shell">
          <div id="hp-fill" class="bar-fill" style="width:100%"></div>
          <div id="hp-text" class="bar-label">70/70</div>
        </div>
        <div id="level-pill" class="level-pill">第 1 关</div>
      </div>
      <div class="bar-row">
        <div class="bar-shell">
          <div id="wave-fill" class="bar-fill" style="width:0%"></div>
          <div id="wave-text" class="bar-label">波次 0/19</div>
        </div>
      </div>
    </div>
    <div class="top-utils">
      <button id="speed-btn" class="circle-btn" aria-label="倍速">1x</button>
      <button id="bgm-btn" class="circle-btn active" aria-label="背景音乐">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
      </button>
    </div>
  </div>

  <div id="stage-wrap">
    <canvas id="game-canvas"></canvas>
    <div id="banner-toast">第 1 关 · 丛林石板防线</div>
  </div>

  <div id="bottom-hud">
    <div class="left-status">
      <div class="currency-box">
        <span class="gold-txt">★ <span id="gold-val">2</span></span>
        <span class="silver-txt">⚙ <span id="silver-val">120</span></span>
      </div>
      <div class="mini-actions">
        <button id="wpn-toggle" class="wpn-toggle-btn" style="flex:1">
          <span id="wpn-icon">⚡</span>
          <span id="wpn-label">穿甲 AP</span>
          <span id="wpn-tier" class="wpn-tier-tag">Ⅰ</span>
        </button>
      </div>
    </div>
    <div class="skills-area">
      <div id="skills-row" class="skills-row"></div>
      <div class="bar-shell">
        <div id="energy-fill" class="bar-fill" style="width:60%"></div>
        <div id="energy-text" class="bar-label">能量 60/100</div>
      </div>
    </div>
  </div>

  <div id="modal-overlay" class="overlay">
    <div class="modal" id="modal-box"></div>
  </div>
</div>

<script>
(() => {
  const CONFIG = ${configJson};
  const INITIAL_SAVE = ${saveJson};
  const SPRITE_URIS = ${spritesJson};
  const LOCAL_KEY = "tank_defense_hd_local_v1";

  const SKILL_SVGS = {
    emp: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none"><path d="M13 2L4 14H11L10 22L20 10H13L13 2Z" fill="#38BDF8" stroke="#E0F2FE" stroke-width="1.4"/></svg>',
    shield: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none"><path d="M12 3L4 6.5V12C4 16.8 7.4 20.6 12 22C16.6 20.6 20 16.8 20 12V6.5L12 3Z" fill="#22D3EE" stroke="#CFFAFE" stroke-width="1.5"/></svg>',
    airstrike: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none"><path d="M12 2L14.5 9L21 11L14.5 13L13.5 19L16 21H8L10.5 19L9.5 13L3 11L9.5 9L12 2Z" fill="#FB923C" stroke="#FEF08A" stroke-width="1.2"/></svg>',
    nuke: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#F43F5E" stroke="#FFE4E6" stroke-width="1.5"/><circle cx="12" cy="12" r="2.6" fill="#FEF08A"/><path d="M12 5L9 10H15L12 5ZM6 16L11 13.5L8.5 18.5L6 16ZM18 16L13 13.5L15.5 18.5L18 16Z" fill="#1E293B"/></svg>',
    lock: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2" fill="#CBD5E1" stroke="#475569" stroke-width="1.5"/><path d="M8 11V7C8 4.8 9.8 3 12 3C14.2 3 16 4.8 16 7V11" stroke="#E2E8F0" stroke-width="2"/></svg>',
  };

  // --- Sprite Loader ---
  const IMG = {};
  function loadSprites(onAllReady) {
    const keys = Object.keys(SPRITE_URIS);
    let left = keys.length;
    keys.forEach((k) => {
      const im = new Image();
      im.onload = () => { IMG[k] = im; left -= 1; if (left <= 0) onAllReady(); };
      im.onerror = () => { left -= 1; if (left <= 0) onAllReady(); };
      im.src = SPRITE_URIS[k];
    });
  }

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function mergeSave(base, patch) {
    const out = deepClone(base);
    if (!patch || typeof patch !== "object") return out;
    if (typeof patch.level === "number") out.level = Math.max(1, Math.floor(patch.level));
    if (typeof patch.maxUnlockedLevel === "number") out.maxUnlockedLevel = Math.max(1, Math.floor(patch.maxUnlockedLevel));
    if (typeof patch.silver === "number") out.silver = Math.max(0, Math.floor(patch.silver));
    if (typeof patch.gold === "number") out.gold = Math.max(0, Math.floor(patch.gold));
    if (typeof patch.bestScore === "number") out.bestScore = Math.max(0, Math.floor(patch.bestScore));
    if (typeof patch.soundEnabled === "boolean") out.soundEnabled = patch.soundEnabled;
    if (typeof patch.bgmEnabled === "boolean") out.bgmEnabled = patch.bgmEnabled;
    if (patch.upgrades && typeof patch.upgrades === "object") {
      Object.keys(out.upgrades).forEach((k) => {
        if (typeof patch.upgrades[k] === "number") out.upgrades[k] = Math.max(1, Math.floor(patch.upgrades[k]));
      });
    }
    if (Array.isArray(patch.auxSlots) && patch.auxSlots.length === 4) {
      out.auxSlots = patch.auxSlots.map((v) => Math.max(0, Math.min(3, Math.floor(Number(v) || 0))));
    }
    if (Array.isArray(patch.buildingRatios) && patch.buildingRatios.length === 4) {
      out.buildingRatios = patch.buildingRatios.map((v) => Math.max(0, Math.min(1, Number(v) || 0)));
    }
    if (patch.bestStars && typeof patch.bestStars === "object") {
      out.bestStars = {};
      Object.keys(patch.bestStars).forEach((k) => {
        out.bestStars[k] = Math.max(0, Math.min(3, Math.floor(Number(patch.bestStars[k]) || 0)));
      });
    }
    if (patch.bossFirstClear && typeof patch.bossFirstClear === "object") {
      out.bossFirstClear = {};
      Object.keys(patch.bossFirstClear).forEach((k) => { out.bossFirstClear[k] = !!patch.bossFirstClear[k]; });
    }
    if (patch.unlockedSkills && typeof patch.unlockedSkills === "object") {
      Object.keys(out.unlockedSkills).forEach((k) => {
        if (typeof patch.unlockedSkills[k] === "boolean") out.unlockedSkills[k] = patch.unlockedSkills[k];
      });
    }
    return out;
  }

  let save = mergeSave(CONFIG.defaultSave, INITIAL_SAVE);
  try {
    const localRaw = window.localStorage && window.localStorage.getItem(LOCAL_KEY);
    if (localRaw) {
      const localObj = JSON.parse(localRaw);
      if ((localObj.maxUnlockedLevel || 1) > save.maxUnlockedLevel || (localObj.bestScore || 0) > save.bestScore) {
        save = mergeSave(CONFIG.defaultSave, localObj);
      }
    }
  } catch (_) {}

  function persistLocal() {
    try { if (window.localStorage) window.localStorage.setItem(LOCAL_KEY, JSON.stringify(save)); } catch (_) {}
  }

  window.__EXPORT_SAVE__ = () => JSON.stringify(save);

  // --- Pro Web Audio Engine: Layered SFX + 128/142 BPM Synthwave Electro Loop BGM ---
  const AUDIO = (() => {
    let ctx = null;
    let noiseBuf = null;
    let bgmTimer = null;
    let nextNoteTime = 0;
    let stepIdx = 0;

    function getCtx() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        const len = Math.floor(ctx.sampleRate * 1.2);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }

    function mtof(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

    function playOsc(freq, endFreq, start, dur, type, gainVal, filterFreq) {
      const c = getCtx();
      if (!c) return;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(gainVal, start + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      if (filterFreq) {
        const f = c.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.setValueAtTime(filterFreq, start);
        f.frequency.exponentialRampToValueAtTime(Math.max(160, filterFreq * 0.25), start + dur);
        osc.connect(f);
        f.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(c.destination);
      osc.start(start);
      osc.stop(start + dur + 0.015);
    }

    function playNoise(start, dur, gainVal, filterType, freq, q) {
      const c = getCtx();
      if (!c || !noiseBuf) return;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const f = c.createBiquadFilter();
      f.type = filterType || "lowpass";
      f.frequency.setValueAtTime(freq || 1000, start);
      if (q) f.Q.value = q;
      const g = c.createGain();
      g.gain.setValueAtTime(gainVal, start);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(f);
      f.connect(g);
      g.connect(c.destination);
      src.start(start);
      src.stop(start + dur + 0.015);
    }

    // --- 64-step Synthwave Electro Sequencer (Normal 128 BPM / Boss 142 BPM) ---
    const NORMAL_BASS = [45, 45, 57, 45, 45, 57, 48, 52, 41, 41, 53, 41, 41, 53, 45, 48, 48, 48, 60, 48, 48, 60, 52, 55, 43, 43, 55, 43, 43, 55, 47, 50];
    const NORMAL_LEAD = [69, 0, 72, 0, 76, 72, 74, 0, 72, 0, 69, 67, 69, 0, 0, 0, 65, 0, 69, 0, 72, 69, 74, 0, 72, 0, 71, 69, 67, 0, 64, 0];
    const BOSS_BASS   = [45, 57, 45, 45, 46, 58, 46, 45, 43, 55, 43, 43, 40, 52, 43, 44];
    const BOSS_LEAD   = [69, 72, 76, 0, 77, 76, 72, 70, 69, 0, 76, 79, 77, 76, 72, 71];

    function scheduleStep(step, t, bossMode) {
      // Kick drum
      if (step % 4 === 0 || (bossMode && step % 16 === 14)) {
        playOsc(142, 42, t, 0.14, "sine", bossMode ? 0.13 : 0.11);
      }
      // Snare on beats 2 & 4
      if (step % 8 === 4) {
        playNoise(t, 0.11, 0.065, "bandpass", 1900, 1.2);
        playOsc(220, 115, t, 0.07, "triangle", 0.05);
      }
      // Crisp 16th Hi-Hat
      if (step % 2 === 1 || bossMode) {
        playNoise(t, step % 4 === 2 ? 0.055 : 0.028, step % 2 === 1 ? 0.026 : 0.015, "highpass", 7200);
      }
      // Driving Electro Bassline
      const bassArr = bossMode ? BOSS_BASS : NORMAL_BASS;
      const bNote = bassArr[step % bassArr.length];
      if (bNote) {
        playOsc(mtof(bNote), mtof(bNote), t, 0.11, "sawtooth", 0.048, bossMode ? 1250 : 920);
      }
      // Energetic Synth Lead Melody
      const leadArr = bossMode ? BOSS_LEAD : NORMAL_LEAD;
      const lNote = leadArr[step % leadArr.length];
      if (lNote) {
        playOsc(mtof(lNote), mtof(lNote), t, bossMode ? 0.12 : 0.16, bossMode ? "square" : "triangle", bossMode ? 0.036 : 0.042, 2600);
      }
      // Warm chord stab on bar downbeats
      if (step % 16 === 0) {
        const roots = bossMode ? [57, 58, 55, 52] : [57, 53, 60, 55];
        const root = roots[Math.floor((step % 64) / 16)];
        playOsc(mtof(root), mtof(root), t, 0.45, "sawtooth", 0.018, 900);
        playOsc(mtof(root + 7), mtof(root + 7), t, 0.45, "triangle", 0.016, 1100);
      }
    }

    function tickBgm() {
      if (!save.bgmEnabled || document.hidden || !state || state.paused || state.ended) return;
      const c = getCtx();
      if (!c || c.state !== "running") return;
      const bossMode = state.enemies && state.enemies.some((e) => !e.dead && e.type === "boss");
      const bpm = bossMode ? 142 : 128;
      const secPer16th = 60 / bpm / 4;
      if (nextNoteTime < c.currentTime) nextNoteTime = c.currentTime + 0.03;
      while (nextNoteTime < c.currentTime + 0.14) {
        scheduleStep(stepIdx, nextNoteTime, bossMode);
        nextNoteTime += secPer16th;
        stepIdx = (stepIdx + 1) % 64;
      }
    }

    function ensureBgmLoop() {
      if (!bgmTimer) bgmTimer = setInterval(tickBgm, 38);
    }

    return {
      unlock: () => {
        const c = getCtx();
        if (c && save.bgmEnabled) {
          nextNoteTime = c.currentTime + 0.04;
          ensureBgmLoop();
        }
      },
      syncBgm: () => {
        if (save.bgmEnabled) {
          const c = getCtx();
          if (c) nextNoteTime = c.currentTime + 0.05;
          ensureBgmLoop();
        }
      },
      ap: (tier) => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        const base = tier >= 3 ? 860 : (tier === 2 ? 740 : 640);
        playOsc(base, 190, t, 0.065, "triangle", 0.055);
        playNoise(t, 0.022, 0.032, "highpass", 2800);
        if (tier >= 2) playOsc(base * 1.25, 280, t + 0.012, 0.055, "sine", 0.035);
      },
      he: (tier) => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        playOsc(tier >= 2 ? 128 : 148, 34, t, 0.2, "sawtooth", 0.095, 720);
        playNoise(t, 0.16, 0.09, "bandpass", 520, 0.9);
      },
      cluster: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        [0, 0.045, 0.09].forEach((off) => {
          playOsc(220, 58, t + off, 0.09, "sawtooth", 0.055, 850);
          playNoise(t + off, 0.08, 0.05, "lowpass", 950);
        });
      },
      shield: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        playOsc(880, 1480, t, 0.08, "sine", 0.06);
        playOsc(1320, 1960, t + 0.01, 0.07, "triangle", 0.035);
      },
      bldgHit: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        playOsc(230, 82, t, 0.14, "square", 0.07, 900);
        playOsc(311, 140, t, 0.11, "triangle", 0.055);
        playNoise(t, 0.12, 0.075, "bandpass", 680, 1.4);
      },
      bldgDestroy: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        playOsc(115, 24, t, 0.42, "sawtooth", 0.14, 520);
        playNoise(t, 0.46, 0.16, "lowpass", 620);
        playOsc(180, 40, t + 0.12, 0.3, "square", 0.08, 420);
      },
      boom: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        playOsc(112, 28, t, 0.24, "sawtooth", 0.1, 600);
        playNoise(t, 0.26, 0.11, "lowpass", 540);
      },
      nuke: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        playOsc(86, 20, t, 0.85, "sawtooth", 0.17, 450);
        playNoise(t, 0.95, 0.2, "lowpass", 360);
      },
      emp: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        playOsc(760, 150, t, 0.34, "sine", 0.11);
        playOsc(1140, 220, t + 0.03, 0.28, "triangle", 0.055);
      },
      switchWpn: (isHe) => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        playOsc(isHe ? 340 : 580, isHe ? 210 : 880, t, 0.075, "triangle", 0.07);
        playNoise(t, 0.025, 0.035, "highpass", 3400);
      },
      bossAlert: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        [0, 0.22].forEach((off) => {
          playOsc(520, 780, t + off, 0.16, "sawtooth", 0.075, 1600);
        });
      },
      buy: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        [523, 659, 784].forEach((f, i) => playOsc(f, f, t + i * 0.055, 0.11, "triangle", 0.07));
      },
      repair: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        [440, 554, 659, 880].forEach((f, i) => playOsc(f, f, t + i * 0.045, 0.09, "sine", 0.065));
      },
      victory: () => {
        if (!save.soundEnabled) return;
        const c = getCtx(); if (!c) return;
        const t = c.currentTime;
        [523, 659, 784, 1046].forEach((f, i) => playOsc(f, f, t + i * 0.085, 0.18, "triangle", 0.08));
      },
    };
  })();

  // --- Canvas & Terrain ---
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const stageWrap = document.getElementById("stage-wrap");
  let W = 390;
  let H = 600;
  let dpr = 1;
  let terrainCanvas = null;

  const THEMES = [
    { id: "jungle", name: "丛林石板防线", tint: null },
    { id: "desert", name: "沙漠荒原防线", tint: "rgba(217, 119, 6, 0.22)" },
    { id: "snow", name: "雪地要塞防线", tint: "rgba(186, 230, 253, 0.34)" },
  ];

  const DECK_H = 156;
  function currentTheme(lvl) { return THEMES[(lvl - 1) % THEMES.length]; }
  function wallY() { return H - DECK_H; }
  function railY() { return wallY() + Math.round(DECK_H * 0.315); }
  function auxY() { return wallY() + Math.round(DECK_H * 0.56); }
  function bldgY() { return wallY() + Math.round(DECK_H * 0.83); }

  function buildTerrain(lvl) {
    const t = currentTheme(lvl);
    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.floor(W * dpr));
    off.height = Math.max(1, Math.floor(H * dpr));
    const g = off.getContext("2d");
    g.scale(dpr, dpr);

    const wy = wallY();
    if (IMG.ground) {
      const tileSize = 180;
      for (let y = 0; y < wy + 8; y += tileSize) {
        for (let x = 0; x < W; x += tileSize) {
          g.drawImage(IMG.ground, x, y, tileSize, tileSize);
        }
      }
      if (t.tint) {
        g.fillStyle = t.tint;
        g.fillRect(0, 0, W, wy + 8);
      }
    } else {
      g.fillStyle = "#6b5e40";
      g.fillRect(0, 0, W, wy + 8);
    }

    const vig = g.createLinearGradient(0, 0, W, 0);
    vig.addColorStop(0, "rgba(0,0,0,0.28)");
    vig.addColorStop(0.14, "rgba(0,0,0,0)");
    vig.addColorStop(0.86, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.28)");
    g.fillStyle = vig;
    g.fillRect(0, 0, W, wy);

    let seed = lvl * 7919 + 41;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    if (IMG.bush) {
      for (let i = 0; i < 14; i++) {
        const isLeft = i % 2 === 0;
        const size = 48 + rand() * 34;
        const bx = isLeft ? (-size * 0.28 + rand() * 24) : (W - size * 0.72 - rand() * 24);
        const by = 14 + rand() * (wy - size - 24);
        g.save();
        g.shadowColor = "rgba(0,0,0,0.55)";
        g.shadowBlur = 10;
        g.shadowOffsetX = 4;
        g.shadowOffsetY = 6;
        g.drawImage(IMG.bush, bx, by, size, size);
        g.restore();
      }
    }

    if (IMG.base_wall) {
      const tileW = Math.round(DECK_H * (IMG.base_wall.width / Math.max(1, IMG.base_wall.height)));
      for (let x = 0; x < W; x += tileW) {
        g.drawImage(IMG.base_wall, x, wy, tileW, DECK_H);
      }
    } else {
      const wallGrad = g.createLinearGradient(0, wy, 0, H);
      wallGrad.addColorStop(0, "#94a3b8");
      wallGrad.addColorStop(0.5, "#475569");
      wallGrad.addColorStop(1, "#1e293b");
      g.fillStyle = wallGrad;
      g.fillRect(0, wy, W, DECK_H);
    }

    const lipShadow = g.createLinearGradient(0, wy - 14, 0, wy);
    lipShadow.addColorStop(0, "rgba(0,0,0,0)");
    lipShadow.addColorStop(1, "rgba(0,0,0,0.42)");
    g.fillStyle = lipShadow;
    g.fillRect(0, wy - 14, W, 14);

    if (IMG.barbed_wire) {
      const wireH = 24;
      const wireW = Math.round(wireH * (IMG.barbed_wire.width / Math.max(1, IMG.barbed_wire.height)));
      g.save();
      g.shadowColor = "rgba(0,0,0,0.52)";
      g.shadowBlur = 4;
      g.shadowOffsetY = 2;
      for (let x = -8; x < W + 8; x += wireW - 6) {
        g.drawImage(IMG.barbed_wire, x, wy - 18, wireW, wireH);
      }
      g.restore();
    }

    if (IMG.hedgehog) {
      const count = W >= 380 ? 5 : 4;
      const aspect = IMG.hedgehog.width / Math.max(1, IMG.hedgehog.height);
      const hh = 34;
      const hw = Math.round(hh * aspect);
      g.save();
      g.shadowColor = "rgba(0,0,0,0.6)";
      g.shadowBlur = 6;
      g.shadowOffsetX = 2;
      g.shadowOffsetY = 4;
      for (let i = 0; i < count; i++) {
        const hx = 34 + (W - 68) * (i / Math.max(1, count - 1));
        g.drawImage(IMG.hedgehog, hx - hw / 2, wy - 32, hw, hh);
      }
      g.restore();
    }

    terrainCanvas = off;
  }

  function resize() {
    const rect = stageWrap.getBoundingClientRect();
    W = Math.max(300, Math.floor(rect.width));
    H = Math.max(360, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildTerrain(state ? state.level : save.level);
    if (state) {
      state.playerX = Math.max(36, Math.min(W - 36, state.playerX));
      state.targetX = state.playerX;
    }
  }

  // --- Evolution & Economy Helpers ---
  let state = null;
  let activeModal = null;
  let armoryTab = "base";
  let toastTimer = null;

  function showToast(msg) {
    const el = document.getElementById("banner-toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2100);
  }

  function apTier() {
    const lv = save.upgrades.firepower;
    return lv >= 5 ? 3 : (lv >= 3 ? 2 : 1);
  }
  function heTier() {
    const lv = save.upgrades.heMastery;
    return lv >= 5 ? 3 : (lv >= 3 ? 2 : 1);
  }
  function romanTier(t) { return t === 3 ? "Ⅲ" : (t === 2 ? "Ⅱ" : "Ⅰ"); }

  function derivedStats() {
    const u = save.upgrades;
    return {
      maxBaseHp: 76 + (u.baseHp - 1) * 28,
      maxShield: 46 + (u.shieldMax - 1) * 20,
      firepowerMult: 1 + (u.firepower - 1) * 0.2,
      fireRateMult: 1 + (u.fireRate - 1) * 0.12,
      energyRegen: 6.2 + (u.energyRegen - 1) * 1.5,
      heMult: 1 + (u.heMastery - 1) * 0.22,
    };
  }

  function buildingRepairCost(b) {
    if (!b || b.hp >= b.maxHp) return 0;
    const lvl = state ? state.level : save.level;
    if (b.destroyed || b.hp <= 0) return 75 + lvl * 15;
    const missingRatio = Math.max(0, 1 - b.hp / b.maxHp);
    return Math.max(15, Math.round(missingRatio * (45 + lvl * 10)));
  }

  function totalRepairCost() {
    if (!state || !state.buildings) return 0;
    return state.buildings.reduce((acc, b) => acc + buildingRepairCost(b), 0);
  }

  function createBuildings(maxTotalHp, ratios) {
    const defs = [
      { id: 0, sprite: "building_silver", name: "西侧仓库", xFrac: 0.14, w: 26, h: 46 },
      { id: 1, sprite: "building_helipad", name: "指挥停机坪", xFrac: 0.38, w: 46, h: 46 },
      { id: 2, sprite: "building_brown", name: "军需仓库", xFrac: 0.62, w: 30, h: 46 },
      { id: 3, sprite: "building_silver", name: "东侧仓库", xFrac: 0.86, w: 26, h: 46 },
    ];
    const basePer = Math.floor(maxTotalHp / 4);
    const rem = maxTotalHp - basePer * 4;
    const rArr = Array.isArray(ratios) && ratios.length === 4 ? ratios : [1, 1, 1, 1];
    // Safety guard: never start a level with 0 surviving buildings
    const anyAlive = rArr.some((r) => r > 0.01);
    return defs.map((d, idx) => {
      const maxHp = basePer + (idx < rem ? 1 : 0);
      const ratio = anyAlive ? Math.max(0, Math.min(1, rArr[idx])) : 1;
      const hp = ratio <= 0.01 ? 0 : Math.max(1, Math.round(maxHp * ratio));
      return { ...d, hp, maxHp, destroyed: hp <= 0, hitFlash: 0 };
    });
  }

  function recalcBaseHp() {
    if (!state || !state.buildings) return;
    let cur = 0;
    let max = 0;
    for (const b of state.buildings) {
      cur += Math.max(0, b.hp);
      max += b.maxHp;
    }
    state.baseHp = cur;
    state.maxBaseHp = max;
  }

  function syncBuildingRatiosToSave() {
    if (!state || !state.buildings) return;
    save.buildingRatios = state.buildings.map((b) => (b.destroyed || b.hp <= 0 ? 0 : Math.max(0, Math.min(1, b.hp / b.maxHp))));
  }

  function buildWaveQueue(level) {
    const total = 15 + level * 5;
    const queue = [];
    for (let i = 0; i < total; i++) {
      const r = Math.random();
      let type = "jeep";
      if (level >= 5 && r > 0.84) type = "missile_truck";
      else if (level >= 4 && r > 0.72) type = "bomber";
      else if (level >= 3 && r > 0.58) type = "shield_truck";
      else if (level >= 2 && r > 0.44) type = "heli";
      else if (level >= 3 && r > 0.30) type = "heavy";
      else if (r > 0.28) type = "tank";
      queue.push(type);
    }
    if (level % 3 === 0) queue.push("boss");
    return queue;
  }

  function startLevel(level) {
    const stats = derivedStats();
    const queue = buildWaveQueue(level);
    const buildings = createBuildings(stats.maxBaseHp, save.buildingRatios);
    state = {
      level,
      running: true,
      paused: false,
      ended: false,
      speed: 1,
      weapon: state ? state.weapon : "ap",
      buildings,
      aliveBuildings: buildings.filter((b) => b.hp > 0).length,
      stars: 3,
      baseHp: 0,
      maxBaseHp: stats.maxBaseHp,
      shieldHp: stats.maxShield,
      maxShield: stats.maxShield,
      shieldOverdrive: 0,
      shieldRegenDelay: 0,
      shieldPulse: 0,
      wpnFlash: 0,
      energy: 60,
      maxEnergy: 100,
      playerX: W / 2,
      targetX: W / 2,
      turretAngle: -Math.PI / 2,
      turretRecoil: 0,
      fireCd: 0,
      auxCooldowns: [0, 0, 0, 0],
      auxAngles: [-Math.PI / 2, -Math.PI / 2, -Math.PI / 2, -Math.PI / 2],
      auxRecoils: [0, 0, 0, 0],
      skillCooldowns: { emp: 0, shield: 0, airstrike: 0, nuke: 0 },
      waveQueue: queue,
      totalEnemies: queue.length,
      killedEnemies: 0,
      spawnTimer: 0.7,
      enemies: [],
      bullets: [],
      bomblets: [],
      fireZones: [],
      enemyBullets: [],
      particles: [],
      explosions: [],
      muzzles: [],
      craters: [],
      treads: [],
      floatTexts: [],
      shockwaves: [],
      nukeFlash: 0,
      shake: 0,
      earnedSilver: 0,
      earnedGold: 0,
      score: 0,
    };
    recalcBaseHp();
    buildTerrain(level);
    const hints = {
      3: "第 3 关 · 装甲盾车登场（高爆 HE 破甲）",
      4: "第 4 关 · 自爆车来袭（优先穿甲 AP 点杀）",
      5: "第 5 关 · 远程导弹车登场（注意蓝盾拦截）",
    };
    showToast(hints[level] || \`第 \${level} 关 · \${currentTheme(level).name}\`);
    renderSkillButtons();
    syncHud();
    AUDIO.syncBgm();
  }

  function auxSlotPositions() {
    const y = auxY();
    const xs = [W * 0.14, W * 0.38, W * 0.62, W * 0.86];
    return xs.map((x) => ({ x, y }));
  }

  function spawnEnemy(type, customX, customY) {
    const lvl = state.level;
    const scale = 1 + (lvl - 1) * 0.28;
    const margin = 36;
    const x = typeof customX === "number" ? customX : (margin + Math.random() * (W - margin * 2));
    const defs = {
      jeep:          { hp: 34,  speed: 68,  radius: 17, spriteSize: 42, fireRate: 2.3,  dmg: 4,  silver: 12,  isAir: false, stopY: wallY() - 62 },
      tank:          { hp: 74,  speed: 38,  radius: 21, spriteSize: 50, fireRate: 2.0,  dmg: 7,  silver: 22,  isAir: false, stopY: wallY() - 86 },
      heavy:         { hp: 152, speed: 24,  radius: 26, spriteSize: 62, fireRate: 2.4,  dmg: 12, silver: 38,  isAir: false, stopY: wallY() - 108 },
      heli:          { hp: 58,  speed: 58,  radius: 21, spriteSize: 56, fireRate: 1.8,  dmg: 6,  silver: 28,  isAir: true,  stopY: wallY() - 158 },
      shield_truck:  { hp: 130, speed: 28,  radius: 24, spriteSize: 58, fireRate: 2.35, dmg: 9,  silver: 42,  isAir: false, stopY: wallY() - 94,  hasFrontShield: true },
      bomber:        { hp: 44,  speed: 118, radius: 17, spriteSize: 42, fireRate: 99,   dmg: 28, silver: 26,  isAir: false, stopY: H + 40,        isKamikaze: true },
      missile_truck: { hp: 96,  speed: 34,  radius: 23, spriteSize: 56, fireRate: 3.1,  dmg: 13, silver: 46,  isAir: false, stopY: 66,            isArtillery: true },
      boss:          { hp: 560, speed: 17,  radius: 38, spriteSize: 92, fireRate: 1.5,  dmg: 14, silver: 185, isAir: false, stopY: wallY() - 154 },
    };
    const d = defs[type];
    const aliveBldgs = state.buildings.filter((b) => b.hp > 0);
    const targetBldg = aliveBldgs.length > 0 ? aliveBldgs[Math.floor(Math.random() * aliveBldgs.length)] : null;
    state.enemies.push({
      id: Math.random(),
      type,
      x,
      y: typeof customY === "number" ? customY : -d.spriteSize * 0.6,
      vx: type === "heli" ? (Math.random() > 0.5 ? 40 : -40) : 0,
      hp: Math.round(d.hp * scale),
      maxHp: Math.round(d.hp * scale),
      speed: d.speed * (1 + Math.min(0.42, (lvl - 1) * 0.035)),
      radius: d.radius,
      spriteSize: d.spriteSize,
      fireCd: type === "missile_truck" ? 1.8 : (1.0 + Math.random() * d.fireRate),
      fireRate: d.fireRate,
      dmg: Math.round(d.dmg * (1 + (lvl - 1) * 0.11)),
      silver: d.silver,
      isAir: d.isAir,
      hasFrontShield: !!d.hasFrontShield,
      shieldBrokenTimer: 0,
      isKamikaze: !!d.isKamikaze,
      isArtillery: !!d.isArtillery,
      lockWarn: 0,
      enraged: false,
      targetBldgId: targetBldg ? targetBldg.id : 0,
      stopY: d.stopY + (d.isKamikaze ? 0 : (Math.random() * 20 - 10)),
      slowTimer: 0,
      hitFlash: 0,
      rotor: 0,
      treadDist: 0,
    });
    if (type === "boss") {
      AUDIO.bossAlert();
      showToast("警告！重型双管 Boss 压境！");
    }
  }

  function addExplosion(x, y, size, bigFx) {
    if (size >= 24) {
      state.craters.push({ x, y, size: size * 1.4, rot: Math.random() * Math.PI * 2 });
      if (state.craters.length > 26) state.craters.shift();
    }
    state.explosions.push({
      x, y,
      maxSize: size * (bigFx ? 2.6 : 1.7),
      rot: Math.random() * Math.PI * 2,
      life: bigFx ? 0.44 : 0.28,
      maxLife: bigFx ? 0.44 : 0.28,
      bigFx,
    });
    if (bigFx) {
      state.shockwaves.push({ x, y, r: 8, maxR: size * 1.85, color: "rgba(251, 146, 60, 0.84)", life: 0.36, maxLife: 0.36 });
    }
    const count = Math.min(24, Math.floor(size * 0.55));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * size * 4.2;
      state.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2 + Math.random() * (size * 0.12),
        color: i % 3 === 0 ? "#fef08a" : (i % 3 === 1 ? "#fb923c" : (bigFx ? "#f43f5e" : "#ef4444")),
        life: 0.22 + Math.random() * 0.34,
        maxLife: 0.56,
      });
    }
  }

  function addFloatText(x, y, text, color) {
    state.floatTexts.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  function damageBuilding(bldg, dmg, hitX, hitY) {
    if (!bldg || bldg.destroyed || bldg.hp <= 0) return;
    const bx = bldg.xFrac * W;
    const by = bldgY();
    bldg.hp = Math.max(0, bldg.hp - dmg);
    bldg.hitFlash = 0.16;
    recalcBaseHp();
    state.shake = Math.max(state.shake, 6);
    AUDIO.bldgHit();
    addExplosion(hitX, hitY, 18, false);
    addFloatText(bx, by - bldg.h * 0.45, "-" + dmg, "#f87171");
    if (bldg.hp <= 0 && !bldg.destroyed) {
      bldg.destroyed = true;
      AUDIO.bldgDestroy();
      state.shake = Math.max(state.shake, 12);
      addExplosion(bx, by, 38, true);
      showToast(bldg.name + " 被摧毁！");
    }
  }

  function damageEnemy(enemy, dmg, opts) {
    const o = opts || {};
    let mult = enemy.isAir && o.antiAirBonus ? o.antiAirBonus : 1;
    // Shield Truck mechanics: resists AP by 65%, weak to HE (+35% armor break)
    if (enemy.hasFrontShield && enemy.shieldBrokenTimer <= 0) {
      if (o.dmgType === "he" || o.dmgType === "burn" || o.dmgType === "skill") {
        mult *= 1.35;
      } else {
        mult *= 0.35;
      }
    }
    const finalDmg = Math.max(1, Math.round(dmg * mult));
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.11;

    // Boss 50% HP Enrage phase
    if (enemy.type === "boss" && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.enraged = true;
      AUDIO.bossAlert();
      state.shake = Math.max(state.shake, 10);
      state.shockwaves.push({ x: enemy.x, y: enemy.y, r: 12, maxR: 130, color: "rgba(244, 63, 94, 0.9)", life: 0.45, maxLife: 0.45 });
      showToast("Boss 狂暴！护卫增援 + 5 联齐射！");
      const escortType = state.level >= 4 ? "bomber" : "jeep";
      spawnEnemy(escortType, Math.max(42, enemy.x - 65), Math.max(20, enemy.y - 10));
      spawnEnemy(escortType, Math.min(W - 42, enemy.x + 65), Math.max(20, enemy.y - 10));
      state.totalEnemies += 2;
    }

    if (enemy.hp <= 0) {
      enemy.dead = true;
      state.killedEnemies += 1;
      save.silver += enemy.silver;
      state.earnedSilver += enemy.silver;
      state.score += enemy.silver * 10;
      state.energy = Math.min(state.maxEnergy, state.energy + (enemy.type === "boss" ? 30 : 5));
      if (enemy.type === "boss") {
        const lvlKey = String(state.level);
        if (!save.bossFirstClear[lvlKey]) {
          save.bossFirstClear[lvlKey] = true;
          save.gold += 1;
          state.earnedGold += 1;
          addFloatText(enemy.x, enemy.y - 20, "首杀 +1 ★  +" + enemy.silver + " ⚙", "#fde047");
        } else {
          addFloatText(enemy.x, enemy.y - 20, "+" + enemy.silver + " ⚙", "#fef08a");
        }
        addExplosion(enemy.x, enemy.y, 58, true);
        state.shake = Math.max(state.shake, 14);
      } else {
        addFloatText(enemy.x, enemy.y - 12, "+" + enemy.silver, "#fef08a");
        addExplosion(enemy.x, enemy.y, enemy.type === "heavy" || enemy.type === "shield_truck" ? 36 : 26, enemy.type !== "jeep");
      }
      AUDIO.boom();
    }
  }

  function starsToGold(stars) {
    return stars >= 3 ? 2 : (stars === 2 ? 1 : 0);
  }

  function triggerSkill(id) {
    if (!state || !state.running || state.paused || state.ended) return;
    const def = CONFIG.skills.find((s) => s.id === id);
    if (!def) return;
    if (!save.unlockedSkills[id]) {
      showToast("过关后可在军械库花费 ★" + def.goldUnlockCost + " 解锁「" + def.name + "」");
      return;
    }
    if (state.skillCooldowns[id] > 0 || state.energy < def.energyCost) return;

    state.energy -= def.energyCost;
    state.skillCooldowns[id] = def.cooldown;
    AUDIO.unlock();

    if (id === "emp") {
      AUDIO.emp();
      const cy = wallY() * 0.52;
      state.shockwaves.push({ x: W / 2, y: cy, r: 16, maxR: Math.max(W, H) * 0.58, color: "rgba(56, 189, 248, 0.9)", life: 0.55, maxLife: 0.55 });
      state.enemies.forEach((e) => {
        if (!e.dead) {
          e.slowTimer = 3.5;
          if (e.hasFrontShield) e.shieldBrokenTimer = 4.0;
          damageEnemy(e, 28 * derivedStats().firepowerMult, { antiAirBonus: 1.25, dmgType: "skill" });
        }
      });
      showToast("电磁震荡 · 敌军麻痹破盾！");
    } else if (id === "shield") {
      AUDIO.shield();
      state.shieldHp = state.maxShield;
      state.shieldOverdrive = 4.5;
      showToast("护盾过载 · 强化挡弹 4.5s");
    } else if (id === "airstrike") {
      AUDIO.boom();
      state.shake = Math.max(state.shake, 10);
      const dmg = 92 * derivedStats().firepowerMult;
      for (let i = 0; i < 6; i++) {
        const bx = 40 + (W - 80) * (i / 5);
        const by = 74 + Math.random() * (wallY() - 165);
        addExplosion(bx, by, 42, true);
        state.enemies.forEach((e) => {
          if (!e.dead && Math.hypot(e.x - bx, e.y - by) <= 86) damageEnemy(e, dmg, { dmgType: "skill" });
        });
      }
      showToast("地毯空袭覆盖！");
    } else if (id === "nuke") {
      AUDIO.nuke();
      state.nukeFlash = 0.9;
      state.shake = 18;
      state.shockwaves.push({ x: W / 2, y: wallY() * 0.45, r: 18, maxR: Math.max(W, H) * 0.98, color: "rgba(244, 63, 94, 0.92)", life: 0.85, maxLife: 0.85 });
      addExplosion(W / 2, wallY() * 0.45, 78, true);
      state.enemyBullets = [];
      state.enemies.forEach((e) => {
        if (!e.dead) {
          if (e.type === "boss") damageEnemy(e, Math.round(e.maxHp * 0.45), { dmgType: "skill" });
          else damageEnemy(e, e.hp + 999, { dmgType: "skill" });
        }
      });
      showToast("战术核弹 · 全屏清场！");
    }
    state.enemies = state.enemies.filter((e) => !e.dead);
    renderSkillButtons();
    syncHud();
  }

  function toggleWeapon() {
    if (!state || state.ended) return;
    AUDIO.unlock();
    state.weapon = state.weapon === "ap" ? "he" : "ap";
    state.wpnFlash = 1;
    const isHe = state.weapon === "he";
    AUDIO.switchWpn(isHe);
    const apNames = ["", "Ⅰ阶单管激光", "Ⅱ阶双联激光", "Ⅲ阶三联穿透"];
    const heNames = ["", "Ⅰ阶重型榴弹", "Ⅱ阶燃烧焦土", "Ⅲ阶集束子母弹"];
    showToast(isHe ? ("高爆炮 HE · " + heNames[heTier()]) : ("穿甲炮 AP · " + apNames[apTier()]));
    syncHud();
  }

  function update(dt) {
    if (!state || !state.running || state.paused || state.ended) return;
    const stats = derivedStats();

    const dx = state.targetX - state.playerX;
    state.playerX += dx * Math.min(1, dt * 16);
    state.playerX = Math.max(34, Math.min(W - 34, state.playerX));

    state.turretRecoil = Math.max(0, state.turretRecoil - dt * 28);
    state.shieldPulse = Math.max(0, state.shieldPulse - dt * 4);
    state.wpnFlash = Math.max(0, state.wpnFlash - dt * 3.5);
    for (let i = 0; i < 4; i++) state.auxRecoils[i] = Math.max(0, state.auxRecoils[i] - dt * 24);

    state.energy = Math.min(state.maxEnergy, state.energy + stats.energyRegen * dt);
    if (state.shieldOverdrive > 0) state.shieldOverdrive = Math.max(0, state.shieldOverdrive - dt);
    if (state.shieldRegenDelay > 0) state.shieldRegenDelay = Math.max(0, state.shieldRegenDelay - dt);
    else if (state.shieldHp < state.maxShield) state.shieldHp = Math.min(state.maxShield, state.shieldHp + 6.5 * dt);

    Object.keys(state.skillCooldowns).forEach((k) => {
      if (state.skillCooldowns[k] > 0) state.skillCooldowns[k] = Math.max(0, state.skillCooldowns[k] - dt);
    });

    if (state.waveQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const nextType = state.waveQueue.shift();
        spawnEnemy(nextType);
        const baseInterval = Math.max(0.44, 1.38 - state.level * 0.065);
        state.spawnTimer = nextType === "boss" ? 2.8 : baseInterval * (0.75 + Math.random() * 0.5);
      }
    }

    // Main turret auto-aim & Evolved Weapon Firing
    state.fireCd = Math.max(0, state.fireCd - dt);
    let mainTarget = null;
    let bestScore = -1e9;
    const py = railY();
    for (const e of state.enemies) {
      if (e.dead || e.y < -6) continue;
      const kamikazeBonus = e.isKamikaze ? 160 : 0;
      const score = e.y * 1.45 + kamikazeBonus - Math.abs(e.x - state.playerX) * 0.62;
      if (score > bestScore) { bestScore = score; mainTarget = e; }
    }
    if (mainTarget) {
      state.turretAngle = Math.atan2(mainTarget.y - py, mainTarget.x - state.playerX);
      if (state.fireCd <= 0) {
        const w = CONFIG.weapons[state.weapon];
        state.fireCd = w.cooldown / stats.fireRateMult;
        const isHe = state.weapon === "he";
        state.turretRecoil = isHe ? 8 : 4.5;
        const tipDist = 36;
        const baseX = state.playerX + Math.cos(state.turretAngle) * tipDist;
        const baseY = py + Math.sin(state.turretAngle) * tipDist;

        if (!isHe) {
          const tier = apTier();
          const baseDmg = w.damage * stats.firepowerMult;
          const perpX = -Math.sin(state.turretAngle);
          const perpY = Math.cos(state.turretAngle);
          if (tier === 1) {
            state.bullets.push({
              x: baseX, y: baseY,
              vx: Math.cos(state.turretAngle) * w.speed, vy: Math.sin(state.turretAngle) * w.speed,
              angle: state.turretAngle, dmg: baseDmg, splash: 0,
              color: w.color, accent: w.accent, antiAirBonus: w.antiAirBonus,
              isHe: false, tier: 1, pierce: 0, hitIds: [],
            });
            state.muzzles.push({ x: baseX, y: baseY, angle: state.turretAngle, size: 12, color: w.accent, life: 0.07, maxLife: 0.07 });
          } else if (tier === 2) {
            [-6, 6].forEach((off) => {
              const bx = baseX + perpX * off;
              const by = baseY + perpY * off;
              state.bullets.push({
                x: bx, y: by,
                vx: Math.cos(state.turretAngle) * (w.speed * 1.06), vy: Math.sin(state.turretAngle) * (w.speed * 1.06),
                angle: state.turretAngle, dmg: baseDmg * 0.64, splash: 0,
                color: "#22d3ee", accent: "#ecfeff", antiAirBonus: w.antiAirBonus,
                isHe: false, tier: 2, pierce: 0, hitIds: [],
              });
              state.muzzles.push({ x: bx, y: by, angle: state.turretAngle, size: 12, color: "#67e8f9", life: 0.07, maxLife: 0.07 });
            });
          } else {
            [-0.075, 0, 0.075].forEach((angOff) => {
              const ang = state.turretAngle + angOff;
              state.bullets.push({
                x: baseX, y: baseY,
                vx: Math.cos(ang) * (w.speed * 1.12), vy: Math.sin(ang) * (w.speed * 1.12),
                angle: ang, dmg: baseDmg * 0.54, splash: 0,
                color: "#38bdf8", accent: "#ffffff", antiAirBonus: w.antiAirBonus * 1.08,
                isHe: false, tier: 3, pierce: 1, hitIds: [],
              });
            });
            state.muzzles.push({ x: baseX, y: baseY, angle: state.turretAngle, size: 16, color: "#bae6fd", life: 0.08, maxLife: 0.08 });
          }
          AUDIO.ap(tier);
        } else {
          const tier = heTier();
          const dmg = w.damage * stats.firepowerMult * stats.heMult;
          const splash = tier >= 3 ? 96 : (tier === 2 ? 88 : w.splashRadius);
          state.bullets.push({
            x: baseX, y: baseY,
            vx: Math.cos(state.turretAngle) * w.speed, vy: Math.sin(state.turretAngle) * w.speed,
            angle: state.turretAngle, dmg, splash,
            color: w.color, accent: w.accent, antiAirBonus: w.antiAirBonus,
            isHe: true, tier, pierce: 0, hitIds: [],
          });
          state.muzzles.push({ x: baseX, y: baseY, angle: state.turretAngle, size: 20, color: "#fef08a", life: 0.08, maxLife: 0.08 });
          AUDIO.he(tier);
        }
      }
    } else {
      state.turretAngle = -Math.PI / 2;
    }

    // 4 Auxiliary green tanks
    const auxPos = auxSlotPositions();
    for (let i = 0; i < 4; i++) {
      const tier = save.auxSlots[i] || 0;
      if (tier <= 0) continue;
      state.auxCooldowns[i] = Math.max(0, state.auxCooldowns[i] - dt);
      const pos = auxPos[i];
      let target = null;
      let maxY = -999;
      for (const e of state.enemies) {
        if (!e.dead && e.y > 0 && e.y > maxY) { maxY = e.y; target = e; }
      }
      if (target) {
        const ang = Math.atan2(target.y - pos.y, target.x - pos.x);
        state.auxAngles[i] = ang;
        if (state.auxCooldowns[i] <= 0) {
          state.auxCooldowns[i] = tier === 1 ? 1.05 : (tier === 2 ? 0.64 : 0.48);
          state.auxRecoils[i] = 4;
          const bx = pos.x + Math.cos(ang) * 22;
          const by = pos.y + Math.sin(ang) * 22;
          const dmg = (tier === 1 ? 11 : (tier === 2 ? 16 : 25)) * stats.firepowerMult;
          const splash = tier === 3 ? 38 : 0;
          state.bullets.push({
            x: bx, y: by,
            vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560,
            angle: ang, dmg, splash,
            color: tier === 3 ? "#4ade80" : "#86efac", accent: "#dcfce7",
            antiAirBonus: tier === 3 ? 1.5 : 1.0,
            isHe: tier === 3, tier: 1, isAux: true, pierce: 0, hitIds: [],
          });
          state.muzzles.push({ x: bx, y: by, angle: ang, size: 9, color: "#bbf7d0", life: 0.06, maxLife: 0.06 });
        }
      }
    }

    // Update player bullets
    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.isHe && !b.isAux && Math.random() < 0.85) {
        state.particles.push({
          x: b.x - Math.cos(b.angle) * 6, y: b.y - Math.sin(b.angle) * 6,
          vx: (Math.random() - 0.5) * 28, vy: 22,
          r: 3.5 + Math.random() * 2,
          color: Math.random() < 0.5 ? "rgba(251,146,60,0.8)" : "rgba(148,163,184,0.45)",
          life: 0.2, maxLife: 0.2,
        });
      }
      if (b.x < -24 || b.x > W + 24 || b.y < -24 || b.y > H + 24) { b.dead = true; continue; }
      for (const e of state.enemies) {
        if (e.dead || (b.hitIds && b.hitIds.includes(e.id))) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) <= e.radius + (b.isHe ? 8 : 6)) {
          if (b.splash > 0) {
            b.dead = true;
            addExplosion(b.x, b.y, b.isAux ? 26 : (b.tier >= 2 ? 40 : 34), true);
            state.shake = Math.max(state.shake, b.isAux ? 2.5 : 5);
            for (const other of state.enemies) {
              if (!other.dead && Math.hypot(other.x - b.x, other.y - b.y) <= b.splash + other.radius) {
                damageEnemy(other, b.dmg, { antiAirBonus: b.antiAirBonus, dmgType: "he" });
              }
            }
            // HE Tier 2+ burning ground fire zone
            if (!b.isAux && b.tier >= 2) {
              state.fireZones.push({ x: b.x, y: b.y, r: b.tier >= 3 ? 46 : 38, dps: b.dmg * 0.45, life: 3.0, maxLife: 3.0, tick: 0 });
              if (state.fireZones.length > 6) state.fireZones.shift();
            }
            // HE Tier 3 cluster bomblets
            if (!b.isAux && b.tier >= 3) {
              for (let c = 0; c < 3; c++) {
                const ca = (Math.PI * 2 * c) / 3 + Math.random() * 0.5;
                state.bomblets.push({
                  x: b.x, y: b.y,
                  vx: Math.cos(ca) * 165, vy: Math.sin(ca) * 165,
                  dmg: b.dmg * 0.42, life: 0.24,
                });
              }
            }
            break;
          } else {
            damageEnemy(e, b.dmg, { antiAirBonus: b.antiAirBonus, dmgType: "ap" });
            addExplosion(b.x, b.y, 10, false);
            if (b.pierce > 0) {
              b.pierce -= 1;
              b.hitIds.push(e.id);
              b.dmg *= 0.8;
            } else {
              b.dead = true;
              break;
            }
          }
        }
      }
    }
    state.bullets = state.bullets.filter((b) => !b.dead);

    // Update HE Tier 3 cluster bomblets
    for (const bm of state.bomblets) {
      bm.x += bm.vx * dt;
      bm.y += bm.vy * dt;
      bm.life -= dt;
      if (bm.life <= 0) {
        bm.dead = true;
        addExplosion(bm.x, bm.y, 24, true);
        AUDIO.cluster();
        for (const e of state.enemies) {
          if (!e.dead && Math.hypot(e.x - bm.x, e.y - bm.y) <= 52 + e.radius) {
            damageEnemy(e, bm.dmg, { antiAirBonus: 0.85, dmgType: "he" });
          }
        }
      }
    }
    state.bomblets = state.bomblets.filter((bm) => !bm.dead);

    // Update HE Tier 2+ burning fire zones
    for (const fz of state.fireZones) {
      fz.life -= dt;
      fz.tick += dt;
      if (Math.random() < dt * 10) {
        state.particles.push({
          x: fz.x + (Math.random() - 0.5) * fz.r * 1.4,
          y: fz.y + (Math.random() - 0.5) * fz.r * 1.2,
          vx: (Math.random() - 0.5) * 15, vy: -24 - Math.random() * 20,
          r: 2.5 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? "#fb923c" : "#fde047",
          life: 0.3, maxLife: 0.3,
        });
      }
      if (fz.tick >= 0.35) {
        fz.tick = 0;
        for (const e of state.enemies) {
          if (!e.dead && !e.isAir && Math.hypot(e.x - fz.x, e.y - fz.y) <= fz.r + e.radius * 0.7) {
            damageEnemy(e, fz.dps * 0.35, { dmgType: "burn" });
          }
        }
      }
    }
    state.fireZones = state.fireZones.filter((fz) => fz.life > 0);

    // Update enemies
    const byPos = bldgY();
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.shieldBrokenTimer > 0) e.shieldBrokenTimer = Math.max(0, e.shieldBrokenTimer - dt);
      if (e.lockWarn > 0) e.lockWarn = Math.max(0, e.lockWarn - dt);
      const spMult = e.slowTimer > 0 ? 0.32 : 1;
      e.rotor += dt * 28;

      if (e.isKamikaze) {
        // High-speed kamikaze rushes straight at a surviving building!
        let tb = state.buildings.find((b) => b.id === e.targetBldgId && b.hp > 0);
        if (!tb) tb = state.buildings.find((b) => b.hp > 0);
        if (tb) {
          e.targetBldgId = tb.id;
          const tx = tb.xFrac * W;
          const ang = Math.atan2(byPos - e.y, tx - e.x);
          const step = e.speed * spMult * dt;
          e.x += Math.cos(ang) * step;
          e.y += Math.sin(ang) * step;
          if (Math.hypot(e.x - tx, e.y - byPos) <= 26) {
            e.dead = true;
            state.killedEnemies += 1;
            damageBuilding(tb, e.dmg, e.x, e.y);
            addExplosion(e.x, e.y, 32, true);
            continue;
          }
        } else {
          e.y += e.speed * spMult * dt;
          if (e.y > H) { e.dead = true; state.killedEnemies += 1; }
        }
        continue;
      }

      if (e.y < e.stopY) {
        const dy = e.speed * spMult * dt;
        e.y += dy;
        if (!e.isAir) {
          e.treadDist += dy;
          if (e.treadDist >= 9) {
            e.treadDist = 0;
            state.treads.push({ x: e.x, y: e.y - e.radius * 0.55, w: e.radius * 1.15 });
            if (state.treads.length > 120) state.treads.shift();
          }
        }
      }
      if (e.isAir) {
        e.x += e.vx * spMult * dt;
        if (e.x < 30 || e.x > W - 30) e.vx *= -1;
      }

      e.fireCd -= dt * spMult;
      if (e.isArtillery && e.y > 26 && e.fireCd <= 0.45 && e.fireCd > 0) {
        e.lockWarn = 0.45;
      }
      if (e.y > 26 && e.fireCd <= 0) {
        e.fireCd = e.enraged ? e.fireRate * 0.85 : e.fireRate;
        const aliveBldgs = state.buildings.filter((b) => b.hp > 0);
        const targetBldg = aliveBldgs.length > 0 ? aliveBldgs[Math.floor(Math.random() * aliveBldgs.length)] : null;
        const aimX = (targetBldg ? targetBldg.xFrac * W : state.playerX) + (Math.random() * 44 - 22);
        const ang = Math.atan2(byPos - e.y, aimX - e.x);
        const shots = e.type === "boss" ? (e.enraged ? 5 : 3) : (e.type === "heavy" || e.type === "missile_truck" ? 2 : 1);
        for (let s = 0; s < shots; s++) {
          const spread = shots === 1 ? 0 : (s - (shots - 1) / 2) * (e.enraged ? 0.14 : 0.18);
          const spd = e.type === "boss" ? 232 : (e.type === "missile_truck" ? 242 : 198);
          state.enemyBullets.push({
            x: e.x,
            y: e.y + e.radius * 0.7,
            vx: Math.cos(ang + spread) * spd,
            vy: Math.sin(ang + spread) * spd,
            angle: ang + spread,
            dmg: e.dmg,
            isBoss: e.type === "boss" || e.type === "missile_truck",
            color: e.type === "boss" ? "#f43f5e" : (e.type === "missile_truck" ? "#fb923c" : "#ef4444"),
          });
        }
      }
    }
    state.enemies = state.enemies.filter((e) => !e.dead);

    // Update building flashes & crater smoke
    for (const b of state.buildings) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.destroyed && Math.random() < dt * 4.5) {
        state.particles.push({
          x: b.xFrac * W + (Math.random() - 0.5) * 18,
          y: byPos + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 12,
          vy: -18 - Math.random() * 18,
          r: 3 + Math.random() * 4,
          color: "rgba(71, 85, 105, 0.55)",
          life: 0.65, maxLife: 0.65,
        });
      }
    }

    // Enemy missiles vs Shield & Destructible Base Buildings
    const shieldW = state.shieldOverdrive > 0 ? 78 : 52;
    const shieldY = railY() - 34;
    for (const eb of state.enemyBullets) {
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (state.shieldHp > 0 && Math.abs(eb.y - shieldY) <= 14 && Math.abs(eb.x - state.playerX) <= shieldW) {
        eb.dead = true;
        state.shieldPulse = 1;
        if (state.shieldOverdrive <= 0) {
          state.shieldHp = Math.max(0, state.shieldHp - eb.dmg);
          state.shieldRegenDelay = 2.5;
        }
        AUDIO.shield();
        for (let i = 0; i < 8; i++) {
          state.particles.push({
            x: eb.x, y: shieldY,
            vx: (Math.random() - 0.5) * 160,
            vy: -45 - Math.random() * 100,
            r: 2.5, color: "#67e8f9", life: 0.22, maxLife: 0.22,
          });
        }
        continue;
      }
      if (eb.y >= byPos - 30) {
        let hitBldg = null;
        for (const b of state.buildings) {
          if (b.hp <= 0) continue;
          const bx = b.xFrac * W;
          if (Math.abs(eb.x - bx) <= b.w * 0.54 + 4 && Math.abs(eb.y - byPos) <= b.h * 0.52 + 4) {
            hitBldg = b;
            break;
          }
        }
        if (hitBldg) {
          eb.dead = true;
          damageBuilding(hitBldg, eb.dmg, eb.x, eb.y);
          continue;
        }
      }
      if (eb.y >= H - 4 || eb.x < -20 || eb.x > W + 20) {
        eb.dead = true;
        if (eb.y >= H - 4) {
          for (let i = 0; i < 5; i++) {
            state.particles.push({
              x: eb.x, y: H - 6,
              vx: (Math.random() - 0.5) * 90,
              vy: -25 - Math.random() * 55,
              r: 2, color: i % 2 === 0 ? "#fb923c" : "#94a3b8",
              life: 0.18, maxLife: 0.18,
            });
          }
        }
      }
    }
    state.enemyBullets = state.enemyBullets.filter((b) => !b.dead);

    // Decay VFX
    state.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.explosions.forEach((ex) => { ex.life -= dt; });
    state.explosions = state.explosions.filter((ex) => ex.life > 0);
    state.muzzles.forEach((m) => { m.life -= dt; });
    state.muzzles = state.muzzles.filter((m) => m.life > 0);
    state.shockwaves.forEach((s) => { s.life -= dt; s.r = s.maxR * (1 - s.life / s.maxLife); });
    state.shockwaves = state.shockwaves.filter((s) => s.life > 0);
    state.floatTexts.forEach((f) => { f.y -= 28 * dt; f.life -= dt; });
    state.floatTexts = state.floatTexts.filter((f) => f.life > 0);
    if (state.nukeFlash > 0) state.nukeFlash = Math.max(0, state.nukeFlash - dt * 1.35);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);

    // Victory / Defeat
    if (state.baseHp <= 0) {
      state.ended = true;
      state.lastVictory = false;
      state.aliveBuildings = 0;
      state.stars = 0;
      state.starGoldDelta = 0;
      save.bestScore = Math.max(save.bestScore, state.score);
      persistLocal();
      openResultModal(false);
    } else if (state.waveQueue.length === 0 && state.enemies.length === 0) {
      state.ended = true;
      state.lastVictory = true;
      const aliveCount = state.buildings.filter((b) => b.hp > 0).length;
      state.aliveBuildings = aliveCount;
      const stars = aliveCount >= 4 ? 3 : (aliveCount >= 2 ? 2 : 1);
      state.stars = stars;
      const lvlKey = String(state.level);
      const prevStars = Number(save.bestStars[lvlKey] || 0);
      const starGoldDelta = Math.max(0, starsToGold(stars) - starsToGold(prevStars));
      state.prevStars = prevStars;
      state.starGoldDelta = starGoldDelta;
      save.bestStars[lvlKey] = Math.max(prevStars, stars);
      const repeatMult = prevStars >= 3 ? 0.6 : 1;
      const bonusSilver = Math.round((40 + state.level * 14 + aliveCount * 12) * repeatMult);
      save.gold += starGoldDelta;
      save.silver += bonusSilver;
      state.earnedGold += starGoldDelta;
      state.earnedSilver += bonusSilver;
      save.maxUnlockedLevel = Math.max(save.maxUnlockedLevel, state.level + 1);
      save.bestScore = Math.max(save.bestScore, state.score);
      syncBuildingRatiosToSave();
      persistLocal();
      AUDIO.victory();
      openResultModal(true);
    }
  }

  // --- HD Sprite Rendering ---
  function draw() {
    if (!state) return;
    ctx.save();
    if (state.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    if (terrainCanvas) ctx.drawImage(terrainCanvas, 0, 0, W, H);

    // Dual dark tread marks
    ctx.fillStyle = "rgba(20, 16, 10, 0.28)";
    for (const tr of state.treads) {
      ctx.fillRect(tr.x - tr.w * 0.52, tr.y, 4.5, 4);
      ctx.fillRect(tr.x + tr.w * 0.52 - 4.5, tr.y, 4.5, 4);
    }

    // Blast craters
    for (const cr of state.craters) {
      if (IMG.crater) {
        ctx.save();
        ctx.translate(cr.x, cr.y);
        ctx.rotate(cr.rot);
        ctx.globalAlpha = 0.86;
        ctx.drawImage(IMG.crater, -cr.size / 2, -cr.size / 2, cr.size, cr.size);
        ctx.restore();
      }
    }

    // HE Tier 2+ Burning Ground Zones
    for (const fz of state.fireZones) {
      const a = Math.min(1, fz.life / 0.8);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const fg = ctx.createRadialGradient(fz.x, fz.y, 4, fz.x, fz.y, fz.r);
      fg.addColorStop(0, \`rgba(254, 240, 138, \${0.42 * a})\`);
      fg.addColorStop(0.55, \`rgba(249, 115, 22, \${0.35 * a})\`);
      fg.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fz.x, fz.y, fz.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4 Auxiliary Green Tank pads & Lv1/Lv2/Lv3 sprites
    const auxPos = auxSlotPositions();
    const auxSizes = [0, 34, 40, 46];
    for (let i = 0; i < 4; i++) {
      const pos = auxPos[i];
      const tier = save.auxSlots[i] || 0;
      ctx.save();
      ctx.fillStyle = tier > 0 ? "rgba(15, 23, 42, 0.34)" : "rgba(15, 23, 42, 0.58)";
      ctx.strokeStyle = tier === 3 ? "#fde047" : (tier === 2 ? "#4ade80" : (tier === 1 ? "rgba(134, 239, 172, 0.75)" : "rgba(148, 163, 184, 0.45)"));
      ctx.lineWidth = tier === 3 ? 2.2 : 1.6;
      if (tier === 3) { ctx.shadowColor = "rgba(250, 204, 21, 0.55)"; ctx.shadowBlur = 8; }
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, tier === 3 ? 19 : 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const auxSpr = tier > 0 ? (IMG["aux_tank_lv" + tier] || IMG.aux_tank_lv1) : null;
      if (tier === 0) {
        ctx.fillStyle = "rgba(226, 232, 240, 0.72)";
        ctx.font = "800 9px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("空位", pos.x, pos.y);
      } else if (auxSpr) {
        const s = auxSizes[tier] || 38;
        const recoil = state.auxRecoils[i] || 0;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(state.auxAngles[i] + Math.PI / 2);
        ctx.shadowColor = "rgba(0,0,0,0.62)";
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 3;
        ctx.drawImage(auxSpr, -s / 2, -s / 2 + recoil, s, s);
        ctx.restore();
        ctx.save();
        ctx.font = "900 8px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(2, 6, 23, 0.9)";
        ctx.fillText("★".repeat(tier), pos.x + 1, pos.y + 21);
        ctx.fillStyle = tier === 3 ? "#fde047" : "#bbf7d0";
        ctx.fillText("★".repeat(tier), pos.x, pos.y + 20);
        ctx.restore();
      }
    }

    // 4 Destructible Base Buildings & vertical HP bars
    const byDraw = bldgY();
    for (const b of state.buildings) {
      const bx = b.xFrac * W;
      if (b.destroyed || b.hp <= 0) {
        if (IMG.crater) {
          ctx.save();
          ctx.globalAlpha = 0.92;
          ctx.drawImage(IMG.crater, bx - 24, byDraw - 24, 48, 48);
          ctx.restore();
        }
        continue;
      }
      const bSpr = IMG[b.sprite];
      if (bSpr) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.65)";
        ctx.shadowBlur = 7;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 4;
        ctx.drawImage(bSpr, bx - b.w / 2, byDraw - b.h / 2, b.w, b.h);
        if (b.hitFlash > 0) {
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
          ctx.fillRect(bx - b.w / 2, byDraw - b.h / 2, b.w, b.h);
        }
        ctx.restore();
      }
      const barW = 4;
      const barH = b.h - 4;
      const barX = bx - b.w / 2 - 7;
      const barY = byDraw - barH / 2;
      const ratio = Math.max(0, Math.min(1, b.hp / b.maxHp));
      const fillH = barH * ratio;
      ctx.fillStyle = "rgba(2, 6, 23, 0.88)";
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
      ctx.fillStyle = ratio > 0.6 ? "#22c55e" : (ratio > 0.3 ? "#facc15" : "#ef4444");
      ctx.fillRect(barX, barY + (barH - fillH), barW, fillH);
    }

    // Main Sliding Turret + Distinct Weapon-Mode Energy Halo (Cyan AP vs Orange HE)
    const py = railY();
    const isHeMode = state.weapon === "he";
    const curTier = isHeMode ? heTier() : apTier();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const haloColor = isHeMode ? "rgba(251, 146, 60," : "rgba(56, 189, 248,";
    const haloR = 26 + state.wpnFlash * 10 + (curTier - 1) * 3;
    ctx.strokeStyle = haloColor + (0.55 + state.wpnFlash * 0.45) + ")";
    ctx.lineWidth = 2.5 + curTier * 0.7;
    ctx.shadowColor = isHeMode ? "#fb923c" : "#38bdf8";
    ctx.shadowBlur = 12 + state.wpnFlash * 12;
    ctx.beginPath();
    ctx.arc(state.playerX, py, haloR, 0, Math.PI * 2);
    ctx.stroke();
    if (curTier >= 2) {
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(state.playerX, py, haloR + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    if (IMG.player_turret) {
      const tw = 64;
      const th = 64;
      ctx.save();
      ctx.translate(state.playerX, py);
      ctx.rotate(state.turretAngle + Math.PI / 2);
      ctx.shadowColor = "rgba(0,0,0,0.65)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
      ctx.drawImage(IMG.player_turret, -tw / 2, -th * 0.68 + state.turretRecoil, tw, th);
      ctx.restore();
    }

    // Glowing cyan Energy Shield Arc
    if (state.shieldHp > 0) {
      const shieldW = state.shieldOverdrive > 0 ? 78 : 52;
      const ratio = state.shieldHp / state.maxShield;
      const pulse = state.shieldPulse;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = state.shieldOverdrive > 0
        ? "rgba(103, 232, 249, 0.95)"
        : \`rgba(56, 189, 248, \${Math.min(1, 0.42 + ratio * 0.45 + pulse * 0.35)})\`;
      ctx.lineWidth = (state.shieldOverdrive > 0 ? 9 : 6) + pulse * 3;
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 16 + pulse * 10;
      ctx.beginPath();
      ctx.ellipse(state.playerX, py - 16, shieldW, 24, 0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(state.playerX, py - 16, shieldW - 1, 23, 0, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }

    // Ground Enemies first, then Air Enemies on top
    const orderedEnemies = [...state.enemies].sort((a, b) => (a.isAir ? 1 : 0) - (b.isAir ? 1 : 0));
    const nowMs = performance.now();
    for (const e of orderedEnemies) {
      const spr = (e.type === "jeep" || e.type === "bomber") ? IMG.enemy_jeep
        : (e.type === "heli" ? IMG.enemy_heli
        : (e.type === "boss" ? IMG.enemy_boss : IMG.enemy_tank));
      const sz = e.spriteSize;

      // Missile Truck targeting laser pre-fire warning
      if (e.isArtillery && e.lockWarn > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(251, 146, 60, 0.55)";
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y + e.radius);
        ctx.lineTo(e.x, bldgY());
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.isAir) {
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ctx.beginPath();
        ctx.ellipse(10, 18, sz * 0.28, sz * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(e.vx * 0.004);
      } else {
        ctx.shadowColor = "rgba(0,0,0,0.58)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 5;
      }

      if (spr) {
        const aspect = spr.width / Math.max(1, spr.height);
        const dw = aspect >= 1 ? sz : sz * aspect;
        const dh = aspect >= 1 ? sz / aspect : sz;
        ctx.drawImage(spr, -dw / 2, -dh / 2, dw, dh);
      }

      // Specialized Enemy Visual Overlays
      if (e.hasFrontShield && e.shieldBrokenTimer <= 0) {
        ctx.save();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 4;
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 4, e.radius + 3, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        ctx.restore();
      }
      if (e.isKamikaze) {
        const blink = (Math.sin(nowMs * 0.025) + 1) * 0.5;
        ctx.save();
        ctx.strokeStyle = \`rgba(244, 63, 94, \${0.45 + blink * 0.55})\`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = blink > 0.5 ? "#fef08a" : "#ef4444";
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (e.isArtillery) {
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(-11, -6, 6, 14);
        ctx.fillRect(5, -6, 6, 14);
        ctx.fillStyle = "#fde047";
        ctx.fillRect(-10, 6, 4, 3);
        ctx.fillRect(6, 6, 4, 3);
      }
      if (e.enraged) {
        ctx.save();
        ctx.strokeStyle = "rgba(244, 63, 94, 0.88)";
        ctx.lineWidth = 3.5;
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (e.isAir) {
        ctx.save();
        ctx.rotate(e.rotor);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-sz * 0.46, 0); ctx.lineTo(sz * 0.46, 0);
        ctx.moveTo(0, -sz * 0.46); ctx.lineTo(0, sz * 0.46);
        ctx.stroke();
        ctx.restore();
      }
      if (e.slowTimer > 0) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (e.hitFlash > 0) {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (e.hp < e.maxHp || e.type === "boss" || e.hasFrontShield) {
        const bw = e.radius * 2.1;
        const bx = e.x - bw / 2;
        const by = e.y - e.radius - 10;
        ctx.fillStyle = "rgba(2, 6, 23, 0.82)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
        ctx.fillStyle = e.type === "boss" ? "#f43f5e" : (e.hasFrontShield ? "#38bdf8" : "#22c55e");
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }

    // Muzzle flashes
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const m of state.muzzles) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      const mg = ctx.createRadialGradient(0, 0, 1, 0, 0, m.size);
      mg.addColorStop(0, "#ffffff");
      mg.addColorStop(0.5, m.color);
      mg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(m.size * 0.35, 0, m.size, m.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Distinct Player Projectiles: Sleek Blue Laser AP vs Chunky Rocket Shell HE
    for (const b of state.bullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      if (b.isHe && !b.isAux) {
        ctx.shadowColor = "#fb923c";
        ctx.shadowBlur = 14;
        // Rocket flame tail
        const fl = ctx.createLinearGradient(-20, 0, -4, 0);
        fl.addColorStop(0, "rgba(239,68,68,0)");
        fl.addColorStop(0.6, "#fb923c");
        fl.addColorStop(1, "#fef08a");
        ctx.fillStyle = fl;
        ctx.beginPath();
        ctx.ellipse(-10, 0, 11, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Rocket warhead body
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(3, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.shadowColor = b.color;
        ctx.shadowBlur = b.tier >= 3 ? 12 : 8;
        const len = b.tier >= 3 ? 18 : 15;
        const wid = b.tier >= 3 ? 4.4 : 3.6;
        const bg = ctx.createLinearGradient(-len, 0, len * 0.45, 0);
        bg.addColorStop(0, "rgba(255,255,255,0)");
        bg.addColorStop(0.5, b.color);
        bg.addColorStop(1, "#ffffff");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(0, 0, len, wid * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // HE Tier 3 Cluster Bomblets
    for (const bm of state.bomblets) {
      ctx.save();
      ctx.shadowColor = "#fb923c";
      ctx.shadowBlur = 8;
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(bm.x, bm.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemy Elongated Glowing Red Missiles
    for (const eb of state.enemyBullets) {
      ctx.save();
      ctx.translate(eb.x, eb.y);
      ctx.rotate(eb.angle);
      const len = eb.isBoss ? 15 : 12;
      const wid = eb.isBoss ? 5.6 : 4.2;
      ctx.shadowColor = eb.color;
      ctx.shadowBlur = 10;
      const mg = ctx.createLinearGradient(-len, 0, len * 0.6, 0);
      mg.addColorStop(0, "rgba(239, 68, 68, 0.05)");
      mg.addColorStop(0.45, eb.color);
      mg.addColorStop(1, "#fef08a");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, wid * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff1f2";
      ctx.beginPath();
      ctx.ellipse(len * 0.32, 0, len * 0.32, wid * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Shockwaves
    for (const s of state.shockwaves) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Animated Sprite Explosions
    for (const ex of state.explosions) {
      if (!IMG.explosion) continue;
      const prog = 1 - ex.life / ex.maxLife;
      const scale = prog < 0.35 ? (0.45 + (prog / 0.35) * 0.65) : (1.1 + (prog - 0.35) * 0.25);
      const alpha = prog < 0.55 ? 1 : Math.max(0, 1 - (prog - 0.55) / 0.45);
      const sz = ex.maxSize * scale;
      ctx.save();
      ctx.translate(ex.x, ex.y);
      ctx.rotate(ex.rot + prog * 0.4);
      ctx.globalAlpha = alpha;
      if (ex.bigFx) ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(IMG.explosion, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }

    // Sparks & Particles
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating combat numbers
    ctx.font = "900 12px -apple-system, sans-serif";
    ctx.textAlign = "center";
    for (const f of state.floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = "#000";
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    if (state.nukeFlash > 0) {
      ctx.fillStyle = \`rgba(255, 255, 255, \${state.nukeFlash * 0.88})\`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // --- HUD & Modals ---
  function syncHud() {
    if (!state) return;
    const hpPct = Math.max(0, Math.min(100, (state.baseHp / Math.max(1, state.maxBaseHp)) * 100));
    const hpFill = document.getElementById("hp-fill");
    hpFill.style.width = hpPct + "%";
    hpFill.style.background = hpPct > 60
      ? "linear-gradient(180deg, #4ade80, #16a34a)"
      : (hpPct > 30 ? "linear-gradient(180deg, #fde047, #eab308)" : "linear-gradient(180deg, #fb7185, #dc2626)");
    document.getElementById("hp-text").textContent = \`\${Math.ceil(state.baseHp)}/\${state.maxBaseHp}\`;
    document.getElementById("level-pill").textContent = \`第 \${state.level} 关\`;

    const wavePct = state.totalEnemies ? Math.round((state.killedEnemies / state.totalEnemies) * 100) : 0;
    document.getElementById("wave-fill").style.width = Math.min(100, wavePct) + "%";
    document.getElementById("wave-text").textContent = \`波次 \${state.killedEnemies}/\${state.totalEnemies}\`;

    const ePct = Math.round((state.energy / state.maxEnergy) * 100);
    document.getElementById("energy-fill").style.width = ePct + "%";
    document.getElementById("energy-text").textContent = \`能量 \${Math.floor(state.energy)}/\${state.maxEnergy}\`;

    document.getElementById("gold-val").textContent = String(save.gold);
    document.getElementById("silver-val").textContent = String(save.silver);

    const isHe = state.weapon === "he";
    const wpnBtn = document.getElementById("wpn-toggle");
    wpnBtn.classList.toggle("he-mode", isHe);
    document.getElementById("wpn-icon").textContent = isHe ? "🔥" : "⚡";
    document.getElementById("wpn-label").textContent = isHe ? "高爆 HE" : "穿甲 AP";
    document.getElementById("wpn-tier").textContent = romanTier(isHe ? heTier() : apTier());



    const spdBtn = document.getElementById("speed-btn");
    spdBtn.textContent = state.speed + "x";
    spdBtn.classList.toggle("active", state.speed > 1);

    const bgmBtn = document.getElementById("bgm-btn");
    bgmBtn.classList.toggle("active", save.bgmEnabled);
    bgmBtn.classList.toggle("muted", !save.bgmEnabled);

    CONFIG.skills.forEach((s) => {
      const btn = document.getElementById("skill-" + s.id);
      if (!btn) return;
      const unlocked = !!save.unlockedSkills[s.id];
      const cd = state.skillCooldowns[s.id] || 0;
      const enough = state.energy >= s.energyCost;
      btn.className = "skill-btn" + (!unlocked ? " locked" : (cd <= 0 && enough ? " ready" : " disabled"));
      const cdEl = btn.querySelector(".skill-cd");
      if (cdEl) {
        cdEl.style.display = unlocked && cd > 0 ? "flex" : "none";
        cdEl.textContent = Math.ceil(cd) + "s";
      }
    });
  }

  function renderSkillButtons() {
    const row = document.getElementById("skills-row");
    row.innerHTML = "";
    CONFIG.skills.forEach((s) => {
      const unlocked = !!save.unlockedSkills[s.id];
      const btn = document.createElement("button");
      btn.id = "skill-" + s.id;
      btn.className = "skill-btn" + (unlocked ? "" : " locked");
      btn.innerHTML = unlocked
        ? \`\${SKILL_SVGS[s.id] || s.shortLabel}<span class="skill-cost">\${s.energyCost}</span><div class="skill-cd" style="display:none"></div>\`
        : \`\${SKILL_SVGS.lock}<span class="skill-cost">★\${s.goldUnlockCost}</span>\`;
      btn.onclick = () => triggerSkill(s.id);
      row.appendChild(btn);
    });
  }

  function closeModal() {
    activeModal = null;
    document.getElementById("modal-overlay").classList.remove("open");
    if (state && !state.ended) {
      state.paused = false;
      AUDIO.syncBgm();
    }
  }

  function openPauseModal() {
    if (!state || state.ended) return;
    state.paused = true;
    activeModal = "pause";
    const box = document.getElementById("modal-box");
    box.innerHTML = \`
      <div class="modal-header"><div class="modal-title">游戏暂停 · 第 \${state.level} 关</div></div>
      <div class="summary-grid">
        <div class="stat-box"><small>当前分数</small><strong>\${state.score}</strong></div>
        <div class="stat-box"><small>历史最高</small><strong>\${Math.max(save.bestScore, state.score)}</strong></div>
      </div>
      <div class="primary-row">
        <button class="action-btn green" id="m-resume">继续战斗</button>
      </div>
      <div class="primary-row">
        <button class="action-btn slate" id="m-bgm">电子BGM：\${save.bgmEnabled ? "开" : "关"}</button>
        <button class="action-btn slate" id="m-sound">战斗音效：\${save.soundEnabled ? "开" : "关"}</button>
      </div>
      <div class="primary-row">
        <button class="action-btn red" id="m-restart">重玩本关（重置满建筑）</button>
      </div>
    \`;
    document.getElementById("modal-overlay").classList.add("open");
    document.getElementById("m-resume").onclick = closeModal;
    document.getElementById("m-bgm").onclick = () => {
      save.bgmEnabled = !save.bgmEnabled;
      persistLocal();
      syncHud();
      openPauseModal();
    };
    document.getElementById("m-sound").onclick = () => {
      save.soundEnabled = !save.soundEnabled;
      persistLocal();
      openPauseModal();
    };
    document.getElementById("m-restart").onclick = () => {
      save.buildingRatios = [1, 1, 1, 1];
      persistLocal();
      closeModal();
      startLevel(state.level);
    };
  }

  function openResultModal(victory) {
    activeModal = "result";
    const box = document.getElementById("modal-box");
    const starStr = victory ? ("★".repeat(state.stars || 1) + "☆".repeat(3 - (state.stars || 1))) : "☆☆☆";
    const aliveNum = state.aliveBuildings || 0;
    const repCost = victory ? totalRepairCost() : 0;
    const bestS = Number(save.bestStars[String(state.level)] || 0);
    const starTip = !victory ? "全毁无星级" : (bestS >= 3 ? "本关已满 3★" : ("冲 3★ 可再领 ★" + (2 - starsToGold(bestS))));
    box.innerHTML = \`
      <div class="modal-header">
        <div class="modal-title">\${victory ? "第 " + state.level + " 关守卫成功！" : "第 " + state.level + " 关失守"}</div>
        <div class="gold-txt" style="font-size:17px;letter-spacing:2px">\${starStr}</div>
      </div>
      <div class="summary-grid">
        <div class="stat-box"><small>本关获得银币</small><strong class="silver-txt">+\${state.earnedSilver} ⚙</strong></div>
        <div class="stat-box"><small>星级/首杀金币</small><strong class="gold-txt">+\${state.earnedGold} ★</strong></div>
        <div class="stat-box"><small>建筑完好度</small><strong>\${aliveNum} / 4 座</strong></div>
        <div class="stat-box"><small>星级进度</small><strong class="gold-txt" style="font-size:12px">\${starTip}</strong></div>
      </div>
      \${repCost > 0 ? \`<div class="primary-row"><button class="action-btn orange" id="r-repair" \${save.silver >= repCost ? "" : "disabled"}>一键维修/重建仓库（⚙ \${repCost}）</button></div>\` : ""}
      <div class="primary-row">
        <button class="action-btn" id="r-armory">军械库整备 / 升级</button>
      </div>
      \${victory ? \`<div class="primary-row">
        <button class="action-btn slate" id="r-replay">\${bestS < 3 ? "重玩本关冲 3★" : "重玩第 " + state.level + " 关"}</button>
        <button class="action-btn green" id="r-next">进入第 \${state.level + 1} 关</button>
      </div>\` : \`<div class="primary-row">
        <button class="action-btn green" id="r-next">重新挑战第 \${state.level} 关</button>
      </div>\`}
    \`;
    document.getElementById("modal-overlay").classList.add("open");
    const repBtn = document.getElementById("r-repair");
    if (repBtn) {
      repBtn.onclick = () => {
        if (save.silver < repCost) return;
        save.silver -= repCost;
        state.buildings.forEach((b) => { b.hp = b.maxHp; b.destroyed = false; });
        recalcBaseHp();
        syncBuildingRatiosToSave();
        persistLocal();
        AUDIO.repair();
        syncHud();
        openResultModal(true);
      };
    }
    document.getElementById("r-armory").onclick = () => openArmory(repCost > 0 ? "repair" : "base");
    const replayBtn = document.getElementById("r-replay");
    if (replayBtn) {
      replayBtn.onclick = () => {
        save.level = state.level;
        persistLocal();
        closeModal();
        startLevel(state.level);
      };
    }
    document.getElementById("r-next").onclick = () => {
      const nextLvl = victory ? state.level + 1 : state.level;
      save.level = nextLvl;
      if (!victory) save.buildingRatios = [1, 1, 1, 1];
      persistLocal();
      closeModal();
      startLevel(nextLvl);
    };
  }

  function openArmory(tab) {
    if (state) state.paused = true;
    armoryTab = tab || armoryTab;
    activeModal = "armory";
    const box = document.getElementById("modal-box");
    const u = save.upgrades;
    const apT = apTier();
    const heT = heTier();
    const apNext = u.firepower < 3 ? "Lv.3 进化双联激光" : (u.firepower < 5 ? "Lv.5 进化三联穿透" : "已满阶三联穿透");
    const heNext = u.heMastery < 3 ? "Lv.3 进化燃烧焦土" : (u.heMastery < 5 ? "Lv.5 进化集束子母弹" : "已满阶集束子母弹");

    const heGoldCosts = [0, 2, 3, 5, 7];
    const heCost = heGoldCosts[u.heMastery] || (u.heMastery * 2);
    const baseItems = [
      { key: "firepower", name: \`主炮穿甲 AP <span class="evo-pill">\${romanTier(apT)}阶</span>\`, sub: \`Lv.\${u.firepower} · \${apNext}\`, cost: 100 + u.firepower * 60 + (u.firepower - 1) * (u.firepower - 1) * 70, curr: "silver" },
      { key: "heMastery", name: \`主炮高爆 HE <span class="evo-pill">\${romanTier(heT)}阶</span>\`, sub: \`Lv.\${u.heMastery} · \${heNext}\`, cost: heCost, curr: "gold" },
      { key: "fireRate", name: "主炮射速", sub: \`Lv.\${u.fireRate} · 缩短主炮射击间隔\`, cost: 110 + u.fireRate * 65 + (u.fireRate - 1) * (u.fireRate - 1) * 55, curr: "silver" },
      { key: "shieldMax", name: "前沿防护罩", sub: \`Lv.\${u.shieldMax} · 提升蓝盾承伤上限\`, cost: 95 + u.shieldMax * 55 + (u.shieldMax - 1) * (u.shieldMax - 1) * 45, curr: "silver" },
      { key: "baseHp", name: "仓库装甲", sub: \`Lv.\${u.baseHp} · 提升 4 座仓库耐久上限\`, cost: 90 + u.baseHp * 55 + (u.baseHp - 1) * (u.baseHp - 1) * 45, curr: "silver" },
      { key: "energyRegen", name: "能量核心", sub: \`Lv.\${u.energyRegen} · 加快技能能量回复\`, cost: 110 + u.energyRegen * 60 + (u.energyRegen - 1) * (u.energyRegen - 1) * 50, curr: "silver" },
    ];

    let bodyHtml = "";
    const allRepCost = totalRepairCost();
    if (armoryTab === "repair") {
      if (state && state.buildings) {
        if (allRepCost > 0) {
          bodyHtml += \`<div class="card" style="border-color:rgba(251,146,60,0.55)">
            <div class="card-info"><div class="card-title">一键全部维修 / 重建</div><div class="card-sub">将所有受损与被毁建筑恢复至满耐久</div></div>
            <button class="buy-btn orange" id="rep-all-btn" \${save.silver >= allRepCost ? "" : "disabled"}>⚙ \${allRepCost}</button>
          </div>\`;
        }
        bodyHtml += state.buildings.map((b, idx) => {
          const cost = buildingRepairCost(b);
          const pct = Math.round((b.hp / b.maxHp) * 100);
          const status = b.destroyed || b.hp <= 0 ? "已摧毁（需重建）" : (pct >= 100 ? "完好无损" : \`受损 · 剩余 \${pct}%\`);
          const uri = SPRITE_URIS[b.sprite] || "";
          return \`<div class="card">
            <div class="card-left">
              <div class="aux-thumb"><img src="\${uri}" alt="" style="opacity:\${b.destroyed ? 0.3 : 1}" /></div>
              <div class="card-info">
                <div class="card-title">\${b.name}</div>
                <div class="card-sub">\${status}（\${Math.ceil(b.hp)}/\${b.maxHp}）</div>
              </div>
            </div>
            <button class="buy-btn \${b.destroyed ? "orange" : ""}" data-rep="\${idx}" data-cost="\${cost}" \${cost <= 0 || save.silver < cost ? "disabled" : ""}>\${cost <= 0 ? "满血" : (b.destroyed ? "重建 ⚙" + cost : "修 ⚙" + cost)}</button>
          </div>\`;
        }).join("");
      }
    } else if (armoryTab === "base") {
      bodyHtml = baseItems.map((it) => {
        const afford = it.curr === "gold" ? save.gold >= it.cost : save.silver >= it.cost;
        const sym = it.curr === "gold" ? "★" : "⚙";
        return \`<div class="card">
          <div class="card-info"><div class="card-title">\${it.name}</div><div class="card-sub">\${it.sub}</div></div>
          <button class="buy-btn \${it.curr === "gold" ? "gold" : ""}" data-upg="\${it.key}" data-cost="\${it.cost}" data-curr="\${it.curr}" \${afford ? "" : "disabled"}>\${sym} \${it.cost}</button>
        </div>\`;
      }).join("");
    } else if (armoryTab === "aux") {
      const tierNames = ["未部署", "Lv.1 单管轻型坦", "Lv.2 双管速射坦", "Lv.3 精英防空重坦"];
      bodyHtml = save.auxSlots.map((tier, idx) => {
        const maxed = tier >= 3;
        const cost = tier === 0 ? 300 + idx * 150 : (tier === 1 ? 520 : 920);
        const afford = !maxed && save.silver >= cost;
        const previewTier = Math.max(1, tier);
        const thumbUri = SPRITE_URIS["aux_tank_lv" + previewTier] || "";
        return \`<div class="card">
          <div class="card-left">
            <div class="aux-thumb lv\${tier}"><img src="\${thumbUri}" alt="" style="opacity:\${tier === 0 ? 0.42 : 1}" /></div>
            <div class="card-info">
              <div class="card-title">阵地 #\${idx + 1} · \${tierNames[tier]}</div>
              <div class="card-sub">\${tier === 0 ? "部署自动索敌的绿色轻型副炮" : (maxed ? "已满级 · 双炮+侧翼导弹防空溅射" : "升级后更换更强外观与火力")}</div>
            </div>
          </div>
          <button class="buy-btn" data-aux="\${idx}" data-cost="\${cost}" \${afford ? "" : "disabled"}>\${maxed ? "已满级" : "⚙ " + cost}</button>
        </div>\`;
      }).join("");
    } else {
      bodyHtml = CONFIG.skills.map((s) => {
        const unlocked = !!save.unlockedSkills[s.id];
        const afford = !unlocked && save.gold >= s.goldUnlockCost;
        return \`<div class="card">
          <div class="card-info">
            <div class="card-title">\${s.name}（耗能 \${s.energyCost}）</div>
            <div class="card-sub">\${s.description}</div>
          </div>
          <button class="buy-btn gold" data-skill="\${s.id}" data-cost="\${s.goldUnlockCost}" \${unlocked || !afford ? "disabled" : ""}>\${unlocked ? "已解锁" : "★ " + s.goldUnlockCost}</button>
        </div>\`;
      }).join("");
    }

    box.innerHTML = \`
      <div class="modal-header">
        <div class="modal-title">军械库</div>
        <div class="currency-box"><span class="gold-txt">★ \${save.gold}</span><span class="silver-txt">⚙ \${save.silver}</span></div>
      </div>
      <div class="tabs">
        <button class="tab-btn \${armoryTab === "base" ? "active" : ""}" data-tab="base">主炮进化</button>
        <button class="tab-btn \${armoryTab === "repair" ? "active" : ""}" data-tab="repair">仓库维修\${allRepCost > 0 ? " !" : ""}</button>
        <button class="tab-btn \${armoryTab === "aux" ? "active" : ""}" data-tab="aux">副炮(4)</button>
        <button class="tab-btn \${armoryTab === "skills" ? "active" : ""}" data-tab="skills">技能</button>
      </div>
      <div class="modal-body">\${bodyHtml}</div>
      <div class="primary-row">
        <button class="action-btn green" id="a-close">返回结算页</button>
      </div>
    \`;
    document.getElementById("modal-overlay").classList.add("open");

    box.querySelectorAll("[data-tab]").forEach((btn) => { btn.onclick = () => openArmory(btn.getAttribute("data-tab")); });
    const repAll = document.getElementById("rep-all-btn");
    if (repAll) {
      repAll.onclick = () => {
        const c = totalRepairCost();
        if (c <= 0 || save.silver < c) return;
        save.silver -= c;
        state.buildings.forEach((b) => { b.hp = b.maxHp; b.destroyed = false; });
        recalcBaseHp();
        syncBuildingRatiosToSave();
        persistLocal();
        AUDIO.repair();
        syncHud();
        openArmory("repair");
      };
    }
    box.querySelectorAll("[data-rep]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute("data-rep"));
        const cost = Number(btn.getAttribute("data-cost"));
        const b = state && state.buildings && state.buildings[idx];
        if (!b || cost <= 0 || save.silver < cost) return;
        save.silver -= cost;
        b.hp = b.maxHp;
        b.destroyed = false;
        recalcBaseHp();
        syncBuildingRatiosToSave();
        persistLocal();
        AUDIO.repair();
        syncHud();
        openArmory("repair");
      };
    });
    box.querySelectorAll("[data-upg]").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.getAttribute("data-upg");
        const cost = Number(btn.getAttribute("data-cost"));
        const curr = btn.getAttribute("data-curr");
        if (curr === "gold" && save.gold >= cost) { save.gold -= cost; save.upgrades[key] += 1; }
        else if (curr === "silver" && save.silver >= cost) { save.silver -= cost; save.upgrades[key] += 1; }
        else return;
        AUDIO.buy();
        if (state && !state.ended) {
          const st = derivedStats();
          const hpDiff = st.maxBaseHp - state.maxBaseHp;
          if (hpDiff > 0 && state.buildings) {
            const per = Math.floor(hpDiff / 4);
            const rem = hpDiff - per * 4;
            state.buildings.forEach((b, i) => {
              const add = per + (i < rem ? 1 : 0);
              b.maxHp += add;
              if (!b.destroyed && b.hp > 0) b.hp = Math.min(b.maxHp, b.hp + add);
            });
            recalcBaseHp();
            syncBuildingRatiosToSave();
          }
          state.maxShield = st.maxShield;
          state.shieldHp = Math.min(state.maxShield, state.shieldHp + 15);
        }
        persistLocal();
        syncHud();
        openArmory(armoryTab);
      };
    });
    box.querySelectorAll("[data-aux]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute("data-aux"));
        const cost = Number(btn.getAttribute("data-cost"));
        if (save.silver < cost || save.auxSlots[idx] >= 3) return;
        save.silver -= cost;
        save.auxSlots[idx] += 1;
        AUDIO.buy();
        persistLocal();
        syncHud();
        openArmory(armoryTab);
      };
    });
    box.querySelectorAll("[data-skill]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-skill");
        const cost = Number(btn.getAttribute("data-cost"));
        if (save.gold < cost || save.unlockedSkills[id]) return;
        save.gold -= cost;
        save.unlockedSkills[id] = true;
        AUDIO.buy();
        persistLocal();
        renderSkillButtons();
        syncHud();
        openArmory(armoryTab);
      };
    });
    document.getElementById("a-close").onclick = () => {
      if (state && state.ended) openResultModal(!!state.lastVictory);
      else closeModal();
    };
  }

  // --- Controls ---
  let dragging = false;
  function setPointerTarget(ev) {
    const rect = canvas.getBoundingClientRect();
    state.targetX = Math.max(34, Math.min(W - 34, ev.clientX - rect.left));
  }
  canvas.addEventListener("pointerdown", (ev) => {
    AUDIO.unlock();
    dragging = true;
    canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId);
    setPointerTarget(ev);
  });
  canvas.addEventListener("pointermove", (ev) => { if (dragging) setPointerTarget(ev); });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  document.getElementById("pause-btn").onclick = openPauseModal;
  document.getElementById("wpn-toggle").onclick = toggleWeapon;
  document.getElementById("speed-btn").onclick = () => {
    if (!state) return;
    AUDIO.unlock();
    state.speed = state.speed === 1 ? 2 : 1;
    syncHud();
  };
  document.getElementById("bgm-btn").onclick = () => {
    save.bgmEnabled = !save.bgmEnabled;
    persistLocal();
    if (save.bgmEnabled) AUDIO.unlock();
    syncHud();
    showToast(save.bgmEnabled ? "电子 BGM：已开启" : "电子 BGM：已静音");
  };

  // --- Main Loop ---
  let lastTs = performance.now();
  let hudAccum = 0;
  function loop(ts) {
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (state) {
      update(rawDt * state.speed);
      draw();
      hudAccum += rawDt;
      if (hudAccum >= 0.1) { hudAccum = 0; syncHud(); }
    }
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  loadSprites(() => {
    resize();
    startLevel(save.level);
    requestAnimationFrame(loop);
  });
})();
</script>
</body>
</html>`
}
