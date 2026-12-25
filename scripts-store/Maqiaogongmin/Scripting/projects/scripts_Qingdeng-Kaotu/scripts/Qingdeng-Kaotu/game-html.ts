// Complete vertical-portrait WebView HTML/CSS/JS builder for 《青灯考途》 v0.6.2

export function buildGameHtml(params: {
  assets: Record<string, string>
  data: unknown
  initialSave: string | null
}): string {
  const safeJson = (obj: unknown) =>
    JSON.stringify(obj).replace(/<\//g, "<\\/").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")

  const assetsJson = safeJson(params.assets)
  const dataJson = safeJson(params.data)
  const initialSaveJson = safeJson(params.initialSave)

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>青灯考途</title>
<style>
:root {
  --ink-bg: #0c1317;
  --ink-panel: rgba(16, 25, 30, 0.88);
  --ink-card: #162127;
  --ink-border: rgba(208, 179, 126, 0.32);
  --gold: #e0be7c;
  --gold-soft: #b9975b;
  --cinnabar: #c94c3c;
  --jade: #5ab693;
  --cyan: #5ca5c6;
  --purple: #9b6bc9;
  --paper: #efe6d5;
  --muted: #98a8ae;
  --safe-top: env(safe-area-inset-top, 12px);
  --safe-bottom: env(safe-area-inset-bottom, 14px);
}
* {
  box-sizing: border-box; -webkit-tap-highlight-color: transparent;
  user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
}
html, body {
  margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
  background: var(--ink-bg); color: var(--paper);
  font-family: "PingFang SC", "Songti SC", "Hiragino Sans GB", -apple-system, serif;
  overscroll-behavior: none; touch-action: manipulation; -webkit-touch-callout: none;
}
img { -webkit-user-drag: none; -webkit-touch-callout: none; }
button, .btn, .icon-btn, .skill-btn, .pre-equip-btn, .pouch-btn, .battle-skill-btn, .end-turn-btn,
.choice-btn, .tier-pill, .blessing-chip, .status-chip, .equip-pill, .equip-empty,
.counter-pill, .pouch-pill, .ap-badge, .armor-badge, .pile-pill, .enemy-intent, .enc-card,
.card-item, .stat-pill, .codex-tab, .codex-tile {
  touch-action: manipulation; -webkit-touch-callout: none;
}
#app {
  position: relative; width: 100%; height: 100%; overflow: hidden;
  display: flex; flex-direction: column;
}
#app.screen-shake { animation: appShake 0.26s ease; }
@keyframes appShake {
  0%, 100% { transform: translate(0, 0); }
  20% { transform: translate(-5px, 2px); }
  45% { transform: translate(5px, -2px); }
  70% { transform: translate(-3px, 1px); }
}
.bg-layer {
  position: absolute; inset: 0; background-size: cover; background-position: center;
  transition: background-image 0.6s ease, filter 0.4s ease;
  z-index: 0;
}
.bg-vignette {
  position: absolute; inset: 0; z-index: 1; pointer-events: none;
  background: linear-gradient(180deg, rgba(8,14,18,0.8) 0%, rgba(10,17,22,0.36) 36%, rgba(8,13,17,0.88) 84%, rgba(6,10,14,0.97) 100%);
}
#rain-canvas {
  position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0.46;
}
#damage-vignette {
  position: fixed; inset: 0; z-index: 44; pointer-events: none; opacity: 0;
  background: radial-gradient(circle at center, transparent 48%, rgba(201, 52, 38, 0.72) 100%);
  transition: opacity 0.12s ease;
}
#damage-vignette.flash { opacity: 1; }
#vfx-layer {
  position: fixed; inset: 0; z-index: 46; pointer-events: none; overflow: hidden;
}
.screen {
  position: relative; z-index: 3; flex: 1; display: none; flex-direction: column;
  width: 100%; height: 100%; overflow: hidden;
}
.screen.active { display: flex; }

/* Title Screen */
#screen-title {
  position: relative;
  justify-content: space-between; align-items: center;
  padding: calc(var(--safe-top) + 20px) 18px calc(var(--safe-bottom) + 18px);
}
.title-sound-btn {
  position: absolute;
  top: calc(var(--safe-top) + 12px);
  right: 14px;
  z-index: 6;
  min-width: 36px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 10px;
  font-size: 14px;
  background: rgba(16,25,30,0.78);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}
.title-header { text-align: center; margin-top: 4px; }
.title-badge {
  display: inline-block; padding: 4px 12px; border-radius: 999px;
  border: 1px solid rgba(224,190,124,0.45); background: rgba(16,25,30,0.68);
  color: var(--gold); font-size: 11px; letter-spacing: 3px; margin-bottom: 8px;
}
.title-main {
  font-size: 40px; font-weight: 700; letter-spacing: 10px; margin: 0;
  color: #f6ebd5; text-shadow: 0 4px 20px rgba(0,0,0,0.85), 0 0 24px rgba(224,190,124,0.32);
  padding-left: 10px;
}
.title-sub {
  margin-top: 6px; font-size: 12.5px; color: #c7d1d4; letter-spacing: 1.5px;
}
.hero-card {
  width: 100%; max-width: 348px; border-radius: 16px;
  background: rgba(14, 22, 27, 0.86); border: 1px solid var(--ink-border);
  backdrop-filter: blur(10px); padding: 12px; display: flex; gap: 12px; align-items: center;
  box-shadow: 0 12px 32px rgba(0,0,0,0.55);
}
.hero-portrait {
  width: 78px; height: 104px; border-radius: 10px; object-fit: cover;
  border: 1px solid rgba(224,190,124,0.5); flex-shrink: 0;
}
.hero-info h3 { margin: 0 0 4px; font-size: 17px; color: var(--gold); letter-spacing: 1px; }
.hero-tag {
  display: inline-block; font-size: 10px; padding: 2px 7px; border-radius: 6px;
  background: rgba(90,182,147,0.18); color: var(--jade); border: 1px solid rgba(90,182,147,0.38);
  margin-bottom: 5px;
}
.hero-info p { margin: 0; font-size: 11.5px; line-height: 1.48; color: #cfd8db; }

.tier-strip {
  width: 100%; max-width: 348px; display: flex; flex-direction: column; gap: 5px;
  background: rgba(14,22,27,0.78); border: 1px solid rgba(224,190,124,0.24);
  border-radius: 12px; padding: 8px 10px;
}
.tier-pills { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
.tier-pill {
  border: 1px solid rgba(255,255,255,0.16); background: rgba(20,30,36,0.9);
  color: #b8c6ca; border-radius: 8px; padding: 5px 4px; font-size: 11px; text-align: center;
  cursor: pointer;
}
.tier-pill.active {
  border-color: #f0cf7b; background: rgba(184,136,68,0.28); color: #fff4d6; font-weight: 700;
}
.tier-pill.locked { opacity: 0.42; cursor: not-allowed; }
.tier-desc { font-size: 11px; color: #c4d0d4; text-align: center; }

.title-actions { width: 100%; max-width: 348px; display: flex; flex-direction: column; gap: 8px; }
.title-sub-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.btn {
  appearance: none; border: 1px solid rgba(224,190,124,0.45); border-radius: 12px;
  background: linear-gradient(180deg, rgba(36,52,60,0.92), rgba(18,28,34,0.96));
  color: var(--paper); font-size: 14px; font-weight: 600; padding: 11px 14px;
  letter-spacing: 1px; cursor: pointer; transition: transform 0.12s ease, opacity 0.15s ease;
  text-align: center;
}
.btn:active { transform: scale(0.97); }
.btn-primary {
  background: linear-gradient(180deg, #b88844, #875d24);
  border-color: #f0d295; color: #fff8eb;
  box-shadow: 0 6px 20px rgba(184,136,68,0.35);
}
.btn-danger {
  background: linear-gradient(180deg, #a63d30, #78271e);
  border-color: #e47d6d; color: #fff4f2;
}
.btn-ghost {
  background: rgba(16, 25, 30, 0.76); border-color: rgba(255,255,255,0.18);
  color: #d6dfe2; font-size: 12.5px; padding: 9px 12px;
}
.btn-sm { padding: 6px 10px; font-size: 11.5px; border-radius: 9px; }

/* HUD Top Bar */
.hud {
  padding: calc(var(--safe-top) + 6px) 12px 7px;
  background: linear-gradient(180deg, rgba(10,16,20,0.94), rgba(10,16,20,0.72));
  border-bottom: 1px solid rgba(224,190,124,0.2);
  display: flex; flex-direction: column; gap: 5px; z-index: 5;
}
.hud-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.hud-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
.hud-avatar {
  width: 36px; height: 36px; border-radius: 10px; object-fit: cover; object-position: top;
  border: 1px solid var(--gold-soft); flex-shrink: 0;
}
.hud-stats { display: flex; flex-direction: column; gap: 3px; }
.hud-name-row { display: flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 600; }
.lv-pill {
  font-size: 10px; padding: 1px 6px; border-radius: 999px;
  background: rgba(224,190,124,0.2); color: var(--gold); border: 1px solid rgba(224,190,124,0.4);
}
.hp-bar-wrap {
  width: 110px; height: 12px; border-radius: 999px; background: rgba(255,255,255,0.12);
  overflow: hidden; position: relative; border: 1px solid rgba(255,255,255,0.14);
}
.hp-bar-fill {
  height: 100%; background: linear-gradient(90deg, #b83b2e, #df6452);
  transition: width 0.25s ease;
}
.hp-bar-text {
  position: absolute; inset: 0; font-size: 10px; line-height: 11px;
  text-align: center; color: #fff; font-weight: 700; text-shadow: 0 1px 2px #000;
}
.hud-pills { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }
.stat-pill {
  font-size: 11px; padding: 3px 6px; border-radius: 8px;
  background: rgba(24,36,43,0.88); border: 1px solid rgba(255,255,255,0.12);
  display: inline-flex; align-items: center; gap: 3px; white-space: nowrap;
}
.stat-pill.coin { color: #f0cf7b; border-color: rgba(240,207,123,0.3); }
.stat-pill.ren { color: #7edbb6; border-color: rgba(126,219,182,0.3); }
.stat-pill.zhi { color: #ef8a7a; border-color: rgba(239,138,122,0.3); }
.hud-subrow { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.blessings-strip {
  display: flex; align-items: center; gap: 5px; overflow-x: auto; flex: 1;
  scrollbar-width: none;
}
.blessings-strip::-webkit-scrollbar { display: none; }
.blessing-chip {
  font-size: 10px; padding: 2px 7px; border-radius: 999px; white-space: nowrap;
  background: rgba(224,190,124,0.14); border: 1px solid rgba(224,190,124,0.38); color: var(--gold);
  cursor: pointer;
}
.hud-tools { display: flex; gap: 5px; }
.icon-btn {
  background: rgba(24,36,43,0.88); border: 1px solid rgba(224,190,124,0.3);
  color: var(--paper); border-radius: 8px; padding: 4px 7px; font-size: 11px; cursor: pointer;
}

/* Exploration Screen */
.explore-body {
  flex: 1; display: flex; flex-direction: column; justify-content: space-between;
  padding: 10px 12px calc(var(--safe-bottom) + 12px); overflow: hidden;
}
.chapter-banner {
  background: rgba(14,22,27,0.8); border: 1px solid var(--ink-border);
  border-radius: 12px; padding: 8px 12px; display: flex; align-items: center; justify-content: space-between;
}
.chapter-banner .loc { font-size: 13px; color: var(--gold); font-weight: 600; }
.chapter-banner .prog { font-size: 11px; color: #c4d0d4; }
.progress-track {
  width: 100%; height: 5px; background: rgba(255,255,255,0.1); border-radius: 999px;
  margin-top: 6px; overflow: hidden;
}
.progress-fill {
  height: 100%; background: linear-gradient(90deg, var(--jade), var(--gold));
  transition: width 0.35s ease;
}

.table-stage {
  flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center;
  gap: 10px; padding: 8px 0;
}
.table-hint { font-size: 11.5px; color: #c5d1d4; text-align: center; text-shadow: 0 1px 4px #000; }
.encounter-row {
  width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
  align-items: stretch;
}
.encounter-row.boss-mode { display: flex; justify-content: center; }
.enc-card {
  position: relative; border-radius: 14px; overflow: hidden;
  background: #131e24; border: 1.5px solid rgba(224,190,124,0.45);
  box-shadow: 0 10px 24px rgba(0,0,0,0.55); cursor: pointer;
  display: flex; flex-direction: column; transition: transform 0.14s ease, opacity 0.16s ease;
  min-height: 218px;
  animation: encEnter 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes encEnter {
  0% { opacity: 0; transform: translateY(14px) scale(0.92); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
.enc-card.dismissing { opacity: 0; transform: translateY(-16px) scale(0.86); pointer-events: none; }
.enc-card:active { transform: scale(0.96); }
.enc-card.combat { border-color: rgba(212, 88, 70, 0.72); }
.enc-card.elite { border-color: #f09042; box-shadow: 0 0 18px rgba(240, 144, 66, 0.35); }
.enc-card.event { border-color: rgba(155, 107, 201, 0.75); }
.enc-card.node { border-color: rgba(90, 182, 147, 0.65); }
.enc-card.demon { border-color: rgba(215, 66, 86, 0.85); }
.enc-card.boss {
  width: 216px; min-height: 286px; border: 2px solid #e76552;
  box-shadow: 0 0 28px rgba(201, 76, 60, 0.48);
}
.enc-art { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block; }
.enc-overlay {
  position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(8,12,16,0.35) 0%, transparent 40%, rgba(8,12,16,0.92) 82%, rgba(8,12,16,0.98) 100%);
  display: flex; flex-direction: column; justify-content: space-between; padding: 7px;
}
.enc-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 4px; }
.enc-tag {
  font-size: 10px; padding: 2px 6px; border-radius: 6px; font-weight: 700;
  background: rgba(10,16,20,0.84); border: 1px solid rgba(255,255,255,0.2);
}
.enc-tag.combat { color: #f18d7e; border-color: rgba(241,141,126,0.5); }
.enc-tag.elite { color: #ffba6b; border-color: rgba(255,186,107,0.65); }
.enc-tag.event { color: #cfa7f7; border-color: rgba(207,167,247,0.5); }
.enc-tag.node { color: #8be0be; border-color: rgba(139,224,190,0.5); }
.enc-tag.demon { color: #ff7c94; border-color: rgba(255,124,148,0.6); }
.enc-dismiss {
  width: 24px; height: 24px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.35);
  background: rgba(12,18,22,0.86); color: #eee; font-size: 14px; line-height: 21px;
  text-align: center; cursor: pointer; padding: 0;
}
.enc-bottom { text-align: center; }
.enc-title { font-size: 12.5px; font-weight: 700; color: #f6ebd5; line-height: 1.25; }
.enc-sub { font-size: 10px; color: #bdcacf; margin-top: 2px; line-height: 1.25; }
.enc-empty {
  border-radius: 14px; border: 1px dashed rgba(255,255,255,0.16);
  background: rgba(12,18,22,0.35); min-height: 218px;
  display: flex; align-items: center; justify-content: center; color: #67787f; font-size: 11px;
}

.explore-footer { display: flex; align-items: stretch; gap: 6px; }
.skill-btn {
  flex: 1; display: flex; align-items: center; justify-content: space-between; gap: 5px;
  padding: 8px 9px; border-radius: 12px; min-width: 0;
  background: rgba(18, 30, 36, 0.9); border: 1px solid rgba(224,190,124,0.45);
  color: var(--paper); cursor: pointer; text-align: left;
}
.skill-btn.ready {
  background: linear-gradient(90deg, rgba(164,121,54,0.88), rgba(105,74,30,0.94));
  border-color: #f3d598; box-shadow: 0 0 18px rgba(224,190,124,0.35);
}
.skill-btn:disabled { opacity: 0.58; cursor: not-allowed; }
.skill-title { font-size: 12px; font-weight: 700; color: var(--gold); }
.skill-btn.ready .skill-title { color: #fff8ea; }
.skill-sub { font-size: 9.5px; color: #cad4d8; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pre-equip-btn, .pouch-btn {
  padding: 7px 9px; border-radius: 12px;
  background: rgba(18, 30, 36, 0.92); border: 1px solid rgba(224,190,124,0.45);
  color: var(--gold); font-size: 11px; font-weight: 700; cursor: pointer;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  white-space: nowrap;
}
.pouch-btn { border-color: rgba(235, 134, 92, 0.55); color: #ffc8a4; }
.pre-equip-btn span, .pouch-btn span { font-size: 9.5px; color: #c4d0d4; font-weight: 400; }

/* Combat Screen */
.combat-body {
  flex: 1; display: flex; flex-direction: column; justify-content: space-between;
  padding: 4px 8px calc(var(--safe-bottom) + 8px); overflow: hidden; gap: 3px;
}
.enemy-zone {
  position: relative; display: flex; flex-direction: column; align-items: center;
  padding-top: 1px;
}
.enemy-intent {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 3px 11px; border-radius: 999px; font-size: 11px; font-weight: 700;
  background: rgba(20, 26, 30, 0.92); border: 1px solid rgba(235, 118, 99, 0.65);
  color: #ffb6a8; margin-bottom: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.45);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
  max-width: 96%; text-align: center;
}
.enemy-intent.def { border-color: rgba(92,165,198,0.65); color: #a7ddf5; }
.enemy-intent.curse { border-color: rgba(155,107,201,0.7); color: #deb8ff; }
.enemy-intent.charge {
  border-color: #ff9c42; background: rgba(74, 24, 14, 0.94); color: #ffe09e;
  box-shadow: 0 0 16px rgba(255, 130, 56, 0.55);
  animation: chargePulse 1.3s ease-in-out infinite;
}
.enemy-intent.stunned {
  border-color: #7ee8be; background: rgba(16, 48, 38, 0.92); color: #a8ffe0;
}
@keyframes chargePulse {
  0%, 100% { box-shadow: 0 0 10px rgba(255, 130, 56, 0.45); }
  50% { box-shadow: 0 0 22px rgba(255, 168, 72, 0.85); }
}
.enemy-intent.firing {
  transform: scale(1.12);
  box-shadow: 0 0 18px rgba(235, 118, 99, 0.85);
}
.enemy-card-wrap {
  position: relative; width: 128px; height: 160px; border-radius: 14px; overflow: hidden;
  border: 2px solid rgba(224,190,124,0.48); box-shadow: 0 10px 26px rgba(0,0,0,0.62);
  background: #10191e; transition: transform 0.15s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.enemy-card-wrap.boss { border-color: #e46350; box-shadow: 0 0 24px rgba(228,99,80,0.38); }
.enemy-card-wrap.hidden-boss { border-color: #ff6b98; box-shadow: 0 0 28px rgba(235, 68, 128, 0.52); }
.enemy-card-wrap.target-glow {
  border-color: #ff6e58 !important;
  box-shadow: 0 0 0 3px rgba(255, 110, 88, 0.45), 0 0 32px rgba(255, 92, 68, 0.85) !important;
  transform: scale(1.04);
}
.enemy-card-wrap.hit { animation: shakeHit 0.28s ease; }
.enemy-card-wrap.lunge { animation: enemyLunge 0.3s cubic-bezier(0.32, 0, 0.22, 1); }
.enemy-flash {
  position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; z-index: 4;
}
.enemy-flash.on { animation: hitFlash 0.2s ease; }
@keyframes hitFlash { 0% { opacity: 0.72; } 100% { opacity: 0; } }
@keyframes shakeHit {
  0%,100% { transform: translateX(0); }
  22% { transform: translateX(-8px) rotate(-2deg); }
  55% { transform: translateX(8px) rotate(2deg); }
  80% { transform: translateX(-4px); }
}
@keyframes enemyLunge {
  0% { transform: translateY(0) scale(1); }
  38% { transform: translateY(24px) scale(1.09); }
  100% { transform: translateY(0) scale(1); }
}
.enemy-portrait { width: 100%; height: 100%; object-fit: cover; }
.enemy-nameplate {
  position: absolute; bottom: 0; left: 0; right: 0; padding: 14px 6px 5px;
  background: linear-gradient(180deg, transparent, rgba(7,11,14,0.94));
  text-align: center; font-size: 12px; font-weight: 700; color: #f6ebd5;
}
.enemy-bars {
  width: 240px; margin-top: 4px; display: flex; align-items: center; gap: 5px;
}
.enemy-hp-track {
  flex: 1; height: 14px; border-radius: 999px; background: rgba(255,255,255,0.12);
  overflow: hidden; position: relative; border: 1px solid rgba(255,255,255,0.18);
}
.enemy-hp-fill {
  height: 100%; background: linear-gradient(90deg, #9d2f24, #d95a49); transition: width 0.25s ease;
}
.enemy-hp-txt {
  position: absolute; inset: 0; text-align: center; font-size: 10.5px; line-height: 13px;
  font-weight: 700; color: #fff; text-shadow: 0 1px 2px #000;
}
.enemy-status-row {
  display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap;
  margin-top: 3px; max-width: 96%;
}
.status-chip {
  font-size: 10px; padding: 2px 7px; border-radius: 999px; font-weight: 700;
  background: rgba(18,28,34,0.9); border: 1px solid rgba(255,255,255,0.2);
}
.status-chip.passive { color: #f0cf7b; border-color: rgba(240,207,123,0.45); cursor: pointer; }
.status-chip.vuln { color: #ffaa66; border-color: rgba(255,170,102,0.65); background: rgba(65,30,16,0.85); }
.status-chip.poison { color: #8ff2b2; border-color: rgba(110,224,154,0.65); background: rgba(16,46,32,0.85); }
.status-chip.charge-chip { color: #ffe09e; border-color: #ff9c42; background: rgba(74, 24, 14, 0.9); }
.armor-badge {
  padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 700;
  background: rgba(92,165,198,0.22); border: 1px solid rgba(92,165,198,0.6); color: #a7e0fa;
  white-space: nowrap; transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.armor-badge.pulse {
  transform: scale(1.18); box-shadow: 0 0 14px rgba(130, 215, 255, 0.75);
}
.enemy-passive-line {
  margin-top: 2px; font-size: 10px; color: #cfd8db; text-align: center;
  max-width: 96%; line-height: 1.28; text-shadow: 0 1px 4px #000;
}

/* Equip, Counter & Pouch Bars */
.mid-stack { display: flex; flex-direction: column; gap: 4px; }
.mid-strip {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 4px 8px; border-radius: 10px;
  background: rgba(14,22,27,0.82); border: 1px solid rgba(224,190,124,0.24);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.mid-strip.target-glow-equip {
  border-color: #f4d28b;
  box-shadow: 0 0 18px rgba(224, 190, 124, 0.6);
}
.equip-slots { display: flex; align-items: center; gap: 5px; overflow-x: auto; flex: 1; scrollbar-width: none; }
.equip-slots::-webkit-scrollbar { display: none; }
.equip-pill {
  display: inline-flex; align-items: center; gap: 3px; padding: 2px 7px; border-radius: 8px;
  background: rgba(224,190,124,0.14); border: 1px solid rgba(224,190,124,0.45);
  font-size: 10.5px; color: var(--gold); white-space: nowrap;
  animation: equipPop 0.25s ease;
}
@keyframes equipPop {
  0% { transform: scale(0.75); opacity: 0.4; }
  70% { transform: scale(1.08); }
  100% { transform: scale(1); opacity: 1; }
}
.equip-empty {
  padding: 2px 6px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.2);
  font-size: 10px; color: #75868d; white-space: nowrap;
}
.counter-pill {
  padding: 2px 7px; border-radius: 8px; font-size: 10px; font-weight: 700;
  background: rgba(90,182,147,0.22); border: 1px solid rgba(90,182,147,0.65); color: #8ef0c9;
  white-space: nowrap; animation: equipPop 0.25s ease;
}
.counter-pill.sub-pill {
  background: rgba(235, 196, 110, 0.22); border-color: rgba(240, 212, 134, 0.75); color: #fff0c2;
}
.pouch-bar {
  display: flex; align-items: center; gap: 5px;
  padding: 3px 8px; border-radius: 10px;
  background: rgba(20, 18, 24, 0.8); border: 1px solid rgba(235, 134, 92, 0.26);
}
.pouch-label { font-size: 10px; color: #e2a586; font-weight: 700; white-space: nowrap; }
.pouch-slots { display: flex; align-items: center; gap: 5px; flex: 1; overflow-x: auto; scrollbar-width: none; }
.pouch-slots::-webkit-scrollbar { display: none; }
.pouch-pill {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px 2px 3px; border-radius: 8px;
  background: rgba(212, 102, 68, 0.2); border: 1px solid rgba(238, 146, 104, 0.58);
  font-size: 10px; font-weight: 700; color: #ffd9c0; white-space: nowrap; cursor: pointer;
}
.pouch-pill img { width: 18px; height: 18px; border-radius: 4px; object-fit: cover; }
.pouch-pill.empty {
  padding: 2px 7px; background: transparent; border: 1px dashed rgba(255,255,255,0.16);
  color: #6b7d85; font-weight: 400;
}

/* Player Combat Controls */
.player-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 2px 2px 3px;
}
.player-metrics { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.ap-badge {
  display: inline-flex; align-items: center; gap: 3px;
  padding: 4px 9px; border-radius: 999px; font-size: 12px; font-weight: 700;
  background: rgba(224,190,124,0.22); border: 1.5px solid var(--gold); color: #ffe7b3;
}
.pile-pill {
  appearance: none; font-family: inherit;
  font-size: 10.5px; font-weight: 600; color: #dce5e8; padding: 4px 7px; border-radius: 8px;
  background: rgba(18,29,36,0.9); border: 1px solid rgba(224,190,124,0.34);
  cursor: pointer; white-space: nowrap;
}
.pile-pill:active { transform: scale(0.95); }
.ap-badge, .armor-badge, .equip-pill, .equip-empty, .counter-pill, .enemy-intent,
.status-chip, .stat-pill.ren, .stat-pill.zhi, .enemy-card-wrap { cursor: pointer; }
.combat-actions { display: flex; align-items: center; gap: 6px; }
.battle-skill-btn {
  padding: 7px 9px; border-radius: 10px; font-size: 11.5px; font-weight: 700;
  background: rgba(22, 54, 62, 0.92); border: 1px solid rgba(110, 224, 198, 0.7);
  color: #a6fff0; cursor: pointer; white-space: nowrap;
}
.battle-skill-btn.ready {
  background: linear-gradient(180deg, #2d7d74, #1b524d);
  box-shadow: 0 0 14px rgba(90, 214, 188, 0.45);
}
.battle-skill-btn:disabled { opacity: 0.42; cursor: not-allowed; }
.end-turn-btn {
  padding: 7px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 700;
  background: linear-gradient(180deg, #b88844, #875d24); border: 1px solid #f2d394;
  color: #fff8eb; cursor: pointer; white-space: nowrap;
}
.end-turn-btn:disabled { opacity: 0.45; }

/* Adaptive Hand Cards */
.hand-zone {
  position: relative;
  display: flex; justify-content: center; align-items: flex-end;
  padding: 4px 2px 3px;
  min-height: 168px;
  overflow: visible;
  touch-action: none;
}
.hand-zone .card-item {
  width: var(--hand-card-w, 110px);
  min-width: 0;
  flex-shrink: 0;
  margin-left: var(--hand-overlap, 0px);
  transform: translateY(var(--fan-y, 0px)) rotate(var(--fan-rot, 0deg));
  transform-origin: center bottom;
  touch-action: none;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease, box-shadow 0.16s ease;
}
.hand-zone .card-item:first-child { margin-left: 0; }
.hand-zone .card-item.draw-in {
  animation: cardDrawIn 0.26s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes cardDrawIn {
  0% { opacity: 0; transform: translate(-48px, 34px) scale(0.76) rotate(-10deg); }
  100% { opacity: 1; transform: translateY(var(--fan-y, 0px)) rotate(var(--fan-rot, 0deg)); }
}
.hand-zone .card-item.dragging {
  transition: none !important;
  z-index: 85 !important;
  box-shadow: 0 18px 36px rgba(0,0,0,0.75), 0 0 20px rgba(224,190,124,0.45);
}
.hand-zone .card-item.drag-ready {
  box-shadow: 0 20px 42px rgba(0,0,0,0.8), 0 0 26px rgba(244, 210, 139, 0.9);
  border-color: #fff0c7 !important;
}
.hand-zone .card-item.shake-no { animation: cardNo 0.24s ease; }
@keyframes cardNo {
  0%,100% { transform: translateY(var(--fan-y, 0px)) rotate(var(--fan-rot, 0deg)); }
  25% { transform: translate(-6px, var(--fan-y, 0px)) rotate(var(--fan-rot, 0deg)); }
  75% { transform: translate(6px, var(--fan-y, 0px)) rotate(var(--fan-rot, 0deg)); }
}
.hand-zone.compact-4 .card-art-box { height: 62px; }
.hand-zone.compact-4 .card-name { font-size: 11px; }
.hand-zone.compact-4 .card-desc { font-size: 9.5px; line-height: 1.24; }
.hand-zone.compact-5 .card-art-box { height: 53px; }
.hand-zone.compact-5 .card-name { font-size: 10.5px; }
.hand-zone.compact-5 .card-desc { font-size: 8.8px; line-height: 1.2; }
.hand-zone.compact-5 .card-body { padding: 4px 4px 5px; }
.hand-zone.compact-5 .card-cost { width: 19px; height: 19px; font-size: 11px; line-height: 16px; }
.hand-zone.compact-5 .card-stars { font-size: 9px; padding: 1px 4px; }

.drag-hint-pill {
  position: fixed; left: 50%; transform: translateX(-50%);
  padding: 5px 14px; border-radius: 999px; font-size: 12px; font-weight: 700;
  background: rgba(18, 28, 34, 0.94); border: 1.5px solid #f4d28b; color: #fff4d6;
  box-shadow: 0 6px 20px rgba(0,0,0,0.65); z-index: 90; pointer-events: none;
  opacity: 0; transition: opacity 0.12s ease;
}
.drag-hint-pill.show { opacity: 1; }

.card-item {
  width: 112px; min-width: 112px; border-radius: 12px; overflow: hidden;
  background: #152026; border: 1.5px solid rgba(224,190,124,0.45);
  display: flex; flex-direction: column; position: relative;
  box-shadow: 0 6px 16px rgba(0,0,0,0.5); cursor: pointer;
  transition: transform 0.12s ease, opacity 0.15s ease;
}
.card-item.unplayable { opacity: 0.48; filter: grayscale(0.35); }
.card-item.pre-equipped { border-color: #6ef0bd !important; box-shadow: 0 0 14px rgba(110, 240, 189, 0.45); }
.card-item.type-attack { border-color: #d65f4d; }
.card-item.type-action { border-color: #5ca5c6; }
.card-item.type-equip { border-color: #e0be7c; }
.card-item.type-counter { border-color: #5ab693; }
.card-item.type-special { border-color: #ee8c45; }
.card-item.type-curse { border-color: #9b6bc9; background: #1e1627; }

.card-art-box { position: relative; width: 100%; height: 72px; overflow: hidden; }
.card-art-box img { width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.card-cost {
  position: absolute; top: 4px; left: 4px; width: 22px; height: 22px; border-radius: 999px;
  background: rgba(12,18,22,0.9); border: 1.5px solid var(--gold); color: #ffe7b3;
  font-size: 12px; font-weight: 800; line-height: 19px; text-align: center;
}
.card-stars {
  position: absolute; top: 4px; right: 4px; padding: 1px 5px; border-radius: 6px;
  background: rgba(12,18,22,0.85); color: #f6d379; font-size: 10px; letter-spacing: 0.5px;
}
.card-type-ribbon {
  position: absolute; bottom: 0; right: 0; padding: 1px 6px; font-size: 9px; font-weight: 700;
  border-top-left-radius: 6px; background: rgba(10,16,20,0.88); color: #dce5e8;
}
.card-eq-ribbon {
  position: absolute; bottom: 0; left: 0; padding: 1px 6px; font-size: 9px; font-weight: 700;
  border-top-right-radius: 6px; background: rgba(34,116,88,0.92); color: #e8fff6;
}
.card-body { padding: 5px 6px 6px; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.card-name { font-size: 11.5px; font-weight: 700; color: #f7ecd6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card-desc { font-size: 9.8px; line-height: 1.3; color: #c8d3d7; }

/* VFX Elements */
.vfx-fly {
  position: fixed; width: 64px; height: 86px; border-radius: 10px;
  border: 2px solid var(--gold); background: rgba(24, 36, 44, 0.9);
  box-shadow: 0 0 22px rgba(224, 190, 124, 0.75);
  pointer-events: none; z-index: 48;
  transition: transform 0.22s cubic-bezier(0.2, 0.85, 0.3, 1), opacity 0.22s ease;
}
.vfx-slash-wrap {
  position: fixed; width: 150px; height: 150px; transform: translate(-50%, -50%);
  pointer-events: none; z-index: 49;
}
.vfx-slash-line {
  position: absolute; left: 50%; top: 50%; width: 140px; height: 6px; border-radius: 999px;
  transform-origin: center;
  animation: slashAnim 0.32s cubic-bezier(0.15, 0.85, 0.3, 1) forwards;
}
@keyframes slashAnim {
  0% { opacity: 0; transform: translate(-50%, -50%) rotate(var(--ang)) scaleX(0.1); }
  25% { opacity: 1; transform: translate(-50%, -50%) rotate(var(--ang)) scaleX(1.1); }
  100% { opacity: 0; transform: translate(-50%, -50%) rotate(var(--ang)) scaleX(1.3); }
}
.vfx-ring {
  position: fixed; width: 44px; height: 44px; border-radius: 999px;
  transform: translate(-50%, -50%) scale(0.5);
  border: 3px solid #9be1ff; box-shadow: 0 0 18px rgba(155, 225, 255, 0.8);
  pointer-events: none; z-index: 48;
  animation: ringExpand 0.42s ease-out forwards;
}
@keyframes ringExpand {
  0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(2.8); }
}
.vfx-spark {
  position: fixed; width: 7px; height: 7px; border-radius: 999px;
  pointer-events: none; z-index: 49;
  animation: sparkFly 0.42s ease-out forwards;
}
@keyframes sparkFly {
  0% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  100% { opacity: 0; transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.2); }
}
.vfx-beam {
  position: fixed; width: 10px; border-radius: 999px;
  background: linear-gradient(180deg, #e8fff5, #5ab693, transparent);
  box-shadow: 0 0 22px #7ff5c5;
  transform-origin: bottom center; pointer-events: none; z-index: 49;
  animation: beamShoot 0.36s ease-out forwards;
}
@keyframes beamShoot {
  0% { opacity: 0.95; transform: translateX(-50%) scaleY(0.2); }
  40% { opacity: 1; transform: translateX(-50%) scaleY(1.05); }
  100% { opacity: 0; transform: translateX(-50%) scaleY(1.1); }
}

/* Anchored Floating Combat Text & Non-Overlapping Toast */
.float-pop {
  position: fixed; transform: translate(-50%, 0);
  font-size: 20px; font-weight: 800; pointer-events: none; z-index: 52;
  white-space: nowrap;
  text-shadow: 0 2px 8px rgba(0,0,0,0.95), 0 0 12px rgba(0,0,0,0.65);
  animation: floatUp 0.9s cubic-bezier(0.2, 0.8, 0.3, 1) forwards;
}
@keyframes floatUp {
  0% { opacity: 0; transform: translate(-50%, 10px) scale(0.8); }
  18% { opacity: 1; transform: translate(-50%, -4px) scale(1.12); }
  100% { opacity: 0; transform: translate(-50%, -48px) scale(0.95); }
}
#toast {
  position: fixed; left: 50%; bottom: calc(var(--safe-bottom) + 230px); transform: translateX(-50%);
  background: rgba(14, 22, 27, 0.94); border: 1px solid var(--gold); color: #f7ecd6;
  padding: 7px 14px; border-radius: 999px; font-size: 12px; z-index: 65;
  opacity: 0; pointer-events: none; transition: opacity 0.2s ease, transform 0.2s ease;
  max-width: 88%; text-align: center; box-shadow: 0 8px 24px rgba(0,0,0,0.6);
  backdrop-filter: blur(6px);
}
#toast.show { opacity: 1; }

/* Combat Voice Dialogue Bubble */
#voice-bubble {
  position: fixed; left: 50%; top: calc(var(--safe-top) + 64px);
  transform: translate(-50%, -8px);
  width: min(90vw, 376px); z-index: 62;
  display: flex; align-items: flex-start; gap: 8px;
  padding: 9px 13px; border-radius: 14px;
  background: rgba(12, 19, 24, 0.92);
  border: 1px solid rgba(217, 178, 108, 0.52);
  box-shadow: 0 10px 26px rgba(0,0,0,0.62);
  backdrop-filter: blur(8px);
  opacity: 0; pointer-events: none;
  transition: opacity 0.22s ease, transform 0.22s ease;
}
#voice-bubble.show {
  opacity: 1; pointer-events: auto;
  transform: translate(-50%, 0);
}
#voice-bubble.player {
  border-color: rgba(126, 232, 214, 0.56);
  background: rgba(10, 24, 28, 0.93);
}
#voice-bubble.enemy {
  border-color: rgba(235, 138, 122, 0.56);
  background: rgba(24, 14, 17, 0.93);
}
.voice-speaker {
  flex-shrink: 0; font-size: 10.5px; font-weight: 800;
  padding: 2px 7px; border-radius: 999px; margin-top: 1px;
  background: rgba(217, 178, 108, 0.2); color: #f6e1b2;
  border: 1px solid rgba(217, 178, 108, 0.35);
}
#voice-bubble.player .voice-speaker {
  background: rgba(126, 232, 214, 0.16); color: #a8fff0;
  border-color: rgba(126, 232, 214, 0.35);
}
#voice-bubble.enemy .voice-speaker {
  background: rgba(235, 138, 122, 0.18); color: #ffd0c6;
  border-color: rgba(235, 138, 122, 0.38);
}
.voice-text {
  font-size: 12.2px; line-height: 1.48; color: #f5ecdc;
  font-family: "Songti SC", "STSong", serif;
}

/* Boss Phase 2 Cutscene Overlay */
#boss-cutscene {
  position: fixed; inset: 0; z-index: 80;
  background: radial-gradient(circle at center, rgba(64, 16, 14, 0.92), rgba(5, 8, 11, 0.98));
  display: none; flex-direction: column; align-items: center; justify-content: center;
  padding: 24px; text-align: center; gap: 14px;
}
#boss-cutscene.open { display: flex; animation: cutFadeIn 0.24s ease; }
@keyframes cutFadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }
.cutscene-portrait {
  width: 210px; height: 274px; border-radius: 18px; object-fit: cover;
  border: 2.5px solid #ff6a52;
  box-shadow: 0 0 42px rgba(235, 76, 56, 0.72);
  animation: cutZoom 1.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
@keyframes cutZoom {
  0% { transform: scale(0.76); filter: brightness(2.2); }
  22% { transform: scale(1.04); filter: brightness(1.05); }
  100% { transform: scale(1); filter: brightness(1); }
}
.cutscene-badge {
  font-size: 12px; letter-spacing: 4px; color: #ff9c8a;
  padding: 3px 12px; border-radius: 999px; border: 1px solid rgba(255, 130, 110, 0.55);
  background: rgba(90, 20, 16, 0.65);
}
.cutscene-title {
  font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #fff1dc; margin: 0;
  text-shadow: 0 3px 18px rgba(235, 76, 56, 0.85);
}
.cutscene-quote { font-size: 14px; color: #ebd7c5; max-width: 300px; line-height: 1.55; margin: 0; }

/* Modal Overlay */
.modal-backdrop {
  position: fixed; inset: 0; z-index: 55; background: rgba(5, 9, 12, 0.84);
  backdrop-filter: blur(6px); display: none; align-items: center; justify-content: center;
  padding: calc(var(--safe-top) + 12px) 14px calc(var(--safe-bottom) + 12px);
}
.modal-backdrop.open { display: flex; }
.modal-box {
  width: 100%; max-width: 396px; max-height: 86vh; overflow-y: auto;
  background: #121c22; border: 1.5px solid rgba(224,190,124,0.45); border-radius: 18px;
  padding: 15px; box-shadow: 0 18px 46px rgba(0,0,0,0.75);
  display: flex; flex-direction: column; gap: 11px;
}
.modal-title { font-size: 16.5px; font-weight: 700; color: var(--gold); text-align: center; margin: 0; }
.modal-sub { font-size: 12px; color: #c5d1d5; text-align: center; line-height: 1.5; margin: 0; }
.dialogue-art {
  width: 128px; height: 168px; border-radius: 12px; object-fit: cover; margin: 0 auto;
  border: 1.5px solid rgba(224,190,124,0.5); display: block;
}
.dialogue-text {
  background: rgba(10,16,20,0.75); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 12px; padding: 11px 12px; font-size: 13px; line-height: 1.6; color: #e8e0cf;
}
.choice-list { display: flex; flex-direction: column; gap: 8px; }
.choice-btn {
  text-align: left; padding: 10px 12px; border-radius: 12px;
  background: rgba(24,36,43,0.92); border: 1px solid rgba(224,190,124,0.35);
  color: var(--paper); cursor: pointer; display: flex; flex-direction: column; gap: 3px;
}
.choice-btn.demon-btn { border-color: rgba(225, 86, 102, 0.55); background: rgba(42, 18, 24, 0.9); }
.choice-btn:active { transform: scale(0.98); }
.choice-head { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; }
.choice-class {
  font-size: 10px; padding: 1px 6px; border-radius: 5px;
  background: rgba(90,182,147,0.22); border: 1px solid rgba(90,182,147,0.5); color: #8ef0c9;
}
.choice-hint { font-size: 11px; color: var(--gold-soft); }
.choice-hint.unknown { color: #83949b; font-style: italic; }

.pick-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.pick-grid .card-item { width: 100%; min-width: 0; }
.shop-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 10px; border-radius: 10px; background: rgba(20,30,36,0.92);
  border: 1px solid rgba(255,255,255,0.12);
}
.shop-row img { width: 42px; height: 42px; border-radius: 8px; object-fit: cover; flex-shrink: 0; }
.shop-info { flex: 1; min-width: 0; }
.shop-info .n { font-size: 12.5px; font-weight: 700; color: #f6ebd5; }
.shop-info .d { font-size: 10.5px; color: #b9c7cb; line-height: 1.35; }
.deck-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
.deck-grid .card-item { width: 100%; min-width: 0; }
.talent-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 9px 10px; border-radius: 11px; background: rgba(20,30,36,0.92);
  border: 1px solid rgba(224,190,124,0.26);
}
.talent-row.active { border-color: #79e5b9; background: rgba(24,52,46,0.88); }

/* Upgrade Badge & Compare Modal */
.card-up-ribbon {
  position: absolute; bottom: 0; left: 0; padding: 1px 6px; font-size: 9px; font-weight: 700;
  border-top-right-radius: 6px; background: rgba(184,136,68,0.94); color: #fff8e6;
}
.upgrade-compare {
  display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: center;
}
.upgrade-col { display: flex; flex-direction: column; gap: 5px; align-items: center; }
.upgrade-col .card-item { width: 100%; min-width: 0; pointer-events: none; }
.upgrade-label {
  font-size: 11px; font-weight: 700; color: #b7c6cb; letter-spacing: 0.5px;
}
.upgrade-label.next { color: #f6d379; }
.upgrade-arrow {
  font-size: 20px; font-weight: 800; color: var(--gold);
  text-shadow: 0 0 12px rgba(224,190,124,0.55);
}
.upgrade-diff {
  background: rgba(16,28,34,0.88); border: 1px solid rgba(224,190,124,0.35);
  border-radius: 10px; padding: 8px 10px; font-size: 11.5px; line-height: 1.5; color: #e8e0cf;
}

/* Pile Viewer Tabs & Codex Tabs */
.pile-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.codex-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
.pile-tab, .codex-tab {
  appearance: none; font-family: inherit;
  border: 1px solid rgba(255,255,255,0.16); background: rgba(18,28,34,0.9);
  color: #b5c4c9; border-radius: 9px; padding: 7px 4px; font-size: 11px; font-weight: 600;
  cursor: pointer; text-align: center;
}
.pile-tab.active, .codex-tab.active {
  border-color: #f0cf7b; background: rgba(184,136,68,0.28); color: #fff4d6; font-weight: 700;
}
.codex-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
.codex-grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.codex-tile {
  position: relative; border-radius: 11px; overflow: hidden;
  background: #141f25; border: 1px solid rgba(224,190,124,0.36);
  cursor: pointer; display: flex; flex-direction: column;
}
.codex-tile.locked { border-color: rgba(255,255,255,0.12); opacity: 0.62; }
.codex-tile img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block; }
.codex-tile.square img { aspect-ratio: 1 / 1; }
.codex-tile.scene img { aspect-ratio: 9 / 14; }
.codex-tile.locked img { filter: brightness(0.16) grayscale(1) blur(2px); }
.codex-tile-cap {
  padding: 5px 5px 6px; text-align: center; background: rgba(10,16,20,0.92);
}
.codex-tile-name { font-size: 11px; font-weight: 700; color: #f6ebd5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.codex-tile-sub { font-size: 9.5px; color: #9fb0b6; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.codex-lock-mark {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  font-size: 20px; color: rgba(224,190,124,0.55); pointer-events: none; padding-bottom: 24px;
}
.codex-sec-hdr {
  font-size: 11.5px; font-weight: 700; color: var(--gold); letter-spacing: 1px;
  padding-top: 2px; border-bottom: 1px solid rgba(224,190,124,0.2); padding-bottom: 4px;
}
.ending-card {
  display: flex; gap: 10px; align-items: center; padding: 8px 10px; border-radius: 12px;
  background: rgba(18,28,34,0.92); border: 1px solid rgba(224,190,124,0.36); cursor: pointer;
}
.ending-card.locked { border-color: rgba(255,255,255,0.12); opacity: 0.68; cursor: default; }
.ending-card img {
  width: 54px; height: 76px; border-radius: 8px; object-fit: cover; flex-shrink: 0;
  border: 1px solid rgba(224,190,124,0.45);
}
.ending-card.locked img { filter: brightness(0.18) grayscale(1) blur(2px); }

/* Unified Inspector Overlay */
.inspect-backdrop {
  position: fixed; inset: 0; z-index: 95; background: rgba(4, 7, 10, 0.78);
  backdrop-filter: blur(6px); display: none; align-items: center; justify-content: center;
  padding: calc(var(--safe-top) + 14px) 16px calc(var(--safe-bottom) + 14px);
}
.inspect-backdrop.open { display: flex; animation: cutFadeIn 0.16s ease; }
.inspect-box {
  width: 100%; max-width: 360px; max-height: 82vh; overflow-y: auto;
  background: #111b21; border: 1.5px solid rgba(224,190,124,0.62); border-radius: 18px;
  padding: 14px; box-shadow: 0 20px 50px rgba(0,0,0,0.82);
  display: flex; flex-direction: column; gap: 10px;
}
.inspect-head { display: flex; gap: 12px; align-items: center; }
.inspect-art {
  width: 78px; height: 96px; border-radius: 11px; object-fit: cover; flex-shrink: 0;
  border: 1.5px solid rgba(224,190,124,0.55); background: #0c1317;
}
.inspect-art.square { width: 78px; height: 78px; }
.inspect-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.inspect-title { font-size: 16px; font-weight: 700; color: var(--gold); margin: 0; line-height: 1.25; }
.inspect-badges { display: flex; flex-wrap: wrap; gap: 4px; }
.inspect-badge {
  font-size: 10px; padding: 2px 7px; border-radius: 999px; font-weight: 700;
  background: rgba(24,38,46,0.92); border: 1px solid rgba(224,190,124,0.38); color: #efe6d5;
}
.inspect-desc {
  background: rgba(9,14,18,0.82); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 11px; padding: 10px 11px; font-size: 12.5px; line-height: 1.55; color: #efe6d5;
}
.inspect-section-title {
  font-size: 11px; font-weight: 700; color: var(--gold-soft); letter-spacing: 1px; margin: 2px 0 -4px;
}
.star-track { display: flex; flex-direction: column; gap: 5px; }
.star-row {
  display: flex; align-items: flex-start; gap: 7px; padding: 6px 8px; border-radius: 9px;
  background: rgba(18,28,34,0.75); border: 1px solid rgba(255,255,255,0.08);
  font-size: 11px; line-height: 1.4; color: #b9c7cb;
}
.star-row.current {
  border-color: rgba(240,207,123,0.65); background: rgba(184,136,68,0.18); color: #fff4d6;
}
.star-tag {
  font-weight: 800; color: #f6d379; white-space: nowrap; min-width: 44px;
}
.kw-list { display: flex; flex-direction: column; gap: 5px; }
.kw-item {
  padding: 6px 9px; border-radius: 9px;
  background: rgba(15,24,30,0.9); border: 1px solid rgba(90,182,147,0.28);
  font-size: 11px; line-height: 1.42; color: #cdd8dc;
}
.kw-name { color: #8ef0c9; font-weight: 700; margin-right: 4px; }
.inspect-foot { font-size: 10.5px; color: #7f9198; text-align: center; }

/* Full-Size Artwork Lightbox */
.lightbox-backdrop {
  position: fixed; inset: 0; z-index: 100; background: rgba(3, 5, 8, 0.92);
  backdrop-filter: blur(8px); display: none; align-items: center; justify-content: center;
  padding: calc(var(--safe-top) + 12px) 14px calc(var(--safe-bottom) + 12px);
}
.lightbox-backdrop.open { display: flex; animation: cutFadeIn 0.16s ease; }
.lightbox-box {
  width: 100%; max-width: 392px; max-height: 88vh; overflow-y: auto;
  background: #10191f; border: 1.5px solid rgba(224,190,124,0.58); border-radius: 18px;
  padding: 13px; box-shadow: 0 22px 54px rgba(0,0,0,0.9);
  display: flex; flex-direction: column; gap: 9px; align-items: center;
}
.lightbox-img {
  width: 100%; max-height: 54vh; object-fit: contain; border-radius: 12px;
  border: 1px solid rgba(224,190,124,0.38); background: #080d10;
}
.lightbox-title { font-size: 17px; font-weight: 700; color: var(--gold); margin: 0; text-align: center; }
.lightbox-sub { font-size: 11.5px; color: #a8babf; margin: -4px 0 0; text-align: center; }
.lightbox-lore {
  width: 100%; background: rgba(9,14,18,0.85); border: 1px solid rgba(255,255,255,0.12);
  border-radius: 11px; padding: 10px 11px; font-size: 12.5px; line-height: 1.58; color: #efe6d5;
}
</style>
</head>
<body>
<div id="app">
  <div id="bg-layer" class="bg-layer"></div>
  <div class="bg-vignette"></div>
  <canvas id="rain-canvas"></canvas>
  <div id="damage-vignette"></div>
  <div id="vfx-layer"></div>
  <div id="drag-hint-pill" class="drag-hint-pill">↑ 松手施展</div>

  <!-- Title Screen -->
  <section id="screen-title" class="screen active">
    <button id="btn-sound-t" class="icon-btn title-sound-btn" aria-label="声音开关">🔊</button>
    <div class="title-header">
      <div class="title-badge">聊斋志异 · 竖屏构筑 v0.6.2</div>
      <h1 class="title-main">青灯考途</h1>
      <div class="title-sub">第一章 · 暮雨兰若（三幕 24 遭遇 · 含隐藏地宫）</div>
    </div>

    <div class="hero-card">
      <img id="title-hero-img" class="hero-portrait" alt="沈青崖" />
      <div class="hero-info">
        <h3>沈青崖</h3>
        <span class="hero-tag">儒生 · 器物 / 破招 / 符囊</span>
        <p>赴京赶考误入兰若古刹。以文房四宝铺场、青灯破招打断蓄力、随身符囊化险为夷，揭开地宫真结局。</p>
      </div>
    </div>

    <div class="tier-strip">
      <div id="tier-pills" class="tier-pills"></div>
      <div id="tier-desc" class="tier-desc">标准难度，完整体验第一章兰若古刹。</div>
    </div>

    <div class="title-actions">
      <button id="btn-continue" class="btn btn-primary" style="display:none;">继续上次考途</button>
      <button id="btn-new-run" class="btn btn-primary">执灯启程（新局）</button>
      <div class="title-sub-actions">
        <button id="btn-talents" class="btn btn-ghost">✦ 青灯天赋</button>
        <button id="btn-codex" class="btn btn-ghost">📖 兰若志异录</button>
      </div>
    </div>
  </section>

  <!-- Explore Screen -->
  <section id="screen-explore" class="screen">
    <div class="hud">
      <div class="hud-row">
        <div class="hud-left">
          <img id="hud-avatar-e" class="hud-avatar" alt="沈青崖" />
          <div class="hud-stats">
            <div class="hud-name-row">
              <span>沈青崖</span>
              <span id="hud-lv-e" class="lv-pill">Lv.1</span>
            </div>
            <div class="hp-bar-wrap">
              <div id="hud-hp-fill-e" class="hp-bar-fill" style="width:100%"></div>
              <div id="hud-hp-txt-e" class="hp-bar-text">38/38</div>
            </div>
          </div>
        </div>
        <div class="hud-pills">
          <span id="hud-coin-e" class="stat-pill coin">💰 22</span>
          <span id="hud-ren-e" class="stat-pill ren">仁 0</span>
          <span id="hud-zhi-e" class="stat-pill zhi">执 0</span>
        </div>
      </div>
      <div class="hud-subrow">
        <div id="hud-blessings-e" class="blessings-strip"></div>
        <div class="hud-tools">
          <button id="btn-deck-e" class="icon-btn">牌库 10</button>
          <button id="btn-sound-e" class="icon-btn">🔊</button>
          <button id="btn-home-e" class="icon-btn">主界面</button>
        </div>
      </div>
    </div>

    <div class="explore-body">
      <div class="chapter-banner">
        <div style="flex:1;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span id="explore-loc" class="loc">第一幕 · 暮雨山门</span>
            <span id="explore-prog" class="prog">剩余遭遇 24 / 24</span>
          </div>
          <div class="progress-track"><div id="explore-prog-fill" class="progress-fill" style="width:0%"></div></div>
        </div>
      </div>

      <div class="table-stage">
        <div id="table-hint" class="table-hint">择一遭遇前行；非战斗牌可点右上角 × 跳过，亦可留置桌面待用</div>
        <div id="encounter-row" class="encounter-row"></div>
      </div>

      <div class="explore-footer">
        <button id="btn-skill" class="skill-btn">
          <div style="min-width:0;">
            <div class="skill-title">📖 温故知新</div>
            <div id="skill-sub" class="skill-sub">战斗充能中 (0/3)</div>
          </div>
          <span id="skill-badge" class="lv-pill">3战</span>
        </button>
        <button id="btn-pre-equip" class="pre-equip-btn">
          🪶 预装
          <span id="pre-equip-sub">0/1</span>
        </button>
        <button id="btn-pouch-e" class="pouch-btn">
          🧧 符囊
          <span id="pouch-e-sub">1/3</span>
        </button>
      </div>
    </div>
  </section>

  <!-- Combat Screen -->
  <section id="screen-combat" class="screen">
    <div class="hud">
      <div class="hud-row">
        <div class="hud-left">
          <img id="hud-avatar-c" class="hud-avatar" alt="沈青崖" />
          <div class="hud-stats">
            <div class="hud-name-row">
              <span>沈青崖</span>
              <span id="hud-lv-c" class="lv-pill">Lv.1</span>
            </div>
            <div class="hp-bar-wrap">
              <div id="hud-hp-fill-c" class="hp-bar-fill" style="width:100%"></div>
              <div id="hud-hp-txt-c" class="hp-bar-text">38/38</div>
            </div>
          </div>
        </div>
        <div class="hud-pills">
          <span id="hud-coin-c" class="stat-pill coin">💰 22</span>
          <span id="hud-ren-c" class="stat-pill ren">仁 0</span>
          <span id="hud-zhi-c" class="stat-pill zhi">执 0</span>
        </div>
      </div>
      <div class="hud-subrow">
        <div id="hud-blessings-c" class="blessings-strip"></div>
        <div class="hud-tools">
          <button id="btn-deck-c" class="icon-btn">牌库</button>
          <button id="btn-sound-c" class="icon-btn">🔊</button>
        </div>
      </div>
    </div>

    <div class="combat-body">
      <div class="enemy-zone">
        <div id="enemy-intent" class="enemy-intent">⚔️ 爪击 5</div>
        <div id="enemy-card-wrap" class="enemy-card-wrap">
          <img id="enemy-img" class="enemy-portrait" alt="敌方" />
          <div id="enemy-flash" class="enemy-flash"></div>
          <div id="enemy-name" class="enemy-nameplate">讨封黄皮子</div>
        </div>
        <div class="enemy-bars">
          <div class="enemy-hp-track">
            <div id="enemy-hp-fill" class="enemy-hp-fill" style="width:100%"></div>
            <div id="enemy-hp-txt" class="enemy-hp-txt">26 / 26</div>
          </div>
          <span id="enemy-armor" class="armor-badge" style="display:none;">🛡️ 0</span>
        </div>
        <div id="enemy-status-row" class="enemy-status-row"></div>
        <div id="enemy-passive-line" class="enemy-passive-line"></div>
      </div>

      <div class="mid-stack">
        <div id="mid-strip" class="mid-strip">
          <div id="equip-slots" class="equip-slots"></div>
          <span id="sub-pill" class="counter-pill sub-pill" style="display:none;">🎎 替身</span>
          <span id="counter-pill" class="counter-pill" style="display:none;">🛡️ 反制</span>
        </div>
        <div id="pouch-bar" class="pouch-bar">
          <span class="pouch-label">🧧 符囊</span>
          <div id="pouch-slots" class="pouch-slots"></div>
        </div>
      </div>

      <div>
        <div id="player-bar" class="player-bar">
          <div class="player-metrics">
            <span id="combat-ap" class="ap-badge">🏮 1/1</span>
            <span id="combat-armor" class="armor-badge">🛡️ 0</span>
            <button id="btn-draw-pile" class="pile-pill" type="button">抽 0</button>
            <button id="btn-discard-pile" class="pile-pill" type="button">弃 0</button>
          </div>
          <div class="combat-actions">
            <button id="btn-battle-skill" class="battle-skill-btn ready">🏮 挑灯</button>
            <button id="btn-end-turn" class="end-turn-btn">结束回合</button>
          </div>
        </div>
        <div id="hand-zone" class="hand-zone"></div>
      </div>
    </div>
  </section>

  <!-- Boss Phase 2 Cutscene -->
  <div id="boss-cutscene">
    <div class="cutscene-badge">妖相现世 · 二阶段</div>
    <img id="cutscene-img" class="cutscene-portrait" alt="枯槐诡僧" />
    <h2 id="cutscene-title" class="cutscene-title">枯槐诡僧</h2>
    <p id="cutscene-quote" class="cutscene-quote"></p>
  </div>

  <!-- Modal -->
  <div id="modal-backdrop" class="modal-backdrop">
    <div id="modal-box" class="modal-box"></div>
  </div>

  <!-- Unified Inspector Overlay -->
  <div id="inspect-backdrop" class="inspect-backdrop">
    <div id="inspect-box" class="inspect-box"></div>
  </div>

  <!-- Full-Size Artwork Lightbox -->
  <div id="lightbox-backdrop" class="lightbox-backdrop">
    <div id="lightbox-box" class="lightbox-box"></div>
  </div>

  <div id="voice-bubble" class="voice-bubble"><span id="voice-speaker" class="voice-speaker"></span><span id="voice-text" class="voice-text"></span></div>
  <div id="toast"></div>
</div>

<script>
(function() {
  document.addEventListener("contextmenu", e => { e.preventDefault(); });
  document.addEventListener("selectstart", e => { e.preventDefault(); });
  document.addEventListener("dragstart", e => { e.preventDefault(); });

  const ASSETS = ${assetsJson};
  const DATA = ${dataJson};
  const INITIAL_SAVE = ${initialSaveJson};
  const LS_KEY = "qingdeng_kaotu_save_v1";

  const CARD_MAP = {};
  DATA.cards.forEach(c => { CARD_MAP[c.id] = c; });
  const BLESSING_MAP = {};
  DATA.blessings.forEach(b => { BLESSING_MAP[b.id] = b; });
  const TALENT_MAP = {};
  DATA.talents.forEach(t => { TALENT_MAP[t.id] = t; });
  const CONSUMABLE_MAP = {};
  (DATA.consumables || []).forEach(it => { CONSUMABLE_MAP[it.id] = it; });
  const SCENE_SET = new Set((DATA.codex && DATA.codex.scenes || []).map(s => s.id));
  const POUCH_MAX = (DATA.meta && DATA.meta.protagonist && DATA.meta.protagonist.initPouchSlots) || 3;

  const TYPE_LABELS = {
    attack: "攻击", action: "行动", equip: "装备",
    counter: "反制", special: "符箓", curse: "诅咒"
  };

  let uidCounter = 1;
  let combatSeq = 1;
  function nextUid() { return "c_" + (uidCounter++) + "_" + Math.floor(Math.random() * 10000); }
  function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

  let store = {
    meta: {
      runsCompleted: 0,
      rememberedChoices: {},
      unlockedCards: {},
      unlockedEnemies: {},
      unlockedScenes: { bg_01_temple_gate: true },
      unlockedItems: {},
      unlockedNodes: {},
      unlockedEndings: [],
      sparks: 0,
      talents: {},
      maxClearedTier: -1,
      selectedTier: 0
    },
    run: null,
    soundOn: true
  };

  let combat = null;

  // --- Codex Auto-Unlock Helpers ---
  function unlockCodexEnemy(id) {
    if (!id || !DATA.enemies[id]) return;
    if (!store.meta.unlockedEnemies) store.meta.unlockedEnemies = {};
    if (!store.meta.unlockedEnemies[id]) {
      store.meta.unlockedEnemies[id] = true;
      persistState();
    }
  }
  function unlockCodexScene(id) {
    if (!id || !SCENE_SET.has(id)) return;
    if (!store.meta.unlockedScenes) store.meta.unlockedScenes = {};
    if (!store.meta.unlockedScenes[id]) {
      store.meta.unlockedScenes[id] = true;
      persistState();
    }
  }
  function unlockCodexItem(id) {
    if (!id || !CONSUMABLE_MAP[id]) return;
    if (!store.meta.unlockedItems) store.meta.unlockedItems = {};
    if (!store.meta.unlockedItems[id]) {
      store.meta.unlockedItems[id] = true;
      persistState();
    }
  }
  function unlockCodexNode(id) {
    if (!id) return;
    if (!store.meta.unlockedNodes) store.meta.unlockedNodes = {};
    if (!store.meta.unlockedNodes[id]) {
      store.meta.unlockedNodes[id] = true;
      persistState();
    }
  }

  function countUnlockedArtworks() {
    const unlocked = new Set(["char_scholar"]);
    Object.keys(store.meta.unlockedScenes || {}).forEach(k => { if (store.meta.unlockedScenes[k] && ASSETS[k]) unlocked.add(k); });
    Object.keys(store.meta.unlockedNodes || {}).forEach(k => { if (store.meta.unlockedNodes[k] && ASSETS[k]) unlocked.add(k); });
    Object.keys(store.meta.unlockedCards || {}).forEach(cid => {
      if (store.meta.unlockedCards[cid] && CARD_MAP[cid] && ASSETS[CARD_MAP[cid].art]) unlocked.add(CARD_MAP[cid].art);
    });
    Object.keys(store.meta.unlockedItems || {}).forEach(iid => {
      if (store.meta.unlockedItems[iid] && CONSUMABLE_MAP[iid] && ASSETS[CONSUMABLE_MAP[iid].art]) unlocked.add(CONSUMABLE_MAP[iid].art);
    });
    Object.keys(store.meta.unlockedEnemies || {}).forEach(eid => {
      const e = DATA.enemies[eid];
      if (store.meta.unlockedEnemies[eid] && e) {
        if (ASSETS[e.art]) unlocked.add(e.art);
        if (e.artPhase2 && ASSETS[e.artPhase2]) unlocked.add(e.artPhase2);
        if (eid === "fox" && ASSETS.char_fox) unlocked.add("char_fox");
      }
    });
    if (store.meta.unlockedNodes && store.meta.unlockedNodes.node_sutra_shelf && ASSETS.char_old_librarian) {
      unlocked.add("char_old_librarian");
    }
    if (store.meta.rememberedChoices && (store.meta.rememberedChoices.fox_mercy_direct || store.meta.rememberedChoices.fox_tempt_trade)) {
      if (ASSETS.char_fox) unlocked.add("char_fox");
    }
    const totalArt = Object.keys(ASSETS).filter(k => !k.startsWith("vo_") && !k.startsWith("bgm_") && !k.startsWith("sfx_")).length;
    return { count: unlocked.size, total: totalArt };
  }

  // --- Web Audio Engine + Looping BGM Crossfade & Voice Ducking ---
  let audioCtx = null;
  let masterGain = null;
  let bgmBusGain = null;
  let noiseBuf = null;
  let rainNode = null;
  let rainGain = null;

  const BGM_BASE_VOL = 0.42;
  const BGM_DUCK_RATIO = 0.30;
  const BGM_FADE_SEC = 0.8;
  const bgmBufferCache = {};
  const bgmDecoding = {};
  let bgmCurrentNode = null;
  let bgmCurrentGain = null;
  let bgmCurrentKey = null;
  let bgmDesiredKey = null;
  let bgmDucked = false;
  let bgmPlayToken = 0;

  function dataUriToArrayBuffer(dataUri) {
    const comma = dataUri.indexOf(",");
    const b64 = comma >= 0 ? dataUri.slice(comma + 1) : dataUri;
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function getBgmBusTarget() {
    if (!store.soundOn) return 0;
    return bgmDucked ? (BGM_BASE_VOL * BGM_DUCK_RATIO) : BGM_BASE_VOL;
  }

  function applyBgmBusGain(tc) {
    if (!audioCtx || !bgmBusGain) return;
    const now = audioCtx.currentTime;
    try {
      bgmBusGain.gain.cancelScheduledValues(now);
      bgmBusGain.gain.setTargetAtTime(getBgmBusTarget(), now, tc || 0.08);
    } catch {}
  }

  function setBgmDuck(ducked) {
    bgmDucked = !!ducked;
    applyBgmBusGain(0.08);
  }

  function stopBgmNode(node, gainNode, fadeSec) {
    if (!node) return;
    const ctx = audioCtx;
    if (ctx && gainNode && fadeSec > 0) {
      const now = ctx.currentTime;
      try {
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(gainNode.gain.value, now);
        gainNode.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
        node.stop(now + fadeSec + 0.05);
        return;
      } catch {}
    }
    try { node.stop(); } catch {}
    try { node.disconnect(); } catch {}
    if (gainNode) { try { gainNode.disconnect(); } catch {} }
  }

  function loadBgmBuffer(key) {
    if (!audioCtx || !key || !ASSETS || !ASSETS[key]) return Promise.resolve(null);
    if (bgmBufferCache[key]) return Promise.resolve(bgmBufferCache[key]);
    if (bgmDecoding[key]) return bgmDecoding[key];
    const p = (async () => {
      try {
        const ab = dataUriToArrayBuffer(ASSETS[key]);
        const buf = await audioCtx.decodeAudioData(ab);
        bgmBufferCache[key] = buf;
        return buf;
      } catch (e) {
        return null;
      } finally {
        delete bgmDecoding[key];
      }
    })();
    bgmDecoding[key] = p;
    return p;
  }

  function startDecodedBgm(key, buf) {
    if (!audioCtx || !bgmBusGain || !buf || !store.soundOn || bgmDesiredKey !== key) return;
    if (bgmCurrentKey === key && bgmCurrentNode) {
      applyBgmBusGain(0.12);
      return;
    }
    const oldNode = bgmCurrentNode;
    const oldGain = bgmCurrentGain;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1.0, now + BGM_FADE_SEC);
    src.connect(g);
    g.connect(bgmBusGain);
    try { src.start(now); } catch { return; }
    bgmCurrentNode = src;
    bgmCurrentGain = g;
    bgmCurrentKey = key;
    if (oldNode) stopBgmNode(oldNode, oldGain, BGM_FADE_SEC);
    applyBgmBusGain(0.12);
  }

  function playBgm(key) {
    bgmDesiredKey = key || null;
    if (!key || !ASSETS || !ASSETS[key]) return;
    if (!store.soundOn) {
      if (bgmCurrentNode) {
        stopBgmNode(bgmCurrentNode, bgmCurrentGain, 0.15);
        bgmCurrentNode = null;
        bgmCurrentGain = null;
        bgmCurrentKey = null;
      }
      return;
    }
    const ctx = ensureAudio();
    if (!ctx) return;
    if (bgmCurrentKey === key && bgmCurrentNode) {
      applyBgmBusGain(0.12);
      return;
    }
    const token = ++bgmPlayToken;
    const cached = bgmBufferCache[key];
    if (cached) {
      startDecodedBgm(key, cached);
      return;
    }
    loadBgmBuffer(key).then(buf => {
      if (token !== bgmPlayToken) return;
      if (buf) startDecodedBgm(key, buf);
    });
  }

  function resumeBgmIfNeeded() {
    if (!store.soundOn || !bgmDesiredKey) return;
    if (!bgmCurrentNode || bgmCurrentKey !== bgmDesiredKey) {
      playBgm(bgmDesiredKey);
    } else {
      applyBgmBusGain(0.1);
    }
  }

  function ensureAudio() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.ratio.value = 4;
        masterGain = audioCtx.createGain();
        masterGain.gain.value = store.soundOn ? 0.85 : 0;
        bgmBusGain = audioCtx.createGain();
        bgmBusGain.gain.value = getBgmBusTarget();
        bgmBusGain.connect(masterGain);
        masterGain.connect(comp);
        comp.connect(audioCtx.destination);
        const sr = audioCtx.sampleRate;
        noiseBuf = audioCtx.createBuffer(1, sr * 2, sr);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().then(() => {
          startRainAmbience();
          resumeBgmIfNeeded();
        }).catch(() => {});
      }
      startRainAmbience();
      preloadAllSfx();
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function startRainAmbience() {
    if (!audioCtx || !noiseBuf || rainNode) return;
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const bp = audioCtx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 780; bp.Q.value = 0.7;
      const lp = audioCtx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 1850;
      rainGain = audioCtx.createGain();
      rainGain.gain.value = store.soundOn ? 0.028 : 0;
      src.connect(bp); bp.connect(lp); lp.connect(rainGain); rainGain.connect(masterGain);
      src.start();
      rainNode = src;
    } catch (e) {}
  }

  function syncAudioMute() {
    if (audioCtx && masterGain) {
      const now = audioCtx.currentTime;
      masterGain.gain.setTargetAtTime(store.soundOn ? 0.85 : 0, now, 0.04);
      if (rainGain) rainGain.gain.setTargetAtTime(store.soundOn ? 0.028 : 0, now, 0.08);
      applyBgmBusGain(0.06);
    }
    if (!store.soundOn) {
      if (bgmCurrentNode) {
        stopBgmNode(bgmCurrentNode, bgmCurrentGain, 0.15);
        bgmCurrentNode = null;
        bgmCurrentGain = null;
        bgmCurrentKey = null;
      }
      if (activeVoiceAudio) {
        try { activeVoiceAudio.pause(); } catch {}
        activeVoiceAudio = null;
      }
      bgmDucked = false;
    } else {
      ensureAudio();
      resumeBgmIfNeeded();
    }
  }

  function syncSoundButtons() {
    const icon = store.soundOn ? "🔊" : "🔇";
    ["t", "e", "c"].forEach(s => {
      const el = document.getElementById("btn-sound-" + s);
      if (el) el.textContent = icon;
    });
  }

  function playNoiseBurst(dur, f1, f2, q, vol, type) {
    if (!audioCtx || !noiseBuf || !masterGain) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = audioCtx.createBiquadFilter();
    flt.type = type || "bandpass";
    flt.frequency.setValueAtTime(f1, now);
    if (f2 && f2 !== f1) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
    flt.Q.value = q || 1.2;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt); flt.connect(g); g.connect(masterGain);
    src.start(now, Math.random() * 0.8, dur);
  }

  function playTone(f1, f2, dur, type, vol, delay) {
    if (!audioCtx || !masterGain) return;
    const t0 = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(f1, t0);
    if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(masterGain);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  const SFX_KEY_MAP = {
    card: "sfx_card_action",
    card_attack: "sfx_card_attack",
    card_spell: "sfx_card_spell",
    card_action: "sfx_card_action",
    equip: "sfx_equip",
    hit: "sfx_hit",
    pierce: "sfx_pierce",
    shield: "sfx_shield",
    counter: "sfx_counter",
    break: "sfx_break",
    player_hit: "sfx_player_hit",
    curse: "sfx_curse",
    gong: "sfx_gong",
    boss_transform: "sfx_boss_transform",
    levelup: "sfx_levelup",
    ui_click: "sfx_ui_click"
  };
  const sfxBufferCache = {};
  const sfxDecoding = {};
  let sfxPreloadStarted = false;

  function loadSfxBuffer(assetKey) {
    if (!audioCtx || !assetKey || !ASSETS || !ASSETS[assetKey]) return Promise.resolve(null);
    if (sfxBufferCache[assetKey]) return Promise.resolve(sfxBufferCache[assetKey]);
    if (sfxDecoding[assetKey]) return sfxDecoding[assetKey];
    const p = (async () => {
      try {
        const ab = dataUriToArrayBuffer(ASSETS[assetKey]);
        const buf = await audioCtx.decodeAudioData(ab);
        sfxBufferCache[assetKey] = buf;
        return buf;
      } catch (e) {
        return null;
      } finally {
        delete sfxDecoding[assetKey];
      }
    })();
    sfxDecoding[assetKey] = p;
    return p;
  }

  function preloadAllSfx() {
    if (sfxPreloadStarted || !audioCtx || !ASSETS) return;
    sfxPreloadStarted = true;
    const keys = Object.keys(ASSETS).filter(k => k.startsWith("sfx_"));
    keys.forEach(k => { loadSfxBuffer(k); });
  }

  function playSfx(kind) {
    if (!store.soundOn) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const assetKey = SFX_KEY_MAP[kind];
    if (assetKey && ASSETS && ASSETS[assetKey]) {
      const buf = sfxBufferCache[assetKey];
      if (buf && masterGain) {
        try {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const g = ctx.createGain();
          g.gain.value = (kind === "ui_click" || kind === "card_action" || kind === "card") ? 0.72 : 0.96;
          src.connect(g);
          g.connect(masterGain);
          src.start(0);
          return;
        } catch (e) {}
      } else {
        loadSfxBuffer(assetKey);
      }
    }
    try {
      if (kind === "card") {
        playNoiseBurst(0.08, 1100, 2600, 1.4, 0.2, "bandpass");
        playTone(420, 620, 0.06, "triangle", 0.13);
      } else if (kind === "hit") {
        playTone(195, 48, 0.16, "triangle", 0.4);
        playTone(140, 42, 0.14, "sawtooth", 0.18);
        playNoiseBurst(0.11, 1400, 380, 1.0, 0.32, "bandpass");
      } else if (kind === "pierce") {
        playNoiseBurst(0.24, 2200, 420, 0.9, 0.34, "highpass");
        playTone(587, 293, 0.22, "sawtooth", 0.2);
      } else if (kind === "shield") {
        playTone(523.25, 523.25, 0.26, "sine", 0.22);
        playTone(783.99, 783.99, 0.3, "triangle", 0.16, 0.04);
      } else if (kind === "counter") {
        playTone(659.25, 659.25, 0.24, "sine", 0.24);
        playTone(987.77, 987.77, 0.3, "triangle", 0.2, 0.07);
      } else if (kind === "break") {
        playNoiseBurst(0.28, 1800, 260, 0.8, 0.38, "bandpass");
        playTone(784, 392, 0.22, "triangle", 0.28);
        playTone(1174.66, 880, 0.28, "sine", 0.22, 0.06);
      } else if (kind === "equip") {
        playTone(260, 160, 0.08, "triangle", 0.26);
        playTone(392, 587.3, 0.22, "sine", 0.2, 0.04);
      } else if (kind === "player_hit") {
        playTone(115, 36, 0.22, "sawtooth", 0.36);
        playNoiseBurst(0.15, 420, 120, 0.9, 0.32, "lowpass");
      } else if (kind === "curse") {
        playTone(311, 220, 0.3, "sine", 0.18);
        playTone(293, 207, 0.32, "triangle", 0.15, 0.04);
      } else if (kind === "gong") {
        playTone(110, 104, 1.0, "sine", 0.32);
        playTone(165, 158, 0.8, "triangle", 0.2);
        playTone(224, 218, 0.7, "sine", 0.14);
      } else if (kind === "boss_transform") {
        playNoiseBurst(0.65, 240, 65, 0.7, 0.4, "lowpass");
        playTone(92, 62, 1.2, "sawtooth", 0.22);
        playTone(110, 102, 1.25, "sine", 0.36, 0.05);
        playTone(165, 155, 0.95, "triangle", 0.22, 0.08);
      } else if (kind === "levelup") {
        [293.66, 329.63, 392.0, 440.0, 587.33].forEach((f, idx) => playTone(f, f, 0.34, "triangle", 0.2, idx * 0.07));
      }
    } catch (e) {}
  }

  const AUDIO_UNLOCK_EVENTS = ["touchstart", "touchend", "pointerdown", "click"];
  function unlockAudioGesture() {
    const ctx = ensureAudio();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().then(() => {
        resumeBgmIfNeeded();
        if (ctx.state === "running") {
          AUDIO_UNLOCK_EVENTS.forEach(e => window.removeEventListener(e, unlockAudioGesture, true));
        }
      }).catch(() => {});
    } else if (ctx && ctx.state === "running") {
      resumeBgmIfNeeded();
      AUDIO_UNLOCK_EVENTS.forEach(e => window.removeEventListener(e, unlockAudioGesture, true));
    }
  }
  AUDIO_UNLOCK_EVENTS.forEach(evt => {
    window.addEventListener(evt, unlockAudioGesture, { capture: true, passive: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && store.soundOn && audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().then(() => resumeBgmIfNeeded()).catch(() => {});
    }
  });

  // --- Save / Load ---
  function loadState() {
    let raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) {}
    if (!raw && INITIAL_SAVE) raw = INITIAL_SAVE;
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          store.meta = Object.assign(store.meta, parsed.meta || {});
          if (typeof store.meta.sparks !== "number") store.meta.sparks = store.meta.runsCompleted * 3;
          if (!store.meta.talents) store.meta.talents = {};
          if (!store.meta.unlockedEnemies) store.meta.unlockedEnemies = {};
          if (!store.meta.unlockedScenes) store.meta.unlockedScenes = { bg_01_temple_gate: true };
          if (!store.meta.unlockedItems) store.meta.unlockedItems = {};
          if (!store.meta.unlockedNodes) store.meta.unlockedNodes = {};
          if (typeof store.meta.maxClearedTier !== "number") {
            store.meta.maxClearedTier = store.meta.runsCompleted > 0 ? 0 : -1;
          }
          if (typeof store.meta.selectedTier !== "number") store.meta.selectedTier = 0;
          store.run = parsed.run || null;
          if (store.run && !Array.isArray(store.run.pouch)) {
            store.run.pouch = ["cinnabar_pill"];
          }
          if (typeof parsed.soundOn === "boolean") store.soundOn = parsed.soundOn;
        }
      } catch (e) {}
    }
    // Retro-unlock base Chapter 1 gallery for players who already cleared Chapter 1 before v0.4.0
    if (store.meta.runsCompleted > 0 && Object.keys(store.meta.unlockedEnemies || {}).length === 0) {
      ["weasel", "paperman", "shutu", "bride_puppet", "weasel_elder", "huapi", "bell_corpse", "taoist", "fox", "monk_boss"]
        .forEach(id => { store.meta.unlockedEnemies[id] = true; });
      ["bg_01_temple_gate", "bg_02_temple_hall", "bg_03_boss_shrine", "bg_04_sutra_pavilion", "bg_05_back_courtyard", "bg_06_fox_boudoir", "bg_07_blood_altar"]
        .forEach(id => { store.meta.unlockedScenes[id] = true; });
      ["node_incense", "node_peddler", "node_well", "node_spring", "node_altar_mercy", "node_altar_demon", "node_sutra_shelf"]
        .forEach(id => { store.meta.unlockedNodes[id] = true; });
      // Migrate legacy ending titles if present
      if (store.meta.unlockedEndings.indexOf("清风明月 · 仁心破妄") >= 0 && store.meta.unlockedEndings.indexOf("ch1_mercy") < 0) {
        store.meta.unlockedEndings.push("ch1_mercy");
      }
      if (store.meta.unlockedEndings.indexOf("寒锋问鼎 · 执念斩妖") >= 0 && store.meta.unlockedEndings.indexOf("ch1_demon") < 0) {
        store.meta.unlockedEndings.push("ch1_demon");
      }
      persistState();
    }
  }

  function persistState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) {}
  }

  window.__EXPORT_SAVE__ = function() {
    try { return JSON.stringify(store); } catch (e) { return null; }
  };

  function hasTalent(id) { return !!(store.meta.talents && store.meta.talents[id]); }
  function spentSparks() {
    let sum = 0;
    Object.keys(store.meta.talents || {}).forEach(id => {
      if (store.meta.talents[id] && TALENT_MAP[id]) sum += TALENT_MAP[id].cost;
    });
    return sum;
  }
  function availSparks() { return Math.max(0, (store.meta.sparks || 0) - spentSparks()); }

  // --- UI & VFX Helpers ---
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  // --- Combat Voice Bubble & AI Voice-Over Hook ---
  let voiceTimer = null;
  let activeVoiceAudio = null;
  function buildVoiceLinesManifest() {
    const lines = [];
    const pro = DATA.meta.protagonist;
    const pv = pro.voiceLines || {};
    if (pv.skillLine) lines.push({ key: "vo_scholar_skill", speakerId: "scholar", speakerName: pro.name, cue: "skill", text: pv.skillLine });
    if (pv.lowHpLine) lines.push({ key: "vo_scholar_low_hp", speakerId: "scholar", speakerName: pro.name, cue: "low_hp", text: pv.lowHpLine });
    if (pv.victoryLine) lines.push({ key: "vo_scholar_victory", speakerId: "scholar", speakerName: pro.name, cue: "victory", text: pv.victoryLine });
    Object.values(DATA.enemies || {}).forEach(en => {
      if (en.introLine) lines.push({ key: "vo_" + en.id + "_intro", speakerId: en.id, speakerName: en.name, cue: "intro", text: en.introLine });
      if (en.chargeLine) lines.push({ key: "vo_" + en.id + "_charge", speakerId: en.id, speakerName: en.name, cue: "charge", text: en.chargeLine });
      if (en.breakLine) lines.push({ key: "vo_" + en.id + "_break", speakerId: en.id, speakerName: en.name, cue: "break", text: en.breakLine });
      if (en.phase2Line) lines.push({ key: "vo_" + en.id + "_phase2", speakerId: en.id, speakerName: en.namePhase2 || en.name, cue: "phase2", text: en.phase2Line });
      if (en.defeatLine) lines.push({ key: "vo_" + en.id + "_defeat", speakerId: en.id, speakerName: en.name, cue: "defeat", text: en.defeatLine });
    });
    return lines;
  }
  window.__VOICE_LINES__ = buildVoiceLinesManifest();

  function playVoice(speakerId, cue, text) {
    if (!store.soundOn || !speakerId || !cue) return;
    const voiceKey = "vo_" + speakerId + "_" + cue;
    if (typeof window.__VOICE_HOOK__ === "function") {
      try { window.__VOICE_HOOK__({ key: voiceKey, speakerId, cue, text: text || "" }); } catch {}
      return;
    }
    if (ASSETS && ASSETS[voiceKey]) {
      try {
        if (activeVoiceAudio) { activeVoiceAudio.pause(); activeVoiceAudio = null; }
        const audio = new Audio(ASSETS[voiceKey]);
        activeVoiceAudio = audio;
        const restoreBgm = () => {
          if (activeVoiceAudio === audio) {
            activeVoiceAudio = null;
            setBgmDuck(false);
          }
        };
        audio.addEventListener("ended", restoreBgm, { once: true });
        audio.addEventListener("pause", restoreBgm, { once: true });
        audio.addEventListener("error", restoreBgm, { once: true });
        setBgmDuck(true);
        audio.play().catch(restoreBgm);
      } catch {
        setBgmDuck(false);
      }
    }
  }

  function hideVoiceLine() {
    const el = document.getElementById("voice-bubble");
    if (el) el.classList.remove("show");
    clearTimeout(voiceTimer);
  }

  function showVoiceLine(speakerName, speakerId, cue, text, side, durationMs) {
    if (!text) return;
    const el = document.getElementById("voice-bubble");
    const sp = document.getElementById("voice-speaker");
    const tx = document.getElementById("voice-text");
    if (!el || !sp || !tx) return;
    sp.textContent = speakerName || "";
    tx.textContent = text;
    el.classList.remove("player", "enemy", "show");
    el.classList.add(side === "player" ? "player" : "enemy");
    void el.offsetWidth;
    el.classList.add("show");
    el.onclick = hideVoiceLine;
    clearTimeout(voiceTimer);
    voiceTimer = setTimeout(() => el.classList.remove("show"), durationMs || 3000);
    playVoice(speakerId, cue, text);
  }

  let popStagger = { enemy: 0, player: 0, equip: 0, center: 0 };
  let popResetTimers = {};
  function getAnchorPos(target) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    let x = w * 0.5, y = h * 0.42;
    if (target === "enemy") {
      const el = document.getElementById("enemy-card-wrap");
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0) { x = r.left + r.width * 0.5; y = r.top + r.height * 0.36; }
      }
    } else if (target === "player") {
      const el = document.getElementById("player-bar");
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0) { x = r.left + r.width * 0.34; y = r.top - 10; }
      }
    } else if (target === "equip") {
      const el = document.getElementById("mid-strip");
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0) { x = r.left + r.width * 0.5; y = r.top - 6; }
      }
    }
    const key = target || "center";
    const idx = popStagger[key] || 0;
    popStagger[key] = (idx + 1) % 4;
    clearTimeout(popResetTimers[key]);
    popResetTimers[key] = setTimeout(() => { popStagger[key] = 0; }, 320);
    const offsetX = idx === 0 ? 0 : (idx % 2 === 1 ? -24 : 24);
    const offsetY = -idx * 22;
    return { x: x + offsetX, y: y + offsetY };
  }

  function floatPop(text, color, target) {
    const pos = getAnchorPos(target || "center");
    const el = document.createElement("div");
    el.className = "float-pop";
    el.textContent = text;
    el.style.color = color || "#f6ebd5";
    el.style.left = pos.x + "px";
    el.style.top = pos.y + "px";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 920);
  }

  function spawnCardFly(fromRect, toEl, cardType) {
    if (!fromRect || !toEl) return;
    const toRect = toEl.getBoundingClientRect();
    if (!toRect.width) return;
    const vfx = document.getElementById("vfx-layer");
    const el = document.createElement("div");
    el.className = "vfx-fly";
    const colorMap = {
      attack: "#e06250", special: "#f59449", equip: "#e0be7c",
      action: "#6bc3e6", counter: "#6ee0b2", curse: "#a876db"
    };
    el.style.borderColor = colorMap[cardType] || "#e0be7c";
    const sx = fromRect.left + fromRect.width / 2 - 32;
    const sy = fromRect.top + fromRect.height / 2 - 43;
    const tx = toRect.left + toRect.width / 2 - 32;
    const ty = toRect.top + toRect.height / 2 - 43;
    el.style.left = sx + "px";
    el.style.top = sy + "px";
    vfx.appendChild(el);
    requestAnimationFrame(() => {
      el.style.transform = "translate(" + (tx - sx) + "px, " + (ty - sy) + "px) scale(0.45) rotate(8deg)";
      el.style.opacity = "0";
    });
    setTimeout(() => el.remove(), 250);
  }

  function spawnSlashVfx(isPierce) {
    const el = document.getElementById("enemy-card-wrap");
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const vfx = document.getElementById("vfx-layer");

    const wrap = document.createElement("div");
    wrap.className = "vfx-slash-wrap";
    wrap.style.left = cx + "px";
    wrap.style.top = cy + "px";
    const c1 = isPierce ? "#ffb65c" : "#ff6b57";
    const c2 = isPierce ? "#ff5226" : "#f7d794";
    [-34, 28].forEach((ang, idx) => {
      const line = document.createElement("div");
      line.className = "vfx-slash-line";
      line.style.setProperty("--ang", ang + "deg");
      line.style.background = "linear-gradient(90deg, transparent, " + (idx === 0 ? c1 : c2) + ", #fff, " + c1 + ", transparent)";
      line.style.boxShadow = "0 0 14px " + c1;
      line.style.animationDelay = (idx * 0.05) + "s";
      wrap.appendChild(line);
    });
    vfx.appendChild(wrap);
    setTimeout(() => wrap.remove(), 380);

    for (let i = 0; i < 8; i++) {
      const sp = document.createElement("div");
      sp.className = "vfx-spark";
      sp.style.left = cx + "px";
      sp.style.top = cy + "px";
      sp.style.background = i % 2 === 0 ? c1 : "#ffe8b6";
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const dist = 36 + Math.random() * 44;
      sp.style.setProperty("--dx", Math.round(Math.cos(a) * dist) + "px");
      sp.style.setProperty("--dy", Math.round(Math.sin(a) * dist) + "px");
      vfx.appendChild(sp);
      setTimeout(() => sp.remove(), 440);
    }
  }

  function spawnRingVfx(targetEl, color) {
    if (!targetEl) return;
    const r = targetEl.getBoundingClientRect();
    if (!r.width) return;
    const vfx = document.getElementById("vfx-layer");
    const ring = document.createElement("div");
    ring.className = "vfx-ring";
    ring.style.left = (r.left + r.width / 2) + "px";
    ring.style.top = (r.top + r.height / 2) + "px";
    ring.style.borderColor = color || "#9be1ff";
    ring.style.boxShadow = "0 0 18px " + (color || "#9be1ff");
    vfx.appendChild(ring);
    setTimeout(() => ring.remove(), 450);
  }

  function spawnCounterBeam() {
    const pEl = document.getElementById("player-bar");
    const eEl = document.getElementById("enemy-card-wrap");
    if (!pEl || !eEl) return;
    const pr = pEl.getBoundingClientRect();
    const er = eEl.getBoundingClientRect();
    if (!pr.width || !er.width) return;
    const vfx = document.getElementById("vfx-layer");
    const beam = document.createElement("div");
    beam.className = "vfx-beam";
    const startY = pr.top;
    const endY = er.top + er.height * 0.55;
    beam.style.left = (er.left + er.width / 2) + "px";
    beam.style.top = endY + "px";
    beam.style.height = Math.max(40, startY - endY) + "px";
    vfx.appendChild(beam);
    setTimeout(() => beam.remove(), 390);
  }

  function triggerPlayerHitVfx() {
    const vig = document.getElementById("damage-vignette");
    const app = document.getElementById("app");
    vig.classList.add("flash");
    app.classList.remove("screen-shake");
    void app.offsetWidth;
    app.classList.add("screen-shake");
    setTimeout(() => vig.classList.remove("flash"), 190);
  }

  function showBossPhase2Cutscene(enemy) {
    return new Promise(resolve => {
      const ov = document.getElementById("boss-cutscene");
      document.getElementById("cutscene-img").src = ASSETS[enemy.artPhase2 || enemy.art];
      document.getElementById("cutscene-title").textContent = enemy.namePhase2 || enemy.name;
      document.getElementById("cutscene-quote").textContent = enemy.phase2Line || "";
      ov.classList.add("open");
      playSfx("boss_transform");
      playVoice(enemy.id, "phase2", enemy.phase2Line || "");
      const app = document.getElementById("app");
      app.classList.remove("screen-shake");
      void app.offsetWidth;
      app.classList.add("screen-shake");

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        ov.classList.remove("open");
        ov.onclick = null;
        resolve();
      };
      setTimeout(() => { ov.onclick = finish; }, 550);
      setTimeout(finish, 1650);
    });
  }

  function setBg(assetKey) {
    const url = ASSETS[assetKey] || ASSETS.bg_01_temple_gate;
    document.getElementById("bg-layer").style.backgroundImage = "url('" + url + "')";
    unlockCodexScene(assetKey);
  }

  function switchScreen(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
  }

  function openModal(html) {
    const box = document.getElementById("modal-box");
    box.innerHTML = html;
    document.getElementById("modal-backdrop").classList.add("open");
  }

  function closeModal() {
    document.getElementById("modal-backdrop").classList.remove("open");
  }

  // --- Full-Size Artwork Lightbox ---
  function openLightbox(cfg) {
    const bd = document.getElementById("lightbox-backdrop");
    const box = document.getElementById("lightbox-box");
    let showAlt = false;
    const renderLb = () => {
      const artKey = (showAlt && cfg.altArt) ? cfg.altArt : cfg.art;
      const title = (showAlt && cfg.altTitle) ? cfg.altTitle : cfg.title;
      const sub = (showAlt && cfg.altSub) ? cfg.altSub : (cfg.sub || "");
      box.innerHTML =
        '<img class="lightbox-img" src="' + (ASSETS[artKey] || "") + '" alt="' + title + '" />' +
        '<h4 class="lightbox-title">' + title + '</h4>' +
        (sub ? '<p class="lightbox-sub">' + sub + '</p>' : '') +
        (cfg.lore ? '<div class="lightbox-lore">' + cfg.lore + '</div>' : '') +
        '<div style="display:flex;gap:8px;width:100%;">' +
          (cfg.altArt ? '<button class="btn btn-ghost btn-sm" style="flex:1;" id="btn-lb-alt">' + (showAlt ? "切换一阶段立绘" : "切换二阶段立绘") + '</button>' : '') +
          '<button class="btn btn-primary btn-sm" style="flex:1;" id="btn-lb-close">关闭鉴赏</button>' +
        '</div>';
      const altBtn = document.getElementById("btn-lb-alt");
      if (altBtn) {
        altBtn.onclick = () => { showAlt = !showAlt; playSfx("card"); renderLb(); };
      }
      document.getElementById("btn-lb-close").onclick = closeLightbox;
    };
    renderLb();
    bd.classList.add("open");
  }
  function closeLightbox() {
    document.getElementById("lightbox-backdrop").classList.remove("open");
  }
  document.getElementById("lightbox-backdrop").addEventListener("click", e => {
    if (e.target === e.currentTarget) closeLightbox();
  });

  // --- Unified Glossary, Inspector & Long-Press Helpers ---
  const GLOSSARY = {
    "破绽": "敌方受到的非毒伤害提升 50%；敌方回合结束时衰减 1 层（持有「洞若观火」机缘时不衰减）。",
    "墨毒": "敌方回合结束时受到等于当前层数的穿刺伤害（无视护甲），随后层数 -1。",
    "穿刺": "无视敌方护甲直接扣除生命；对「纸身畏火」类敌人造成双倍伤害。",
    "浩然气": "即我方护甲，可优先抵挡敌方攻击伤害。回合开始默认清空，装备「镇魂玉印」或持有「金钟玉印」可保留至上限。",
    "护甲": "优先抵挡非穿刺攻击伤害。我方护甲于回合开始默认清空（可由留存效果保留）。",
    "耗尽": "打出后本场战斗移出牌堆（进入本战耗尽区，不再重洗），战斗结束后自动恢复。",
    "反制": "预先埋伏于场上，敌方下回合施展对应意图时自动触发并消耗。",
    "器物": "装备后持续留在器物槽内自动生效；槽位满时装备新器物会顶替最旧的一件。探索时可在「预装」设定开局自动穿戴。",
    "破甲": "优先削减敌方护甲；击破「画皮客」护甲会立即令其陷入 2 层破绽。",
    "蓄力": "精英与首领的高伤重击意图。本回合内对敌方造成达到阈值的总伤害（或使用「镇魂黄符」）即可触发「破招」打断！",
    "破招": "在敌方「蓄力」期间打满破招伤害阈值，立刻取消其重击、令其本回合眩晕，并施加 2 层「破绽」。",
    "符囊": "随身消耗品囊袋（上限 3 格），战斗中随时可用且不消耗行动力、不污染牌库。可在货郎购买或由精英/经箱获取。",
    "替身": "由「替身纸偶」赋予的护佑状态，本回合完全抵挡敌方下一次完整攻击（含多段连击与蓄力重击）。",
    "诅咒": "负面干扰牌（如妄念、招魂纸钱），通常消耗 1 行动力打出即可本战焚毁移除。",
    "妄念": "诅咒牌：回合结束时若仍留在手牌，失去 3 点生命；耗 1 行动力打出可焚毁。",
    "招魂纸钱": "诅咒牌：留在手牌期间，每张令我方攻击伤害 -2；耗 1 行动力打出可焚毁。",
    "行动力": "本回合出牌消耗的资源，每回合开始自动回复至上限。",
    "挑灯": "儒生战斗主动技（冷却 3 回合），立即施加 2 层破绽（受伤 +50%）。",
    "仁心": "善念与克制的积累。仁心 ≥ 5 自动觉醒机缘「残破莲灯」；击败无相老僧时仁心 ≥ 5 且不低于执念，将开启隐藏地宫「墨骨文魁」与仁心真结局。",
    "执念": "果决与禁忌交易的积累。击败无相老僧时执念 ≥ 4 且高于仁心，将开启隐藏地宫「九尾赤魅」与执念真结局。"
  };
  const GLOSSARY_KEYS = Object.keys(GLOSSARY);

  function extractKeywords(text, extraKeys) {
    const found = [];
    const add = k => { if (GLOSSARY[k] && found.indexOf(k) < 0) found.push(k); };
    (extraKeys || []).forEach(add);
    if (text) {
      GLOSSARY_KEYS.forEach(k => { if (text.indexOf(k) >= 0) add(k); });
    }
    return found;
  }

  function renderKwHtml(keys) {
    if (!keys || keys.length === 0) return "";
    return (
      '<div class="inspect-section-title">术语释义</div>' +
      '<div class="kw-list">' +
        keys.map(k => '<div class="kw-item"><span class="kw-name">【' + k + '】</span>' + GLOSSARY[k] + '</div>').join("") +
      '</div>'
    );
  }

  function openInspect(html) {
    const bd = document.getElementById("inspect-backdrop");
    const box = document.getElementById("inspect-box");
    box.innerHTML = html + '<div class="inspect-foot">轻触空白处关闭</div>';
    bd.classList.add("open");
  }

  function closeInspect() {
    document.getElementById("inspect-backdrop").classList.remove("open");
  }

  document.getElementById("inspect-backdrop").addEventListener("click", e => {
    if (e.target === e.currentTarget) closeInspect();
  });

  function bindLongPress(el, onLongPress) {
    if (!el) return;
    let timer = null, sx = 0, sy = 0, fired = false;
    const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
    const start = (x, y) => {
      cancel();
      fired = false; sx = x; sy = y;
      timer = setTimeout(() => {
        timer = null;
        fired = true;
        el.dataset.lpSuppress = String(Date.now() + 450);
        playSfx("card");
        onLongPress();
      }, 360);
    };
    const move = (x, y) => {
      if (timer && Math.hypot(x - sx, y - sy) > 10) cancel();
    };
    el.addEventListener("touchstart", e => {
      if (e.touches.length === 1) start(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    el.addEventListener("touchmove", e => {
      if (e.touches.length === 1) move(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    el.addEventListener("touchend", cancel, { passive: true });
    el.addEventListener("touchcancel", cancel, { passive: true });
    el.addEventListener("mousedown", e => {
      if (e.button === 0) start(e.clientX, e.clientY);
    });
    el.addEventListener("mousemove", e => move(e.clientX, e.clientY));
    el.addEventListener("mouseup", cancel);
    el.addEventListener("mouseleave", cancel);
    el.addEventListener("click", e => {
      const until = Number(el.dataset.lpSuppress || 0);
      if (fired || Date.now() < until) {
        e.preventDefault();
        e.stopImmediatePropagation();
        fired = false;
      }
    }, true);
  }

  function openCardInspect(inst, opts) {
    const def = CARD_MAP[inst.id];
    if (!def) return;
    const star = inst.star || 1;
    const idx = Math.max(0, Math.min(2, star - 1));
    const cost = def.cost[idx];
    const starsStr = def.maxStar > 1 ? "★".repeat(star) : (def.type === "curse" ? "厄运" : "符箓");
    const live = !!(opts && opts.liveCombat && combat);
    const curDesc = formatCardDesc(def, star, live);

    const extraKws = [];
    if (def.type === "equip") extraKws.push("器物");
    if (def.type === "counter") extraKws.push("反制");
    if (def.type === "curse") extraKws.push("诅咒");
    if (def.removeOnPlay) extraKws.push("耗尽");
    if (def.id === "wangnian") extraKws.push("妄念");
    if (def.id === "zhaohun_zhiqian") extraKws.push("招魂纸钱");
    const kws = extractKeywords(curDesc + " " + def.descTemplate, extraKws);

    let starHtml = "";
    if (def.maxStar > 1) {
      starHtml =
        '<div class="inspect-section-title">星级成长预览（香案可升级）</div>' +
        '<div class="star-track">' +
          [1, 2, 3].filter(s => s <= def.maxStar).map(s => {
            const c = def.cost[s - 1];
            const d = formatCardDesc(def, s, false);
            return (
              '<div class="star-row' + (s === star ? ' current' : '') + '">' +
                '<span class="star-tag">' + "★".repeat(s) + (s === star ? " 当前" : "") + '</span>' +
                '<span>[' + c + '行] ' + d + '</span>' +
              '</div>'
            );
          }).join("") +
        '</div>';
    }

    openInspect(
      '<div class="inspect-head">' +
        '<img class="inspect-art square" src="' + (ASSETS[def.art] || "") + '" alt="' + def.name + '" />' +
        '<div class="inspect-meta">' +
          '<h4 class="inspect-title">' + def.name + '</h4>' +
          '<div class="inspect-badges">' +
            '<span class="inspect-badge">' + (TYPE_LABELS[def.type] || "") + '</span>' +
            '<span class="inspect-badge">🏮 ' + cost + ' 行动力</span>' +
            '<span class="inspect-badge">' + starsStr + '</span>' +
            (def.removeOnPlay ? '<span class="inspect-badge">耗尽</span>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="inspect-desc">' + curDesc + '</div>' +
      starHtml +
      renderKwHtml(kws) +
      '<button class="btn btn-ghost btn-sm" id="btn-close-inspect">关闭</button>'
    );
    document.getElementById("btn-close-inspect").onclick = closeInspect;
  }

  function openInfoInspect(cfg) {
    const kws = extractKeywords((cfg.body || "") + " " + (cfg.rows || []).join(" "), cfg.keywords || []);
    const artHtml = cfg.art && ASSETS[cfg.art]
      ? '<img class="inspect-art' + (cfg.squareArt ? ' square' : '') + '" src="' + ASSETS[cfg.art] + '" alt="' + (cfg.title || "") + '" />'
      : '';
    const badgesHtml = (cfg.badges && cfg.badges.length)
      ? '<div class="inspect-badges">' + cfg.badges.map(b => '<span class="inspect-badge">' + b + '</span>').join("") + '</div>'
      : '';
    const rowsHtml = (cfg.rows && cfg.rows.length)
      ? '<div class="star-track">' + cfg.rows.map(r => '<div class="star-row">' + r + '</div>').join("") + '</div>'
      : '';
    openInspect(
      '<div class="inspect-head">' +
        artHtml +
        '<div class="inspect-meta">' +
          '<h4 class="inspect-title">' + (cfg.icon ? cfg.icon + ' ' : '') + cfg.title + '</h4>' +
          badgesHtml +
        '</div>' +
      '</div>' +
      (cfg.body ? '<div class="inspect-desc">' + cfg.body + '</div>' : '') +
      (cfg.rowsTitle ? '<div class="inspect-section-title">' + cfg.rowsTitle + '</div>' : '') +
      rowsHtml +
      renderKwHtml(kws) +
      '<button class="btn btn-ghost btn-sm" id="btn-close-inspect">关闭</button>'
    );
    document.getElementById("btn-close-inspect").onclick = closeInspect;
  }

  function openPileModal(initialTab) {
    if (!combat) return;
    let tab = initialTab || "draw";
    const typeOrder = { equip: 0, attack: 1, action: 2, counter: 3, special: 4, curse: 5 };
    const renderPile = () => {
      const list = tab === "draw"
        ? combat.drawPile.slice().sort((a, b) => (typeOrder[CARD_MAP[a.id].type] - typeOrder[CARD_MAP[b.id].type]) || a.id.localeCompare(b.id))
        : (tab === "discard" ? combat.discardPile.slice().reverse() : combat.removedPile.slice());
      const subText = tab === "draw"
        ? "已按牌型排序（不泄露下一张抽牌顺序）；点击任意卡牌可查看详查。"
        : (tab === "discard"
          ? "弃牌堆中的卡牌将在抽牌堆耗尽时重新洗入；点击卡牌可查看详查。"
          : "本场战斗已耗尽或临时生成的移除牌，战后恢复原牌库。");
      openModal(
        '<h3 class="modal-title">本战牌堆查看</h3>' +
        '<div class="pile-tabs">' +
          '<button class="pile-tab' + (tab === "draw" ? " active" : "") + '" data-pile-tab="draw">抽牌堆 (' + combat.drawPile.length + ')</button>' +
          '<button class="pile-tab' + (tab === "discard" ? " active" : "") + '" data-pile-tab="discard">弃牌堆 (' + combat.discardPile.length + ')</button>' +
          '<button class="pile-tab' + (tab === "removed" ? " active" : "") + '" data-pile-tab="removed">耗尽 (' + combat.removedPile.length + ')</button>' +
        '</div>' +
        '<p class="modal-sub">' + subText + '</p>' +
        (list.length > 0
          ? '<div class="deck-grid">' + list.map((inst, i) => renderCardHtml(inst, { liveCombat: true, dataAttr: 'data-pile-idx="' + i + '"' })).join("") + '</div>'
          : '<div class="dialogue-text" style="text-align:center;color:#8ea0a6;">当前为空</div>') +
        '<button class="btn btn-ghost" id="btn-close-pile">关闭</button>'
      );
      document.querySelectorAll("[data-pile-tab]").forEach(btn => {
        btn.onclick = () => {
          tab = btn.getAttribute("data-pile-tab");
          playSfx("card");
          renderPile();
        };
      });
      document.querySelectorAll("[data-pile-idx]").forEach(el => {
        el.onclick = () => {
          const inst = list[Number(el.getAttribute("data-pile-idx"))];
          if (inst) openCardInspect(inst, { liveCombat: true });
        };
      });
      document.getElementById("btn-close-pile").onclick = closeModal;
    };
    renderPile();
  }

  // --- Consumable Pouch Helpers ---
  function randomConsumableDef() {
    const list = DATA.consumables || [];
    return list.length > 0 ? list[Math.floor(Math.random() * list.length)] : null;
  }

  function addConsumableToPouch(id) {
    const r = store.run;
    const def = CONSUMABLE_MAP[id];
    if (!r || !def) return false;
    if (!Array.isArray(r.pouch)) r.pouch = [];
    unlockCodexItem(id);
    if (r.pouch.length >= POUCH_MAX) {
      r.coins += 12;
      showToast("符囊已满（" + POUCH_MAX + "/" + POUCH_MAX + "），「" + def.name + "」折算为 💰 12");
      persistState();
      return false;
    }
    r.pouch.push(id);
    showToast("收入随身符囊：「" + def.name + "」");
    persistState();
    return true;
  }

  function openPouchModal() {
    const r = store.run;
    if (!r) return;
    if (!Array.isArray(r.pouch)) r.pouch = [];
    const renderPouch = () => {
      const rows = r.pouch.length === 0
        ? '<div class="dialogue-text" style="text-align:center;color:#8ea0a6;">符囊空空如也，可在雨夜货郎购得或击败精英妖邪获取。</div>'
        : r.pouch.map((id, i) => {
            const it = CONSUMABLE_MAP[id];
            if (!it) return "";
            return (
              '<div class="shop-row" style="border-color:rgba(235,134,92,0.45);">' +
                '<img src="' + ASSETS[it.art] + '" alt="' + it.name + '" data-pouch-view="' + i + '" style="cursor:pointer;" />' +
                '<div class="shop-info" data-pouch-view="' + i + '" style="cursor:pointer;">' +
                  '<div class="n">' + it.name + ' <span style="font-size:10px;color:#ffc8a4;">[' + it.tag + ']</span></div>' +
                  '<div class="d">' + it.desc + '</div>' +
                '</div>' +
                '<button class="btn btn-sm btn-ghost" data-pouch-drop="' + i + '">丢弃</button>' +
              '</div>'
            );
          }).join("");
      openModal(
        '<h3 class="modal-title">🧧 随身符囊（' + r.pouch.length + ' / ' + POUCH_MAX + '）</h3>' +
        '<p class="modal-sub">随身符物可在战斗中随时施展，不消耗行动力、不占用牌库。点击图标可查看志异出处。</p>' +
        rows +
        '<button class="btn btn-primary" id="btn-close-pouch">收起符囊</button>'
      );
      document.querySelectorAll("[data-pouch-view]").forEach(el => {
        el.onclick = () => {
          const id = r.pouch[Number(el.getAttribute("data-pouch-view"))];
          const it = CONSUMABLE_MAP[id];
          if (it) {
            openInfoInspect({
              icon: "🧧", title: it.name, art: it.art, squareArt: true,
              badges: [it.tag, "战斗中使用", "不耗行动力"],
              body: it.desc + "<br><br><span style='color:#9fb0b6;font-size:11.5px;'>" + it.lore + "</span>",
              keywords: ["符囊"]
            });
          }
        };
      });
      document.querySelectorAll("[data-pouch-drop]").forEach(btn => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute("data-pouch-drop"));
          const dropped = CONSUMABLE_MAP[r.pouch[idx]];
          r.pouch.splice(idx, 1);
          playSfx("card");
          if (dropped) showToast("已丢弃「" + dropped.name + "」");
          persistState();
          renderPouch();
        };
      });
      document.getElementById("btn-close-pouch").onclick = () => { closeModal(); renderExplore(); };
    };
    renderPouch();
  }

  function openConsumableUseInspect(pouchIdx) {
    const r = store.run;
    if (!combat || !r || !r.pouch || !r.pouch[pouchIdx]) return;
    const it = CONSUMABLE_MAP[r.pouch[pouchIdx]];
    if (!it) return;
    const kws = extractKeywords(it.desc, ["符囊"]);
    openInspect(
      '<div class="inspect-head">' +
        '<img class="inspect-art square" src="' + (ASSETS[it.art] || "") + '" alt="' + it.name + '" />' +
        '<div class="inspect-meta">' +
          '<h4 class="inspect-title">🧧 ' + it.name + '</h4>' +
          '<div class="inspect-badges">' +
            '<span class="inspect-badge">' + it.tag + '</span>' +
            '<span class="inspect-badge">0 行动力 · 消耗品</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="inspect-desc">' + it.desc + '<br><br><span style="color:#9fb0b6;font-size:11.5px;">' + it.lore + '</span></div>' +
      renderKwHtml(kws) +
      '<div style="display:grid;grid-template-columns:1fr 1.5fr;gap:8px;">' +
        '<button class="btn btn-ghost btn-sm" id="btn-close-inspect">暂不使用</button>' +
        '<button class="btn btn-primary btn-sm" id="btn-use-consumable"' + (combat.busy ? " disabled" : "") + '>立即施展</button>' +
      '</div>'
    );
    document.getElementById("btn-close-inspect").onclick = closeInspect;
    document.getElementById("btn-use-consumable").onclick = () => {
      closeInspect();
      useConsumableInCombat(pouchIdx);
    };
  }

  async function useConsumableInCombat(pouchIdx) {
    const r = store.run;
    if (!combat || combat.busy || !r || !r.pouch || !r.pouch[pouchIdx]) return;
    const cid = combat.id;
    const id = r.pouch[pouchIdx];
    const it = CONSUMABLE_MAP[id];
    if (!it) return;

    combat.busy = true;
    r.pouch.splice(pouchIdx, 1);
    persistState();

    if (it.effectKey === "soul_talisman") {
      const wasCharging = combat.chargeRemain > 0 && !combat.chargeStunned;
      dealDamageToEnemy(8, true, "镇魂黄符");
      if (wasCharging && combat && combat.enemyHp > 0 && !combat.chargeStunned) {
        triggerChargeBreak("镇魂黄符");
      }
      showToast("贴出「镇魂黄符」！");
    } else if (it.effectKey === "fox_wine") {
      combat.ap += 2;
      r.hp = Math.max(1, r.hp - 2);
      combat.freshDrawUids = {};
      drawCards(2);
      playSfx("equip");
      spawnRingVfx(document.getElementById("player-bar"), "#66d4ff");
      floatPop("🍶 +2行 抽2 -2血", "#9ce8ff", "player");
    } else if (it.effectKey === "cinnabar_pill") {
      r.hp = Math.min(r.maxHp, r.hp + 10);
      let cleansed = 0;
      for (let i = combat.hand.length - 1; i >= 0; i--) {
        if (CARD_MAP[combat.hand[i].id].type === "curse") {
          combat.removedPile.push(combat.hand.splice(i, 1)[0]);
          cleansed++;
        }
      }
      playSfx("shield");
      spawnRingVfx(document.getElementById("player-bar"), "#8ef0c9");
      floatPop("💊 +10血" + (cleansed > 0 ? " 净" + cleansed + "咒" : ""), "#8ef0c9", "player");
      if (cleansed > 0 && combat.enemy.passiveId === "jiuwei_flame" && combat.enemyHp > 0) {
        dealDamageToEnemy(5 * cleansed, true, "净咒反噬");
      }
    } else if (it.effectKey === "paper_substitute") {
      combat.substitute = true;
      gainPlayerArmor(8);
      playSfx("counter");
      floatPop("🎎 替身护佑！", "#ffe8b6", "player");
    }

    if (checkEnemyDefeated()) return;
    if (combat && combat.pendingBossTransform) {
      await maybeRunBossPhase2();
      if (!combat || combat.id !== cid) return;
    }
    combat.busy = false;
    renderCombat();
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function hasBlessing(id) {
    return !!(store.run && store.run.blessings.indexOf(id) >= 0);
  }

  function grantBlessing(id) {
    if (!store.run || hasBlessing(id)) return;
    store.run.blessings.push(id);
    const b = BLESSING_MAP[id];
    if (b) showToast("获得机缘「" + b.name + "」");
  }

  function checkAlignmentRewards() {
    if (!store.run) return;
    if (store.run.renxin >= 5 && !hasBlessing("canpo_liandeng")) {
      grantBlessing("canpo_liandeng");
      playSfx("gong");
    }
  }

  function countPaperCurseInHand() {
    if (!combat) return 0;
    let c = 0;
    combat.hand.forEach(h => { if (h.id === "zhaohun_zhiqian") c++; });
    return c;
  }

  function getEquipAtkBonus() {
    if (!combat) return 0;
    let bonus = 0;
    combat.equips.forEach(eq => {
      const def = CARD_MAP[eq.id];
      if (def.effectKey === "equip_atk_buff") {
        bonus += def.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
      }
    });
    return bonus;
  }

  function getArmorRetentionCap() {
    let cap = hasBlessing("jinzhong_yuyin") ? 6 : 0;
    if (combat) {
      combat.equips.forEach(eq => {
        const def = CARD_MAP[eq.id];
        if (def.effectKey === "equip_retain_armor") {
          cap += def.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
        }
      });
    }
    return cap;
  }

  function formatCardDesc(cardDef, star, liveCombat) {
    const idx = Math.max(0, Math.min(2, (star || 1) - 1));
    let v = cardDef.values[idx];
    const s = cardDef.secondary ? cardDef.secondary[idx] : 0;
    let desc = cardDef.descTemplate;
    if (liveCombat && cardDef.type === "attack") {
      const inkBonus = getEquipAtkBonus();
      const cursePenalty = countPaperCurseInHand() * 2;
      if (cardDef.effectKey !== "atk_armor_slam" && cardDef.effectKey !== "atk_per_equip" && cardDef.effectKey !== "atk_scale_turn") {
        v = Math.max(0, v + inkBonus - cursePenalty);
      }
    }
    desc = desc.replace(/\{v\}/g, String(v));
    desc = desc.replace(/\{s\}/g, String(s));
    desc = desc.replace("{s_ap}", s > 0 ? "，并 +" + s + " 行动力" : "");
    desc = desc.replace("{s_draw}", s > 0 ? "，并抽 " + s + " 张牌" : "");
    desc = desc.replace("{s_armor}", s > 0 ? "先获得 " + s + " 点浩然气，再" : "");
    desc = desc.replace("{s_arm_end}", s > 0 ? "，并获得 " + s + " 点浩然气" : "");
    if (liveCombat) {
      const inkBonus = getEquipAtkBonus();
      const cursePenalty = countPaperCurseInHand() * 2;
      if (cardDef.effectKey === "atk_per_equip") {
        const tot = Math.max(0, combat.equips.length * v + inkBonus - cursePenalty);
        desc += "（当前 " + tot + "）";
      } else if (cardDef.effectKey === "atk_armor_slam") {
        const tot = Math.max(0, combat.armor * v + inkBonus - cursePenalty);
        desc += "（当前 " + tot + "）";
      } else if (cardDef.effectKey === "atk_scale_turn") {
        const tot = Math.max(0, (combat.attacksPlayedThisTurn + 1) * v + inkBonus - cursePenalty);
        desc += "（当前 " + tot + "）";
      }
    }
    return desc;
  }

  function renderCardHtml(inst, opts) {
    const def = CARD_MAP[inst.id];
    const star = inst.star || 1;
    const idx = Math.max(0, Math.min(2, star - 1));
    const cost = def.cost[idx];
    const starsStr = def.maxStar > 1 ? "★".repeat(star) : (def.type === "curse" ? "厄" : "符");
    const desc = formatCardDesc(def, star, opts && opts.liveCombat);
    const unplayable = opts && opts.unplayable ? " unplayable" : "";
    const preEq = opts && opts.preEquipped ? " pre-equipped" : "";
    const extraCls = opts && opts.extraCls ? " " + opts.extraCls : "";
    const styleAttr = opts && opts.styleAttr ? ' style="' + opts.styleAttr + '"' : "";
    const dataAttr = opts && opts.dataAttr ? opts.dataAttr : "";
    const eqRibbon = opts && opts.preEquipped
      ? '<div class="card-eq-ribbon">已预装</div>'
      : (opts && opts.upgradeRibbon ? '<div class="card-up-ribbon">' + opts.upgradeRibbon + '</div>' : "");
    return (
      '<div class="card-item type-' + def.type + unplayable + preEq + extraCls + '" ' + dataAttr + styleAttr + '>' +
        '<div class="card-art-box">' +
          '<img src="' + (ASSETS[def.art] || "") + '" alt="' + def.name + '" draggable="false" />' +
          '<div class="card-cost">' + cost + '</div>' +
          '<div class="card-stars">' + starsStr + '</div>' +
          eqRibbon +
          '<div class="card-type-ribbon">' + (TYPE_LABELS[def.type] || "") + '</div>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="card-name">' + def.name + '</div>' +
          '<div class="card-desc">' + desc + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // --- New 24-Page 3-Act Run Setup (incl. 2 拓碑抄经案 copy_desk nodes) ---
  function createChapter1Queue() {
    const act1 = shuffle([
      { kind: "combat", enemyId: "weasel", title: "讨封黄皮子", sub: "妖邪 · 讨封蛊惑", art: "char_weasel" },
      { kind: "node", nodeType: "incense", title: "破庙香案", sub: "温书升星一张牌", art: "node_incense" },
      { kind: "combat", enemyId: "paperman", title: "纸扎挑夫", sub: "妖邪 · 纸身畏火", art: "char_paperman" },
      { kind: "combat", enemyId: "shutu", title: "墨影书童", sub: "妖邪 · 噬墨回春", art: "char_shutu" },
      { kind: "node", nodeType: "rest", title: "檐下休整", sub: "疗伤或增上限", art: "bg_01_temple_gate" },
      { kind: "node", nodeType: "chest", title: "残破经箱", sub: "秘卷或随身符物", art: "card_scroll" },
      { kind: "event", eventId: "evt_taoist_camp", title: "游方道士 · 玄尘子", sub: "奇遇 · 篝火对话", art: "char_taoist" }
    ]);
    const act2 = shuffle([
      { kind: "combat", enemyId: "bride_puppet", title: "阴亲纸新娘", sub: "妖邪 · 冥婚缠身", art: "char_bride_puppet" },
      { kind: "combat", enemyId: "weasel_elder", title: "雨夜灰狐魅", sub: "妖邪 · 妖雾避锋", art: "char_weasel" },
      { kind: "combat", enemyId: "huapi", title: "画皮客", sub: "精英 · 蓄力/破甲", art: "char_huapi", isElite: true },
      { kind: "node", nodeType: "peddler", title: "雨夜货郎", sub: "购牌 / 机缘 / 符囊", art: "node_peddler" },
      { kind: "node", nodeType: "sutra", title: "藏经残阁", sub: "盲翁以牌换牌", art: "node_sutra_shelf" },
      { kind: "node", nodeType: "copy_desk", title: "拓碑抄经案", sub: "拓印复制一张牌", art: "node_copy_desk" },
      { kind: "node", nodeType: "mercy_altar", title: "残佛金灯", sub: "三选一正面机缘", art: "node_altar_mercy" },
      { kind: "event", eventId: "evt_fox_encounter", title: "破殿幽帐 · 苏小青", sub: "奇遇 · 孤灯红纱", art: "char_fox" },
      { kind: "node", nodeType: "well", title: "荒井照影", sub: "精简移除旧牌", art: "node_well" }
    ]);
    const act3 = shuffle([
      { kind: "combat", enemyId: "bell_corpse", title: "赶尸铃客", sub: "精英 · 蓄力/摄魂", art: "char_bell_corpse", isElite: true },
      { kind: "node", nodeType: "demon_altar", title: "邪神血龛", sub: "禁忌交易 · 高回报", art: "node_altar_demon", isDemon: true },
      { kind: "node", nodeType: "spring", title: "寒潭甘泉", sub: "回血 / 满血+上限", art: "node_spring" },
      { kind: "node", nodeType: "peddler", title: "深宵货郎", sub: "战前补给与符囊", art: "node_peddler" },
      { kind: "node", nodeType: "incense", title: "古殿香案", sub: "升级核心卡牌", art: "node_incense" },
      { kind: "node", nodeType: "copy_desk", title: "古寺拓经案", sub: "连星级复制核心牌", art: "node_copy_desk" },
      { kind: "combat", enemyId: "bride_puppet", title: "回廊纸新娘", sub: "妖邪 · 冥婚缠身", art: "char_bride_puppet" },
      { kind: "combat", enemyId: "shutu", title: "怨墨书童", sub: "妖邪 · 噬墨回春", art: "char_shutu" }
    ]);
    return act1.concat(act2, act3);
  }

  function startNewRun() {
    const p = DATA.meta.protagonist;
    const tier = store.meta.selectedTier || 0;
    const deck = DATA.starterDeck.map(id => {
      store.meta.unlockedCards[id] = true;
      return { uid: nextUid(), id: id, star: 1 };
    });
    if (tier >= 2) {
      deck.push({ uid: nextUid(), id: "wangnian", star: 1 });
    }
    const initHp = p.initHp + (hasTalent("t_hp") ? 6 : 0);
    const initCoins = p.initCoins + (hasTalent("t_coin") ? 18 : 0);
    const initSlots = Math.min(4, p.initEquipSlots + (hasTalent("t_slot") ? 1 : 0));
    const starterEq = deck.find(c => CARD_MAP[c.id].type === "equip");
    const preEquipped = starterEq ? [starterEq.uid] : [];

    unlockCodexItem("cinnabar_pill");
    const queue = createChapter1Queue();
    const table = [queue.shift(), queue.shift(), queue.shift()];
    store.run = {
      active: true,
      tier: tier,
      level: 1,
      xp: 0,
      hp: initHp,
      maxHp: initHp,
      maxAp: p.initAp,
      drawCount: p.initDraw,
      maxHand: p.initMaxHand,
      equipSlots: initSlots,
      coins: initCoins,
      renxin: 0,
      zhinian: 0,
      deck: deck,
      preEquipped: preEquipped,
      pouch: ["cinnabar_pill"],
      blessings: [],
      flags: {},
      skillCd: p.skillCooldown,
      pageQueue: queue,
      table: table,
      pagesCleared: 0,
      totalPages: DATA.meta.totalPages,
      bossSpawned: false,
      wellFreeUsed: false,
      slotBought: false
    };
    persistState();
    playSfx("gong");
    enterExplore();
  }

  // --- HUD & Explore ---
  function updateHud(suffix) {
    const r = store.run;
    if (!r) return;
    document.getElementById("hud-avatar-" + suffix).src = ASSETS.char_scholar;
    document.getElementById("hud-lv-" + suffix).textContent = "Lv." + r.level;
    const pct = Math.max(0, Math.min(100, Math.round((r.hp / r.maxHp) * 100)));
    document.getElementById("hud-hp-fill-" + suffix).style.width = pct + "%";
    document.getElementById("hud-hp-txt-" + suffix).textContent = r.hp + "/" + r.maxHp;
    document.getElementById("hud-coin-" + suffix).textContent = "💰 " + r.coins;
    document.getElementById("hud-ren-" + suffix).textContent = "仁 " + r.renxin;
    document.getElementById("hud-zhi-" + suffix).textContent = "执 " + r.zhinian;
    syncSoundButtons();
    if (suffix === "e") {
      document.getElementById("btn-deck-e").textContent = "牌库 " + r.deck.length;
    }
    const strip = document.getElementById("hud-blessings-" + suffix);
    if (r.blessings.length === 0) {
      strip.innerHTML = '<span style="font-size:10px;color:#788990;">尚无机缘</span>';
    } else {
      strip.innerHTML = r.blessings.map(id => {
        const b = BLESSING_MAP[id];
        return '<span class="blessing-chip" data-blessing="' + id + '">✦ ' + b.name + '</span>';
      }).join("");
      strip.querySelectorAll(".blessing-chip").forEach(el => {
        el.onclick = () => {
          const b = BLESSING_MAP[el.getAttribute("data-blessing")];
          if (b) {
            openInfoInspect({
              icon: "✦",
              title: b.name,
              art: b.art,
              squareArt: true,
              badges: [b.source === "demon" ? "禁忌机缘" : "机缘赐福"],
              body: b.desc
            });
          }
        };
      });
    }
    const renEl = document.getElementById("hud-ren-" + suffix);
    const zhiEl = document.getElementById("hud-zhi-" + suffix);
    if (renEl) renEl.onclick = () => openInfoInspect({
      icon: "🌿", title: "仁心（当前 " + r.renxin + "）",
      badges: [r.renxin >= 5 ? "已觉醒莲灯 & 地宫线（≥5）" : "仁心 ≥ 5 觉醒残破莲灯与地宫"],
      body: GLOSSARY["仁心"]
    });
    if (zhiEl) zhiEl.onclick = () => openInfoInspect({
      icon: "🔥", title: "执念（当前 " + r.zhinian + "）",
      badges: [r.zhinian >= 4 ? "已达隐藏地宫线（≥4）" : "执念 ≥ 4 开红烛地宫"],
      body: GLOSSARY["执念"]
    });
  }

  function cleanPreEquipped() {
    const r = store.run;
    if (!r) return;
    if (!r.preEquipped) r.preEquipped = [];
    if (!Array.isArray(r.pouch)) r.pouch = ["cinnabar_pill"];
    const valid = new Set(r.deck.filter(c => CARD_MAP[c.id].type === "equip").map(c => c.uid));
    r.preEquipped = r.preEquipped.filter(uid => valid.has(uid)).slice(0, r.equipSlots);
  }

  function refillTable() {
    const r = store.run;
    for (let i = 0; i < 3; i++) {
      if (!r.table[i] && r.pageQueue.length > 0) {
        r.table[i] = r.pageQueue.shift();
      }
    }
    const remainingOnTable = r.table.filter(Boolean).length;
    if (remainingOnTable === 0 && r.pageQueue.length === 0) {
      r.bossSpawned = true;
    }
  }

  function getExploreBg(r) {
    if (r.bossSpawned) return "bg_03_boss_shrine";
    if (r.pagesCleared >= 18) return "bg_07_blood_altar";
    if (r.pagesCleared >= 13) return "bg_05_back_courtyard";
    if (r.pagesCleared >= 7) return "bg_04_sutra_pavilion";
    if (r.pagesCleared >= 4) return "bg_02_temple_hall";
    return "bg_01_temple_gate";
  }

  function enterExplore() {
    const r = store.run;
    if (!r || !r.active) { renderTitle(); return; }
    cleanPreEquipped();
    refillTable();
    setBg(getExploreBg(r));
    playBgm(r.bossSpawned || r.pagesCleared >= 16 ? "bgm_explore_late" : "bgm_explore_early");
    switchScreen("screen-explore");
    renderExplore();
  }

  function renderExplore() {
    const r = store.run;
    updateHud("e");
    const locEl = document.getElementById("explore-loc");
    const progEl = document.getElementById("explore-prog");
    const fillEl = document.getElementById("explore-prog-fill");
    const hintEl = document.getElementById("table-hint");
    const rowEl = document.getElementById("encounter-row");

    const rem = Math.max(0, r.totalPages - r.pagesCleared);
    const pct = Math.min(100, Math.round((r.pagesCleared / r.totalPages) * 100));
    fillEl.style.width = pct + "%";

    const tierLabel = r.tier > 0 ? " · 劫数" + r.tier : "";
    if (r.bossSpawned) {
      locEl.textContent = "终局 · 槐树荒祠" + tierLabel;
      progEl.textContent = "第一章决战";
      hintEl.textContent = "古刹深处梵音低沉，无相老僧正于槐树下静候施主。";
      rowEl.className = "encounter-row boss-mode";
      rowEl.innerHTML =
        '<div class="enc-card boss combat" id="btn-boss-card">' +
          '<img class="enc-art" src="' + ASSETS.char_monk_p1 + '" alt="无相老僧" />' +
          '<div class="enc-overlay">' +
            '<div class="enc-top"><span class="enc-tag combat">第一章首领</span></div>' +
            '<div class="enc-bottom">' +
              '<div class="enc-title">无相老僧</div>' +
              '<div class="enc-sub">点击迎战 · 蓄力破招 / 二阶变身</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.getElementById("btn-boss-card").onclick = () => startCombat("monk_boss", -1);
    } else {
      let locName = "第一幕 · 暮雨山门";
      if (r.pagesCleared >= 16) locName = "第三幕 · 槐根血祠";
      else if (r.pagesCleared >= 7) locName = "第二幕 · 藏经幽廊";
      locEl.textContent = locName + tierLabel;
      progEl.textContent = "剩余遭遇 " + rem + " / " + r.totalPages;
      hintEl.textContent = "择一遭遇前行；非战斗牌可点右上角 × 跳过，亦可留置桌面待用";
      rowEl.className = "encounter-row";
      rowEl.innerHTML = r.table.map((enc, idx) => {
        if (!enc) return '<div class="enc-empty">空位</div>';
        const isElite = !!enc.isElite;
        const isDemon = !!enc.isDemon;
        const cardCls = isElite ? "combat elite" : (isDemon ? "node demon" : enc.kind);
        const tagCls = isElite ? "elite" : (isDemon ? "demon" : enc.kind);
        const tagLabel = isElite ? "精英" : (isDemon ? "禁忌" : (enc.kind === "combat" ? "妖邪" : (enc.kind === "event" ? "奇遇" : "机缘")));
        const dismissHtml = enc.kind !== "combat"
          ? '<button class="enc-dismiss" data-dismiss="' + idx + '" title="跳过">×</button>'
          : "";
        return (
          '<div class="enc-card ' + cardCls + '" data-slot="' + idx + '" style="animation-delay:' + (idx * 0.05) + 's">' +
            '<img class="enc-art" src="' + (ASSETS[enc.art] || ASSETS.bg_01_temple_gate) + '" alt="' + enc.title + '" />' +
            '<div class="enc-overlay">' +
              '<div class="enc-top"><span class="enc-tag ' + tagCls + '">' + tagLabel + '</span>' + dismissHtml + '</div>' +
              '<div class="enc-bottom">' +
                '<div class="enc-title">' + enc.title + '</div>' +
                '<div class="enc-sub">' + enc.sub + '</div>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }).join("");

      rowEl.querySelectorAll(".enc-dismiss").forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const slot = Number(btn.getAttribute("data-dismiss"));
          const cardEl = btn.closest(".enc-card");
          if (cardEl) cardEl.classList.add("dismissing");
          playSfx("card");
          setTimeout(() => {
            r.table[slot] = null;
            r.pagesCleared++;
            refillTable();
            persistState();
            renderExplore();
          }, 150);
        };
      });
      rowEl.querySelectorAll(".enc-card").forEach(card => {
        card.onclick = () => triggerEncounter(Number(card.getAttribute("data-slot")));
      });
    }

    const skillBtn = document.getElementById("btn-skill");
    const skillSub = document.getElementById("skill-sub");
    const skillBadge = document.getElementById("skill-badge");
    if (r.skillCd <= 0) {
      skillBtn.disabled = false;
      skillBtn.classList.add("ready");
      skillSub.textContent = "已就绪：3 张儒生牌择一";
      skillBadge.textContent = "施展";
    } else {
      skillBtn.disabled = true;
      skillBtn.classList.remove("ready");
      skillSub.textContent = "再战 " + r.skillCd + " 场就绪";
      skillBadge.textContent = "冷 " + r.skillCd;
    }

    document.getElementById("pre-equip-sub").textContent = (r.preEquipped ? r.preEquipped.length : 0) + "/" + r.equipSlots;
    document.getElementById("pouch-e-sub").textContent = (r.pouch ? r.pouch.length : 0) + "/" + POUCH_MAX;
  }

  function consumeSlot(slot) {
    const r = store.run;
    if (slot >= 0 && slot < 3 && r.table[slot]) {
      r.table[slot] = null;
      r.pagesCleared++;
      refillTable();
      persistState();
    }
  }

  function triggerEncounter(slot) {
    const r = store.run;
    const enc = r.table[slot];
    if (!enc) return;
    playSfx("card");
    if (enc.kind === "combat") {
      startCombat(enc.enemyId, slot);
    } else if (enc.kind === "event") {
      consumeSlot(slot);
      if (enc.eventId === "evt_fox_encounter" && r.flags.took_talisman) {
        setBg("bg_06_fox_boudoir");
        showToast("苏小青察觉了你袖中的赤焰符，骤然发难！");
        startCombat("fox", -1);
      } else {
        openStoryEvent(enc.eventId);
      }
    } else if (enc.kind === "node") {
      consumeSlot(slot);
      if (enc.nodeType === "incense") openUpgradeNode();
      else if (enc.nodeType === "peddler") openShopNode();
      else if (enc.nodeType === "well") openWellNode();
      else if (enc.nodeType === "rest") openRestNode();
      else if (enc.nodeType === "chest") openChestNode();
      else if (enc.nodeType === "spring") openSpringNode();
      else if (enc.nodeType === "mercy_altar") openMercyAltarNode();
      else if (enc.nodeType === "demon_altar") openDemonAltarNode();
      else if (enc.nodeType === "sutra") openSutraExchangeNode();
      else if (enc.nodeType === "copy_desk") openCopyDeskNode();
    }
  }

  // --- Functional Nodes ---
  function randomUnlockableCards(count) {
    const pool = DATA.cards.filter(c => c.unlockable || c.starter);
    return shuffle(pool).slice(0, count);
  }

  function addCardToDeck(cardId, star) {
    const inst = { uid: nextUid(), id: cardId, star: star || 1 };
    store.run.deck.push(inst);
    store.meta.unlockedCards[cardId] = true;
    if (CARD_MAP[cardId].type === "equip" && store.run.preEquipped.length < store.run.equipSlots) {
      store.run.preEquipped.push(inst.uid);
    }
    persistState();
  }

  function openPreEquipModal() {
    const r = store.run;
    if (!r) return;
    cleanPreEquipped();
    const equips = r.deck.filter(c => CARD_MAP[c.id].type === "equip");
    if (equips.length === 0) {
      showToast("牌库中暂无可预装的器物牌");
      return;
    }
    const renderPre = () => {
      openModal(
        '<h3 class="modal-title">🪶 书箧预装器物（' + r.preEquipped.length + ' / ' + r.equipSlots + '）</h3>' +
        '<p class="modal-sub">点击切换预装，长按查看详情与升星成长。已预装器物在每场战斗第 1 回合自动装备！</p>' +
        '<div class="deck-grid">' +
          equips.map(inst => renderCardHtml(inst, {
            preEquipped: r.preEquipped.indexOf(inst.uid) >= 0,
            dataAttr: 'data-pre-uid="' + inst.uid + '"'
          })).join("") +
        '</div>' +
        '<button class="btn btn-primary" id="btn-close-pre">确认整装</button>'
      );
      document.querySelectorAll("[data-pre-uid]").forEach(el => {
        const lpInst = equips.find(c => c.uid === el.getAttribute("data-pre-uid"));
        if (lpInst) bindLongPress(el, () => openCardInspect(lpInst, { liveCombat: false }));
        el.onclick = () => {
          const uid = el.getAttribute("data-pre-uid");
          const pos = r.preEquipped.indexOf(uid);
          if (pos >= 0) {
            r.preEquipped.splice(pos, 1);
            playSfx("card");
          } else {
            if (r.preEquipped.length >= r.equipSlots) {
              showToast("器物槽已满（上限 " + r.equipSlots + " 格），请先卸下一件");
              return;
            }
            r.preEquipped.push(uid);
            playSfx("equip");
          }
          persistState();
          renderPre();
        };
      });
      document.getElementById("btn-close-pre").onclick = () => { closeModal(); renderExplore(); };
    };
    renderPre();
  }

  function openUpgradeNode() {
    unlockCodexNode("node_incense");
    const r = store.run;
    const upgradable = r.deck.filter(c => (c.star || 1) < CARD_MAP[c.id].maxStar);
    if (upgradable.length === 0) {
      showToast("牌库中暂无可升级的卡牌。");
      enterExplore();
      return;
    }
    const renderList = () => {
      openModal(
        '<h3 class="modal-title">破庙香案 · 温书精进</h3>' +
        '<p class="modal-sub">点击卡牌可预览升星前后变化（1★→2★→3★）</p>' +
        '<div class="deck-grid">' +
          upgradable.map(inst => {
            const cur = inst.star || 1;
            return renderCardHtml(inst, {
              upgradeRibbon: cur + "★→" + (cur + 1) + "★",
              dataAttr: 'data-up-uid="' + inst.uid + '"'
            });
          }).join("") +
        '</div>' +
        '<button class="btn btn-ghost" id="btn-cancel-node">暂不升级</button>'
      );
      document.querySelectorAll("[data-up-uid]").forEach(el => {
        el.onclick = () => {
          const uid = el.getAttribute("data-up-uid");
          const target = r.deck.find(c => c.uid === uid);
          if (target) renderConfirm(target);
        };
      });
      document.getElementById("btn-cancel-node").onclick = () => { closeModal(); enterExplore(); };
    };

    const renderConfirm = (target) => {
      const def = CARD_MAP[target.id];
      const curStar = target.star || 1;
      const nextStar = curStar + 1;
      const curCost = def.cost[curStar - 1];
      const nextCost = def.cost[nextStar - 1];
      const nextDesc = formatCardDesc(def, nextStar, false);
      const kws = extractKeywords(nextDesc + " " + def.descTemplate, def.type === "equip" ? ["器物"] : (def.type === "counter" ? ["反制"] : []));

      openModal(
        '<h3 class="modal-title">升星预览 · ' + def.name + '</h3>' +
        '<div class="upgrade-compare">' +
          '<div class="upgrade-col">' +
            '<div class="upgrade-label">当前 ' + "★".repeat(curStar) + '</div>' +
            renderCardHtml({ id: target.id, star: curStar }) +
          '</div>' +
          '<div class="upgrade-arrow">→</div>' +
          '<div class="upgrade-col">' +
            '<div class="upgrade-label next">升星后 ' + "★".repeat(nextStar) + '</div>' +
            renderCardHtml({ id: target.id, star: nextStar }) +
          '</div>' +
        '</div>' +
        '<div class="upgrade-diff">' +
          (curCost !== nextCost ? '<div>费用：<strong>' + curCost + ' → ' + nextCost + ' 行动力</strong></div>' : '<div>费用：' + nextCost + ' 行动力（不变）</div>') +
          '<div>效果：<strong>' + nextDesc + '</strong></div>' +
        '</div>' +
        renderKwHtml(kws) +
        '<div style="display:grid;grid-template-columns:1fr 1.3fr;gap:8px;">' +
          '<button class="btn btn-ghost" id="btn-up-back">返回重选</button>' +
          '<button class="btn btn-primary" id="btn-up-confirm">确认升至 ' + nextStar + '★</button>' +
        '</div>'
      );
      document.getElementById("btn-up-back").onclick = () => { playSfx("card"); renderList(); };
      document.getElementById("btn-up-confirm").onclick = () => {
        target.star = nextStar;
        playSfx("levelup");
        showToast("「" + def.name + "」升至 " + target.star + "★");
        persistState();
        closeModal();
        enterExplore();
      };
    };

    renderList();
  }

  function openCopyDeskNode() {
    unlockCodexNode("node_copy_desk");
    const r = store.run;
    const copyable = r.deck.filter(c => CARD_MAP[c.id].type !== "curse");
    if (copyable.length === 0) {
      showToast("暂无可拓印的卡牌");
      enterExplore();
      return;
    }
    openModal(
      '<h3 class="modal-title">拓碑抄经案 · 拓印秘卷</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_copy_desk + '" alt="拓碑抄经案" />' +
      '<p class="modal-sub">择一张非诅咒牌，连同其当前星级完整拓印一份收入牌库（长按可查看详情）：</p>' +
      '<div class="deck-grid">' +
        copyable.map(inst => renderCardHtml(inst, {
          upgradeRibbon: "拓印 " + (inst.star > 1 ? "★".repeat(inst.star) : "1★"),
          dataAttr: 'data-copy-uid="' + inst.uid + '"'
        })).join("") +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-cancel-copy">收笔离去</button>'
    );
    document.querySelectorAll("[data-copy-uid]").forEach(el => {
      const target = copyable.find(c => c.uid === el.getAttribute("data-copy-uid"));
      if (target) bindLongPress(el, () => openCardInspect(target, { liveCombat: false }));
      el.onclick = () => {
        if (!target) return;
        const star = target.star || 1;
        addCardToDeck(target.id, star);
        playSfx("levelup");
        showToast("已拓印「" + CARD_MAP[target.id].name + "」" + (star > 1 ? "★".repeat(star) : "") + "！");
        closeModal();
        enterExplore();
      };
    });
    document.getElementById("btn-cancel-copy").onclick = () => { closeModal(); enterExplore(); };
  }

  function openShopNode() {
    unlockCodexNode("node_peddler");
    const r = store.run;
    if (!Array.isArray(r.pouch)) r.pouch = [];
    let freeRefreshUsed = false;
    let shopCards = [];
    let shopBlessings = [];
    let shopConsumables = [];

    const tierSurcharge = (r.tier || 0) >= 3 ? 1.15 : 1;
    const discount = (hasBlessing("shang_dan_ling") ? 0.75 : 1) * (hasTalent("t_shop") ? 0.8 : 1) * tierSurcharge;
    const calcPrice = p => Math.max(6, Math.round(p * discount));

    function rollStock() {
      shopCards = randomUnlockableCards(4).map(c => ({ card: c, bought: false, price: calcPrice(c.price) }));
      shopBlessings = shuffle(DATA.blessings.filter(b => (b.source === "shop" || b.source === "mercy") && !hasBlessing(b.id)))
        .slice(0, 2)
        .map(b => ({ blessing: b, bought: false, price: calcPrice(b.price || 32) }));
      shopConsumables = shuffle(DATA.consumables || [])
        .slice(0, 2)
        .map(it => {
          unlockCodexItem(it.id);
          return { item: it, bought: false, price: calcPrice(it.price || 18) };
        });
    }
    rollStock();

    function renderShop() {
      let rows = "";
      shopConsumables.forEach((entry, i) => {
        const it = entry.item;
        const pouchFull = r.pouch.length >= POUCH_MAX;
        rows +=
          '<div class="shop-row" style="border-color:rgba(235,134,92,0.5);">' +
            '<img src="' + ASSETS[it.art] + '" alt="' + it.name + '" />' +
            '<div class="shop-info"><div class="n">🧧 符囊 · ' + it.name + '</div>' +
            '<div class="d">' + it.desc + '</div></div>' +
            '<button class="btn btn-sm ' + (entry.bought ? "btn-ghost" : "btn-primary") + '" data-buy-item="' + i + '"' + (entry.bought || pouchFull || r.coins < entry.price ? " disabled" : "") + '>' +
              (entry.bought ? "已购" : (pouchFull ? "囊满" : "💰 " + entry.price)) +
            '</button>' +
          '</div>';
      });
      shopCards.forEach((item, i) => {
        const c = item.card;
        rows +=
          '<div class="shop-row">' +
            '<img src="' + ASSETS[c.art] + '" alt="' + c.name + '" />' +
            '<div class="shop-info"><div class="n">' + c.name + '（' + TYPE_LABELS[c.type] + '）</div>' +
            '<div class="d">' + formatCardDesc(c, 1, false) + '</div></div>' +
            '<button class="btn btn-sm ' + (item.bought ? "btn-ghost" : "btn-primary") + '" data-buy-card="' + i + '"' + (item.bought || r.coins < item.price ? " disabled" : "") + '>' +
              (item.bought ? "已购" : "💰 " + item.price) +
            '</button>' +
          '</div>';
      });
      shopBlessings.forEach((item, i) => {
        const b = item.blessing;
        rows +=
          '<div class="shop-row" style="border-color:rgba(224,190,124,0.45);">' +
            '<img src="' + ASSETS[b.art] + '" alt="' + b.name + '" />' +
            '<div class="shop-info"><div class="n">✦ 机缘 · ' + b.name + '</div>' +
            '<div class="d">' + b.desc + '</div></div>' +
            '<button class="btn btn-sm ' + (item.bought ? "btn-ghost" : "btn-primary") + '" data-buy-blessing="' + i + '"' + (item.bought || r.coins < item.price ? " disabled" : "") + '>' +
              (item.bought ? "已得" : "💰 " + item.price) +
            '</button>' +
          '</div>';
      });
      if (!r.slotBought && r.equipSlots < 4) {
        const slotPrice = calcPrice(38);
        rows +=
          '<div class="shop-row" style="border-color:rgba(90,182,147,0.5);">' +
            '<img src="' + ASSETS.card_paperweight + '" alt="扩容" />' +
            '<div class="shop-info"><div class="n">🪶 书箧暗格（器物槽 +1）</div>' +
            '<div class="d">永久增加 1 格器物装备槽（当前 ' + r.equipSlots + '/4）</div></div>' +
            '<button class="btn btn-sm btn-primary" id="btn-buy-slot"' + (r.coins < slotPrice ? " disabled" : "") + '>💰 ' + slotPrice + '</button>' +
          '</div>';
      }

      const refCost = (!freeRefreshUsed && hasBlessing("shang_dan_ling")) ? 0 : (hasTalent("t_shop") ? 4 : 8);
      openModal(
        '<h3 class="modal-title">雨夜货郎</h3>' +
        '<p class="modal-sub">「书生赶路辛苦，挑些符物与文房防身罢？」 · 盘缠 💰 ' + r.coins + ' · 符囊 ' + r.pouch.length + '/' + POUCH_MAX + '</p>' +
        rows +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<button class="btn btn-ghost" id="btn-refresh-shop"' + (r.coins < refCost ? " disabled" : "") + '>🔄 刷新货架' + (refCost === 0 ? "（免费）" : "（💰" + refCost + "）") + '</button>' +
          '<button class="btn btn-ghost" id="btn-leave-shop">告辞离去</button>' +
        '</div>'
      );

      document.querySelectorAll("[data-buy-item]").forEach(btn => {
        btn.onclick = () => {
          const entry = shopConsumables[Number(btn.getAttribute("data-buy-item"))];
          if (!entry.bought && r.coins >= entry.price && r.pouch.length < POUCH_MAX) {
            r.coins -= entry.price;
            entry.bought = true;
            addConsumableToPouch(entry.item.id);
            playSfx("equip");
            renderShop();
          }
        };
      });
      document.querySelectorAll("[data-buy-card]").forEach(btn => {
        btn.onclick = () => {
          const item = shopCards[Number(btn.getAttribute("data-buy-card"))];
          if (!item.bought && r.coins >= item.price) {
            r.coins -= item.price;
            item.bought = true;
            addCardToDeck(item.card.id, 1);
            playSfx("equip");
            showToast("购得「" + item.card.name + "」");
            renderShop();
          }
        };
      });
      document.querySelectorAll("[data-buy-blessing]").forEach(btn => {
        btn.onclick = () => {
          const item = shopBlessings[Number(btn.getAttribute("data-buy-blessing"))];
          if (!item.bought && r.coins >= item.price) {
            r.coins -= item.price;
            item.bought = true;
            grantBlessing(item.blessing.id);
            persistState();
            playSfx("gong");
            renderShop();
          }
        };
      });
      const buySlotBtn = document.getElementById("btn-buy-slot");
      if (buySlotBtn) {
        buySlotBtn.onclick = () => {
          const slotPrice = calcPrice(38);
          if (r.coins >= slotPrice && r.equipSlots < 4) {
            r.coins -= slotPrice;
            r.equipSlots++;
            r.slotBought = true;
            persistState();
            playSfx("levelup");
            showToast("器物槽扩容至 " + r.equipSlots + " 格！");
            renderShop();
          }
        };
      }
      document.getElementById("btn-refresh-shop").onclick = () => {
        if (r.coins < refCost) return;
        r.coins -= refCost;
        if (refCost === 0) freeRefreshUsed = true;
        rollStock();
        playSfx("card");
        persistState();
        renderShop();
      };
      document.getElementById("btn-leave-shop").onclick = () => { closeModal(); enterExplore(); };
    }
    renderShop();
  }

  function openSpringNode() {
    unlockCodexNode("node_spring");
    const r = store.run;
    const isFull = r.hp >= r.maxHp;
    const healMult = (r.tier || 0) >= 1 ? 0.85 : 1;
    const healAmt = Math.ceil(r.maxHp * 0.45 * healMult);
    openModal(
      '<h3 class="modal-title">寒潭甘泉</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_spring + '" alt="寒潭甘泉" />' +
      '<p class="modal-sub">荒寺后院清冷石泉，月光浮水。<strong>满血饮用可永久提升 6 点最大生命</strong>，受伤时则回复气血。</p>' +
      '<div class="choice-list">' +
        (isFull
          ? '<button class="choice-btn" id="spring-drink"><div class="choice-head">✨ 满血饮泉</div><div class="choice-hint">最大生命 +6，并保持满血</div></button>'
          : '<button class="choice-btn" id="spring-drink"><div class="choice-head">掬水疗伤</div><div class="choice-hint">回复 ' + healAmt + ' 点生命（当前 ' + r.hp + '/' + r.maxHp + '）</div></button>') +
        '<button class="choice-btn" id="spring-skip"><div class="choice-head">转身离去</div><div class="choice-hint">无事发生</div></button>' +
      '</div>'
    );
    document.getElementById("spring-drink").onclick = () => {
      if (isFull) {
        r.maxHp += 6; r.hp = r.maxHp;
        playSfx("levelup");
        showToast("满血饮泉：最大生命 +6！");
      } else {
        r.hp = Math.min(r.maxHp, r.hp + healAmt);
        playSfx("shield");
        showToast("甘泉润心：回复 " + healAmt + " 点生命");
      }
      persistState(); closeModal(); enterExplore();
    };
    document.getElementById("spring-skip").onclick = () => { closeModal(); enterExplore(); };
  }

  function openMercyAltarNode() {
    unlockCodexNode("node_altar_mercy");
    const r = store.run;
    const pool = shuffle(DATA.blessings.filter(b => (b.source === "mercy" || b.source === "shop") && !hasBlessing(b.id))).slice(0, 3);
    if (pool.length === 0) {
      r.coins += 24;
      showToast("金灯庇佑：所有机缘已得，获 💰 24 盘缠");
      persistState(); enterExplore(); return;
    }
    openModal(
      '<h3 class="modal-title">残佛金灯 · 机缘赐福</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_altar_mercy + '" alt="残佛金灯" />' +
      '<p class="modal-sub">断臂古佛前长明灯忽明忽暗，请择一机缘携行：</p>' +
      '<div class="choice-list">' +
        pool.map((b, i) =>
          '<button class="choice-btn" data-mercy="' + i + '">' +
            '<div class="choice-head">✦ ' + b.name + '</div>' +
            '<div class="choice-hint">' + b.desc + '</div>' +
          '</button>'
        ).join("") +
      '</div>'
    );
    document.querySelectorAll("[data-mercy]").forEach(btn => {
      btn.onclick = () => {
        const b = pool[Number(btn.getAttribute("data-mercy"))];
        grantBlessing(b.id);
        playSfx("levelup");
        persistState(); closeModal(); enterExplore();
      };
    });
  }

  function openDemonAltarNode() {
    unlockCodexNode("node_altar_demon");
    const r = store.run;
    const demonPool = DATA.blessings.filter(b => b.source === "demon" && !hasBlessing(b.id));
    const demonOffer = demonPool.length > 0 ? demonPool[Math.floor(Math.random() * demonPool.length)] : null;
    openModal(
      '<h3 class="modal-title">邪神血龛 · 禁忌交易</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_altar_demon + '" alt="邪神血龛" />' +
      '<p class="modal-sub">阴暗泥胎渗出暗红香烟，低语诱惑着你以血肉换取捷径……</p>' +
      '<div class="choice-list">' +
        (demonOffer
          ? '<button class="choice-btn demon-btn" id="demon-bless"><div class="choice-head">🩸 缔结「' + demonOffer.name + '」</div><div class="choice-hint">' + demonOffer.desc + '</div></button>'
          : '') +
        '<button class="choice-btn demon-btn" id="demon-upgrade"><div class="choice-head">🔥 燃血铸卷</div><div class="choice-hint">最大生命 -5 · 随机将牌库中 2 张牌升 1★（执念 +1）</div></button>' +
        '<button class="choice-btn demon-btn" id="demon-gold"><div class="choice-head">🪙 割血换银</div><div class="choice-hint">失去 8 点当前生命 · 获得 💰 36 盘缠（执念 +1）</div></button>' +
        '<button class="choice-btn" id="demon-refuse"><div class="choice-head">🏮 守心克制，转身离去</div><div class="choice-hint">仁心 +1</div></button>' +
      '</div>'
    );
    const db = document.getElementById("demon-bless");
    if (db && demonOffer) {
      db.onclick = () => {
        grantBlessing(demonOffer.id);
        r.zhinian += 2;
        if (demonOffer.id === "gui_mo_zhan") addCardToDeck("zhaohun_zhiqian", 1);
        playSfx("curse");
        persistState(); closeModal(); enterExplore();
      };
    }
    document.getElementById("demon-upgrade").onclick = () => {
      r.maxHp = Math.max(15, r.maxHp - 5);
      r.hp = Math.min(r.hp, r.maxHp);
      r.zhinian += 1;
      const ups = shuffle(r.deck.filter(c => (c.star || 1) < CARD_MAP[c.id].maxStar)).slice(0, 2);
      ups.forEach(c => { c.star = (c.star || 1) + 1; });
      playSfx("curse");
      showToast("燃血升星了 " + ups.length + " 张卡牌！");
      persistState(); closeModal(); enterExplore();
    };
    document.getElementById("demon-gold").onclick = () => {
      if (r.hp <= 8) { showToast("气血不足，强行献祭恐有性命之忧"); return; }
      r.hp -= 8; r.coins += 36; r.zhinian += 1;
      playSfx("curse");
      showToast("以血换得 💰 36 盘缠");
      persistState(); closeModal(); enterExplore();
    };
    document.getElementById("demon-refuse").onclick = () => {
      r.renxin += 1; checkAlignmentRewards();
      playSfx("shield");
      showToast("仁心 +1");
      persistState(); closeModal(); enterExplore();
    };
  }

  function openSutraExchangeNode() {
    unlockCodexNode("node_sutra_shelf");
    const r = store.run;
    openModal(
      '<h3 class="modal-title">藏经残阁 · 守阁盲翁</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.char_old_librarian + '" alt="守阁盲翁" />' +
      '<p class="modal-sub">「旧书换新卷，保留原本星级。选一张你想交出的牌罢……」</p>' +
      '<div class="deck-grid">' +
        r.deck.map(inst => renderCardHtml(inst, { dataAttr: 'data-swap-uid="' + inst.uid + '"' })).join("") +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-cancel-swap">不作交换</button>'
    );
    document.querySelectorAll("[data-swap-uid]").forEach(el => {
      const lpInst = r.deck.find(c => c.uid === el.getAttribute("data-swap-uid"));
      if (lpInst) bindLongPress(el, () => openCardInspect(lpInst, { liveCombat: false }));
      el.onclick = () => {
        const uid = el.getAttribute("data-swap-uid");
        const idx = r.deck.findIndex(c => c.uid === uid);
        if (idx < 0) return;
        const old = r.deck[idx];
        const keepStar = old.star || 1;
        const picks = shuffle(DATA.cards.filter(c => c.unlockable && c.id !== old.id)).slice(0, 3);
        openModal(
          '<h3 class="modal-title">择一秘卷置换（继承 ' + keepStar + '★）</h3>' +
          '<p class="modal-sub">将「' + CARD_MAP[old.id].name + '」置换为以下任意一张：</p>' +
          '<div class="pick-grid">' +
            picks.map((c, i) => renderCardHtml({ id: c.id, star: Math.min(keepStar, c.maxStar) }, { dataAttr: 'data-swap-pick="' + i + '"' })).join("") +
          '</div>'
        );
        document.querySelectorAll("[data-swap-pick]").forEach(pel => {
          const lpCard = picks[Number(pel.getAttribute("data-swap-pick"))];
          if (lpCard) bindLongPress(pel, () => openCardInspect({ id: lpCard.id, star: Math.min(keepStar, lpCard.maxStar) }, { liveCombat: false }));
          pel.onclick = () => {
            const chosen = picks[Number(pel.getAttribute("data-swap-pick"))];
            r.deck.splice(idx, 1, { uid: nextUid(), id: chosen.id, star: Math.min(keepStar, chosen.maxStar) });
            store.meta.unlockedCards[chosen.id] = true;
            cleanPreEquipped();
            playSfx("equip");
            showToast("已置换为「" + chosen.name + "」" + Math.min(keepStar, chosen.maxStar) + "★");
            persistState(); closeModal(); enterExplore();
          };
        });
      };
    });
    document.getElementById("btn-cancel-swap").onclick = () => { closeModal(); enterExplore(); };
  }

  function openWellNode() {
    unlockCodexNode("node_well");
    const r = store.run;
    const fee = r.wellFreeUsed ? 10 : 0;
    openModal(
      '<h3 class="modal-title">荒井照影 · 涤荡牌库</h3>' +
      '<p class="modal-sub">投入一张多余旧牌，令牌库运转更纯熟（' + (fee === 0 ? "首次免费" : "消耗 💰 " + fee) + '）</p>' +
      '<div class="deck-grid">' +
        r.deck.map(inst => renderCardHtml(inst, { dataAttr: 'data-del-uid="' + inst.uid + '"' })).join("") +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-cancel-well">转身离开</button>'
    );
    document.querySelectorAll("[data-del-uid]").forEach(el => {
      const lpInst = r.deck.find(c => c.uid === el.getAttribute("data-del-uid"));
      if (lpInst) bindLongPress(el, () => openCardInspect(lpInst, { liveCombat: false }));
      el.onclick = () => {
        if (r.deck.length <= 5) { showToast("牌库至少保留 5 张牌"); return; }
        if (r.coins < fee) { showToast("盘缠不足"); return; }
        const uid = el.getAttribute("data-del-uid");
        const idx = r.deck.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const removed = r.deck.splice(idx, 1)[0];
          r.coins -= fee;
          r.wellFreeUsed = true;
          cleanPreEquipped();
          persistState();
          playSfx("curse");
          showToast("已精简移除「" + CARD_MAP[removed.id].name + "」");
        }
        closeModal();
        enterExplore();
      };
    });
    document.getElementById("btn-cancel-well").onclick = () => { closeModal(); enterExplore(); };
  }

  function openRestNode() {
    const r = store.run;
    const healMult = (r.tier || 0) >= 1 ? 0.85 : 1;
    const healAmt = Math.ceil(r.maxHp * 0.35 * healMult);
    openModal(
      '<h3 class="modal-title">檐下休整</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.bg_01_temple_gate + '" alt="檐下休整" />' +
      '<p class="modal-sub">冷雨敲瓦，你在廊下暂歇片刻，整理湿透的书箧。</p>' +
      '<div class="choice-list">' +
        '<button class="choice-btn" id="rest-heal"><div class="choice-head">烤火疗伤</div><div class="choice-hint">回复 ' + healAmt + ' 点生命</div></button>' +
        '<button class="choice-btn" id="rest-maxhp"><div class="choice-head">静心打坐</div><div class="choice-hint">最大生命 +4，并回复 4 点生命</div></button>' +
      '</div>'
    );
    document.getElementById("rest-heal").onclick = () => {
      r.hp = Math.min(r.maxHp, r.hp + healAmt);
      playSfx("shield");
      showToast("回复 " + healAmt + " 点生命");
      persistState(); closeModal(); enterExplore();
    };
    document.getElementById("rest-maxhp").onclick = () => {
      r.maxHp += 4; r.hp = Math.min(r.maxHp, r.hp + 4);
      playSfx("shield");
      showToast("生命上限 +4");
      persistState(); closeModal(); enterExplore();
    };
  }

  function openChestNode() {
    const bonusItem = randomConsumableDef();
    openCardPickModal(
      "残破经箱 · 择一秘卷",
      "箱中藏着前代落第书生留下的手札与暗格符物：",
      true,
      null,
      bonusItem
    );
  }

  function openCardPickModal(title, subtitle, allowCoinsFallback, onDone, bonusConsumable) {
    const picks = randomUnlockableCards(3);
    openModal(
      '<h3 class="modal-title">' + title + '</h3>' +
      '<p class="modal-sub">' + subtitle + '</p>' +
      '<div class="pick-grid">' +
        picks.map((c, i) => renderCardHtml({ id: c.id, star: 1 }, { dataAttr: 'data-pick-idx="' + i + '"' })).join("") +
      '</div>' +
      (bonusConsumable
        ? '<button class="btn btn-primary btn-sm" id="btn-pick-item">🧧 改取暗格符物：「' + bonusConsumable.name + '」（' + bonusConsumable.tag + '）</button>'
        : '') +
      '<button class="btn btn-ghost" id="btn-skip-pick">' + (allowCoinsFallback ? "不取书卷，换取 💰 14 盘缠" : "跳过") + '</button>'
    );
    document.querySelectorAll("[data-pick-idx]").forEach(el => {
      const lpCard = picks[Number(el.getAttribute("data-pick-idx"))];
      if (lpCard) bindLongPress(el, () => openCardInspect({ id: lpCard.id, star: 1 }, { liveCombat: false }));
      el.onclick = () => {
        const c = picks[Number(el.getAttribute("data-pick-idx"))];
        addCardToDeck(c.id, 1);
        playSfx("card");
        showToast("已将「" + c.name + "」加入牌库");
        closeModal();
        if (onDone) onDone(); else enterExplore();
      };
    });
    const pickItemBtn = document.getElementById("btn-pick-item");
    if (pickItemBtn && bonusConsumable) {
      pickItemBtn.onclick = () => {
        addConsumableToPouch(bonusConsumable.id);
        playSfx("equip");
        closeModal();
        if (onDone) onDone(); else enterExplore();
      };
    }
    document.getElementById("btn-skip-pick").onclick = () => {
      if (allowCoinsFallback) {
        store.run.coins += 14;
        showToast("获得 💰 14 盘缠");
        persistState();
      }
      closeModal();
      if (onDone) onDone(); else enterExplore();
    };
  }

  // --- Story Dialogue Events ---
  function openStoryEvent(eventId, onAfterEvent) {
    const ev = DATA.events[eventId];
    if (!ev) { if (onAfterEvent) onAfterEvent(); else enterExplore(); return; }
    if (ev.bg) setBg(ev.bg);
    if (eventId === "evt_secret_gate_mercy" || eventId === "evt_secret_gate_demon") {
      playBgm("bgm_explore_late");
    }
    openModal(
      '<h3 class="modal-title">' + ev.title + '</h3>' +
      '<img class="dialogue-art" src="' + (ASSETS[ev.art] || ASSETS.bg_02_temple_hall) + '" alt="' + ev.speaker + '" />' +
      '<div class="dialogue-text"><strong>' + ev.speaker + '：</strong>' + ev.body + '</div>' +
      '<div class="choice-list">' +
        ev.choices.map((ch, idx) => {
          const remembered = !!store.meta.rememberedChoices[ch.id] || !!ch.endingId || !!ch.nextEvent || ch.id.indexOf("enter_crypt") === 0;
          const classBadge = ch.classTag ? '<span class="choice-class">' + ch.classTag + '</span>' : "";
          const hintHtml = remembered
            ? '<div class="choice-hint">' + (ch.endingId || ch.nextEvent || ch.id.indexOf("enter_crypt") === 0 ? ch.hint : "已探明：" + ch.hint) + '</div>'
            : '<div class="choice-hint unknown">未知因果（选择后将铭记于旧梦）</div>';
          return '<button class="choice-btn" data-choice="' + idx + '"><div class="choice-head">' + classBadge + '<span>' + ch.text + '</span></div>' + hintHtml + '</button>';
        }).join("") +
      '</div>'
    );
    document.querySelectorAll("[data-choice]").forEach(btn => {
      btn.onclick = () => {
        const ch = ev.choices[Number(btn.getAttribute("data-choice"))];
        applyDialogueChoice(ev, ch, onAfterEvent);
      };
    });
  }

  function applyDialogueChoice(ev, ch, onAfterEvent) {
    const r = store.run;
    store.meta.rememberedChoices[ch.id] = true;
    if (ch.renxin) r.renxin += ch.renxin;
    if (ch.zhinian) r.zhinian += ch.zhinian;
    if (ch.coins) r.coins = Math.max(0, r.coins + ch.coins);
    if (ch.maxHpDelta) { r.maxHp += ch.maxHpDelta; r.hp = Math.min(r.maxHp, r.hp + Math.max(0, ch.maxHpDelta)); }
    if (ch.heal) r.hp = Math.min(r.maxHp, r.hp + ch.heal);
    if (ch.hpDelta) r.hp = Math.max(1, r.hp + ch.hpDelta);
    if (ch.addCard) addCardToDeck(ch.addCard, 1);
    if (ch.addCurse) addCardToDeck(ch.addCurse, 1);
    if (ch.cleanseCurse) {
      let rem = ch.cleanseCurse;
      while (rem > 0) {
        const idx = r.deck.findIndex(c => CARD_MAP[c.id] && CARD_MAP[c.id].type === "curse");
        if (idx >= 0) {
          r.deck.splice(idx, 1);
          cleanPreEquipped();
        } else {
          r.hp = Math.min(r.maxHp, r.hp + 3);
        }
        rem--;
      }
    }
    if (ch.addBlessing) grantBlessing(ch.addBlessing);
    if (ch.addConsumable) addConsumableToPouch(ch.addConsumable);
    if (ch.flag) r.flags[ch.flag] = true;
    checkAlignmentRewards();
    persistState();
    playSfx("card");

    openModal(
      '<h3 class="modal-title">' + ev.title + '</h3>' +
      '<img class="dialogue-art" src="' + (ASSETS[ev.art] || ASSETS.bg_02_temple_hall) + '" alt="' + ev.speaker + '" />' +
      '<div class="dialogue-text">' + ch.reply + '</div>' +
      '<p class="modal-sub" style="color:var(--gold);">' + ch.hint + '</p>' +
      '<button class="btn btn-primary" id="btn-choice-next">继续前行</button>'
    );
    document.getElementById("btn-choice-next").onclick = () => {
      closeModal();
      if (ch.triggerBattle) {
        startCombat(ch.triggerBattle, -1);
      } else if (ch.nextEvent) {
        openStoryEvent(ch.nextEvent);
      } else if (ch.endingId) {
        finishChapter1(ch.endingId, ch.bonusSparks || 0);
      } else if (ev.id === "evt_chapter1_ending") {
        finishChapter1(r.renxin >= r.zhinian ? "ch1_mercy" : "ch1_demon", 0);
      } else if (onAfterEvent) {
        onAfterEvent();
      } else {
        enterExplore();
      }
    };
  }

  function finishChapter1(endingId, bonusSparks) {
    const r = store.run;
    const eid = endingId || (r.renxin >= r.zhinian ? "ch1_mercy" : "ch1_demon");
    const endingDef = (DATA.codex && DATA.codex.endings || []).find(e => e.id === eid) || {
      id: eid, name: "常世 · 持灯仁途", art: "bg_03_boss_shrine"
    };
    if (store.meta.unlockedEndings.indexOf(eid) < 0) {
      store.meta.unlockedEndings.push(eid);
    }
    unlockCodexScene(endingDef.art);
    const gainedSparks = 3 + (r.tier || 0) * 2 + (bonusSparks || 0);
    store.meta.sparks = (store.meta.sparks || 0) + gainedSparks;
    store.meta.runsCompleted++;
    if ((r.tier || 0) > (store.meta.maxClearedTier ?? -1)) {
      store.meta.maxClearedTier = r.tier || 0;
    }
    r.active = false;
    persistState();
    playSfx("levelup");

    openModal(
      '<h3 class="modal-title">' + endingDef.name + '</h3>' +
      '<img class="dialogue-art" src="' + (ASSETS[endingDef.art] || ASSETS.char_scholar) + '" alt="' + endingDef.name + '" />' +
      '<div class="dialogue-text">' +
        '沈青崖安然走出兰若古刹（' + DATA.nightmares[r.tier || 0].name + '）。<br>' +
        '最终等级 <strong>Lv.' + r.level + '</strong>，仁心 <strong>' + r.renxin + '</strong>，执念 <strong>' + r.zhinian + '</strong>，牌库 <strong>' + r.deck.length + '</strong> 张，机缘 <strong>' + r.blessings.length + '</strong> 件。<br><br>' +
        '获得 <strong>✦ ' + gainedSparks + ' 点青灯星火</strong>' + (bonusSparks > 0 ? '（含隐藏首领奖励 +' + bonusSparks + '）' : '') + '，结局绘卷已收入《兰若志异录》！' +
      '</div>' +
      '<button class="btn btn-primary" id="btn-back-title">返回主界面</button>'
    );
    document.getElementById("btn-back-title").onclick = () => { closeModal(); renderTitle(); };
  }

  // --- Combat Engine ---
  function startCombat(enemyId, sourceSlot) {
    const baseEnemy = DATA.enemies[enemyId];
    if (!baseEnemy) { enterExplore(); return; }
    const r = store.run;
    cleanPreEquipped();
    unlockCodexEnemy(enemyId);

    const tier = r.tier || 0;
    const hpMult = tier === 1 ? 1.15 : (tier === 2 ? 1.25 : (tier >= 3 ? 1.35 : 1));
    const atkBonus = tier === 1 ? 1 : (tier === 2 ? 2 : (tier >= 3 ? 3 : 0));
    const chargeBonus = tier === 1 ? 1 : (tier === 2 ? 2 : (tier >= 3 ? 4 : 0));
    const scaledHp = Math.round(baseEnemy.hp * hpMult);
    const initArmor = (baseEnemy.initArmor || 0) + (tier >= 3 && baseEnemy.isBoss ? 10 : 0);

    const preSet = new Set(r.preEquipped || []);
    const equips = [];
    const deckCards = [];
    r.deck.forEach(c => {
      const clone = { uid: c.uid, id: c.id, star: c.star || 1, temp: false };
      if (preSet.has(c.uid) && equips.length < r.equipSlots) {
        equips.push(clone);
      } else {
        deckCards.push(clone);
      }
    });

    combat = {
      id: combatSeq++,
      enemyId: enemyId,
      enemy: baseEnemy,
      enemyAtkBonus: atkBonus,
      enemyChargeBonus: chargeBonus,
      sourceSlot: sourceSlot,
      enemyHp: scaledHp,
      enemyMaxHp: scaledHp,
      enemyArmor: initArmor,
      enemyVuln: 0,
      enemyPoison: 0,
      enemyPhase: 1,
      pendingBossTransform: false,
      intentIndex: 0,
      chargeMax: 0,
      chargeRemain: 0,
      chargeStunned: false,
      substitute: false,
      drawPile: shuffle(deckCards),
      hand: [],
      freshDrawUids: {},
      discardPile: [],
      removedPile: [],
      equips: equips,
      activeCounter: null,
      armor: 0,
      ap: r.maxAp,
      turn: 0,
      battleSkillCd: 0,
      attacksPlayedThisTurn: 0,
      cardsPlayedThisTurn: 0,
      comboDrawUsedThisTurn: false,
      firstArmorUsedThisTurn: false,
      mistDodgeUsed: false,
      taoistWardUsed: false,
      bossBellUsed: false,
      busy: false
    };

    if (baseEnemy.bg) setBg(baseEnemy.bg);
    else if (baseEnemy.isBoss) setBg("bg_03_boss_shrine");
    else if (enemyId === "fox") setBg("bg_06_fox_boudoir");
    playBgm("bgm_combat");
    switchScreen("screen-combat");
    renderCombat();

    if (hasBlessing("xie_shen_qi")) {
      r.hp = Math.max(1, r.hp - 3);
      floatPop("🩸 血契 -3", "#ff7a8a", "player");
    }
    if (hasTalent("t_armor")) {
      combat.armor += 3;
      floatPop("🛡️ 正气 +3", "#9be1ff", "player");
    }
    if (hasBlessing("gudeng_zhaoying")) {
      dealDamageToEnemy(6, true, "孤灯照影");
    }
    if (baseEnemy.introLine) {
      showVoiceLine(baseEnemy.name, baseEnemy.id, "intro", baseEnemy.introLine, "enemy", 3200);
    }
    startPlayerTurn();
  }

  function getCurrentIntent() {
    const list = (combat.enemyPhase === 2 && combat.enemy.phase2Intents)
      ? combat.enemy.phase2Intents
      : combat.enemy.intents;
    const raw = list[combat.intentIndex % list.length];
    const bonus = (combat.enemyAtkBonus || 0) + (combat.enemy.passiveId === "huapi_shell" && combat.enemyArmor > 0 ? 3 : 0);
    const chBonus = combat.enemyChargeBonus || 0;
    if (raw.type === "attack" && bonus > 0) {
      return { type: "attack", value: raw.value + bonus, label: raw.label.replace(/\d+$/, String(raw.value + bonus)) };
    }
    if (raw.type === "charge" && (bonus > 0 || chBonus > 0)) {
      return {
        type: "charge",
        value: raw.value + bonus,
        chargeThreshold: (raw.chargeThreshold || 12) + chBonus,
        label: raw.label.replace(/\d+$/, String(raw.value + bonus))
      };
    }
    if (raw.type === "multi_attack" && bonus > 0) {
      const nv = raw.value + Math.ceil(bonus / 2);
      return { type: "multi_attack", value: nv, hits: raw.hits, label: raw.label.replace(/\d+×/, nv + "×") };
    }
    return raw;
  }

  function syncChargeForCurrentIntent() {
    if (!combat) return;
    const intent = getCurrentIntent();
    if (intent && intent.type === "charge") {
      combat.chargeMax = intent.chargeThreshold || 12;
      combat.chargeRemain = combat.chargeMax;
      combat.chargeStunned = false;
      if (combat.enemy.chargeLine) {
        const speakerName = (combat.enemyPhase === 2 && combat.enemy.namePhase2) ? combat.enemy.namePhase2 : combat.enemy.name;
        showVoiceLine(speakerName, combat.enemy.id, "charge", combat.enemy.chargeLine, "enemy", 2800);
      }
    } else {
      combat.chargeMax = 0;
      combat.chargeRemain = 0;
      combat.chargeStunned = false;
    }
  }

  function triggerChargeBreak(sourceLabel) {
    if (!combat || combat.chargeStunned) return;
    combat.chargeRemain = 0;
    combat.chargeStunned = true;
    playSfx("break");
    const app = document.getElementById("app");
    app.classList.remove("screen-shake");
    void app.offsetWidth;
    app.classList.add("screen-shake");
    spawnRingVfx(document.getElementById("enemy-card-wrap"), "#ffe28a");
    floatPop("💥 破招打断！眩晕", "#ffe28a", "enemy");
    showToast((sourceLabel ? sourceLabel + "破招成功！" : "破招成功！") + "敌方本回合眩晕并陷入 2 层破绽");
    if (combat.enemy.breakLine) {
      const speakerName = (combat.enemyPhase === 2 && combat.enemy.namePhase2) ? combat.enemy.namePhase2 : combat.enemy.name;
      showVoiceLine(speakerName, combat.enemy.id, "break", combat.enemy.breakLine, "enemy", 2600);
    }
    applyEnemyVuln(2);
    if (combat.enemy.passiveId === "wenkui_ink" && combat.enemyHp > 0) {
      combat.enemyHp = Math.max(0, combat.enemyHp - 8);
      floatPop("💥 破招穿刺 -8", "#ffad66", "enemy");
    }
  }

  function drawCards(n) {
    const r = store.run;
    const maxHand = r.maxHand;
    for (let i = 0; i < n; i++) {
      if (combat.hand.length >= maxHand) break;
      if (combat.drawPile.length === 0) {
        if (combat.discardPile.length === 0) break;
        combat.drawPile = shuffle(combat.discardPile);
        combat.discardPile = [];
      }
      const drawn = combat.drawPile.pop();
      combat.hand.push(drawn);
      combat.freshDrawUids[drawn.uid] = true;
    }
  }

  function gainPlayerArmor(amount) {
    let val = amount;
    if (!combat.firstArmorUsedThisTurn && hasBlessing("haoran_buqin")) {
      val = Math.ceil(val * 1.5);
      combat.firstArmorUsedThisTurn = true;
    }
    combat.armor += val;
    playSfx("shield");
    const badge = document.getElementById("combat-armor");
    if (badge) {
      badge.classList.remove("pulse");
      void badge.offsetWidth;
      badge.classList.add("pulse");
      setTimeout(() => badge.classList.remove("pulse"), 220);
      spawnRingVfx(badge, "#8cd8ff");
    }
    floatPop("🛡️ +" + val, "#9be1ff", "player");
  }

  function applyEnemyVuln(n) {
    if (!combat || n <= 0) return;
    combat.enemyVuln += n;
    spawnRingVfx(document.getElementById("enemy-card-wrap"), "#ffaa66");
    floatPop("🎯 破绽 +" + n, "#ffba75", "enemy");
  }

  function applyEnemyPoison(n) {
    if (!combat || n <= 0) return;
    combat.enemyPoison += n;
    spawnRingVfx(document.getElementById("enemy-card-wrap"), "#73e69d");
    floatPop("☠️ 墨毒 +" + n, "#8ff2b2", "enemy");
  }

  function triggerEquipTurnStart() {
    if (!combat || combat.equips.length === 0) return;
    combat.equips.forEach(eq => {
      const def = CARD_MAP[eq.id];
      const sIdx = Math.max(0, Math.min(2, (eq.star || 1) - 1));
      const v = def.values[sIdx];
      const s = def.secondary ? def.secondary[sIdx] : 0;
      if (def.effectKey === "equip_turn_dmg") {
        dealDamageToEnemy(v, false, def.name);
      } else if (def.effectKey === "equip_turn_armor") {
        gainPlayerArmor(v);
      } else if (def.effectKey === "equip_turn_per_equip") {
        dealDamageToEnemy(v * combat.equips.length, false, def.name);
      } else if (def.effectKey === "equip_turn_vuln") {
        applyEnemyVuln(v);
        if (s > 0) gainPlayerArmor(s);
      }
    });
  }

  async function maybeRunBossPhase2() {
    if (!combat || !combat.pendingBossTransform) return;
    const cid = combat.id;
    combat.pendingBossTransform = false;
    combat.busy = true;
    combat.enemyPhase = 2;
    combat.enemyArmor += 10;
    combat.intentIndex = 0;
    syncChargeForCurrentIntent();
    renderCombat();
    await showBossPhase2Cutscene(combat.enemy);
    if (!combat || combat.id !== cid) return;
    combat.busy = false;
    renderCombat();
    floatPop("🛡️ 枯槐护甲 +10", "#a7ddf5", "enemy");
  }

  async function startPlayerTurn() {
    if (!combat) return;
    const cid = combat.id;
    const r = store.run;
    combat.turn++;
    combat.substitute = false;
    syncChargeForCurrentIntent();

    if (combat.turn > 1) {
      const cap = getArmorRetentionCap();
      combat.armor = Math.min(combat.armor, cap);
      if (combat.armor > 0) floatPop("🛡️ 留存 " + combat.armor, "#9be1ff", "player");
    }

    let baseAp = r.maxAp
      + (hasBlessing("canpo_liandeng") ? 1 : 0)
      + (hasBlessing("xie_shen_qi") ? 1 : 0);
    if (combat.enemy.passiveId === "bell_drain" && combat.equips.length === 0) {
      baseAp = Math.max(1, baseAp - 1);
      showToast("赶尸铃客「摄魂铃音」：未装备器物，本回合行动力 -1！");
    }
    combat.ap = baseAp;
    if (combat.battleSkillCd > 0) combat.battleSkillCd--;

    combat.attacksPlayedThisTurn = 0;
    combat.cardsPlayedThisTurn = 0;
    combat.comboDrawUsedThisTurn = false;
    combat.firstArmorUsedThisTurn = false;
    combat.mistDodgeUsed = false;
    combat.taoistWardUsed = false;
    combat.bossBellUsed = false;
    combat.freshDrawUids = {};
    combat.busy = false;

    const times = (combat.turn === 1 && hasBlessing("wenfang_sibao")) ? 2 : 1;
    for (let t = 0; t < times; t++) {
      triggerEquipTurnStart();
      if (checkEnemyDefeated()) return;
      if (combat && combat.pendingBossTransform) {
        await maybeRunBossPhase2();
        if (!combat || combat.id !== cid) return;
      }
    }

    let drawN = r.drawCount;
    if (combat.turn === 1) {
      if (hasTalent("t_draw")) drawN += 1;
      if (hasBlessing("shuji_zhuiyi")) drawN += 2;
    }
    drawCards(drawN);

    // Hidden Boss 九尾赤魅 passive: turn start adds 1 temp 妄念 to hand
    if (combat.enemy.passiveId === "jiuwei_flame") {
      const curseCard = { uid: nextUid(), id: "wangnian", star: 1, temp: true };
      combat.hand.push(curseCard);
      combat.freshDrawUids[curseCard.uid] = true;
      floatPop("🔥 赤魅塞入妄念", "#ff8ab5", "player");
    }

    playSfx("card");
    renderCombat();
  }

  function dealDamageToEnemy(amount, pierce, label, opts) {
    if (!combat || amount <= 0) return;
    let dmg = amount;

    if (combat.enemyVuln > 0 && !(opts && opts.isPoison)) {
      dmg = Math.ceil(dmg * 1.5);
    }

    const pid = combat.enemy.passiveId;
    if (pid === "paper_body") {
      if (pierce || (opts && opts.isPoison)) {
        dmg = dmg * 2;
      } else if (dmg > 6) {
        dmg = 6;
        showToast("纸身畏火：普通伤害单次上限 6（穿刺/墨毒双倍）");
      }
    } else if (pid === "mist_dodge" && !pierce && !(opts && opts.isPoison) && !combat.mistDodgeUsed) {
      combat.mistDodgeUsed = true;
      dmg = Math.max(1, dmg - 3);
      floatPop("妖雾减伤 -3", "#cfd8db", "enemy");
    } else if (pid === "boss_bell" && combat.enemyPhase === 1 && !combat.bossBellUsed && dmg >= 10) {
      combat.bossBellUsed = true;
      dmg = Math.ceil(dmg / 2);
      showToast("无相老僧「金钟不坏」：首记重击伤害减半！");
    }

    const hadArmor = combat.enemyArmor > 0;
    let rem = dmg;
    if (!pierce && combat.enemyArmor > 0) {
      const blocked = Math.min(combat.enemyArmor, rem);
      combat.enemyArmor -= blocked;
      rem -= blocked;
    }
    combat.enemyHp = Math.max(0, combat.enemyHp - rem);

    if (pid === "huapi_shell" && hadArmor && combat.enemyArmor === 0) {
      applyEnemyVuln(2);
      showToast("画皮击破！画皮客陷入 2 层破绽！");
    }
    if (pid === "taoist_ward" && pierce && !combat.taoistWardUsed) {
      combat.taoistWardUsed = true;
      combat.enemyArmor += 4;
      floatPop("道法护体 +4甲", "#a7ddf5", "enemy");
    }
    if (hasBlessing("gui_mo_zhan") && !(opts && opts.isPoison) && dmg > 0 && combat.enemyHp > 0) {
      combat.enemyPoison += 1;
    }

    playSfx(pierce ? "pierce" : "hit");
    spawnSlashVfx(pierce || (opts && opts.isPoison));

    const wrap = document.getElementById("enemy-card-wrap");
    const flash = document.getElementById("enemy-flash");
    if (wrap) { wrap.classList.remove("hit"); void wrap.offsetWidth; wrap.classList.add("hit"); }
    if (flash) { flash.classList.remove("on"); void flash.offsetWidth; flash.classList.add("on"); }
    const icon = (opts && opts.isPoison) ? "☠️ " : (pierce ? "🔥 " : "⚔️ ");
    const col = (opts && opts.isPoison) ? "#8ff2b2" : (pierce ? "#ffad66" : "#ff8573");
    floatPop(icon + "-" + dmg, col, "enemy");

    // Charge / Break damage tick
    if (combat.chargeRemain > 0 && !combat.chargeStunned && dmg > 0 && combat.enemyHp > 0) {
      combat.chargeRemain = Math.max(0, combat.chargeRemain - dmg);
      if (combat.chargeRemain === 0) {
        triggerChargeBreak();
      }
    }

    if (combat.enemy.isBoss && combat.enemy.artPhase2 && combat.enemyPhase === 1 && combat.enemyHp > 0 && combat.enemyHp <= Math.floor(combat.enemyMaxHp / 2)) {
      combat.pendingBossTransform = true;
    }
  }

  function checkEnemyDefeated() {
    if (!combat || combat.enemyHp > 0) return false;
    combat.busy = true;
    const finished = combat;
    combat = null;
    if (finished.sourceSlot >= 0) consumeSlot(finished.sourceSlot);
    if (finished.enemy.defeatLine) {
      const speakerName = (finished.enemyPhase === 2 && finished.enemy.namePhase2) ? finished.enemy.namePhase2 : finished.enemy.name;
      showVoiceLine(speakerName, finished.enemy.id, "defeat", finished.enemy.defeatLine, "enemy", 2400);
    }
    setTimeout(() => onCombatVictory(finished.enemy), 780);
    return true;
  }

  function useBattleSkill() {
    if (!combat || combat.busy || combat.battleSkillCd > 0) return;
    combat.battleSkillCd = DATA.meta.protagonist.battleSkillCd;
    combat.freshDrawUids = {};
    playSfx("counter");
    applyEnemyVuln(2);
    floatPop("🏮 挑灯识破！", "#a6fff0", "player");
    const skillLine = (DATA.meta.protagonist.voiceLines && DATA.meta.protagonist.voiceLines.skillLine) || "「青灯照幽，妖祟破绽尽显！」";
    showVoiceLine(DATA.meta.protagonist.name, "scholar", "skill", skillLine, "player", 2200);
    renderCombat();
  }

  async function playHandCard(handIdx, fromRect) {
    if (!combat || combat.busy) return;
    const cid = combat.id;
    const inst = combat.hand[handIdx];
    if (!inst) return;
    const def = CARD_MAP[inst.id];
    const starIdx = Math.max(0, Math.min(2, (inst.star || 1) - 1));
    const cost = def.cost[starIdx];
    if (combat.ap < cost) {
      showToast("行动力不足");
      return;
    }

    combat.busy = true;
    const apBefore = combat.ap;
    combat.ap -= cost;
    combat.hand.splice(handIdx, 1);
    combat.cardsPlayedThisTurn++;
    combat.freshDrawUids = {};
    if (def.type === "attack") playSfx("card_attack");
    else if (def.type === "special") playSfx("card_spell");
    else if (def.type === "curse") playSfx("curse");
    else if (def.type !== "equip") playSfx("card_action");

    const targetEl = def.type === "equip"
      ? document.getElementById("mid-strip")
      : (def.type === "attack" || def.type === "special")
        ? document.getElementById("enemy-card-wrap")
        : document.getElementById("player-bar");
    if (fromRect && targetEl) spawnCardFly(fromRect, targetEl, def.type);

    if (combat.turn <= 2 && combat.cardsPlayedThisTurn === 1 && hasBlessing("huxian_canxiang")) {
      store.run.hp = Math.min(store.run.maxHp, store.run.hp + 2);
      drawCards(1);
      floatPop("🌸 +2血 抽1", "#93f0ca", "player");
    }

    if (def.type === "action") {
      combat.equips.forEach(eq => {
        const ed = CARD_MAP[eq.id];
        if (ed.effectKey === "equip_action_poison") {
          applyEnemyPoison(ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))]);
        }
      });
    }

    const v = def.values[starIdx];
    const s = def.secondary ? def.secondary[starIdx] : 0;
    const inkBonus = getEquipAtkBonus();
    const cursePenalty = countPaperCurseInHand() * 2;
    const atkMult = (def.type === "attack" && combat.attacksPlayedThisTurn === 2 && hasBlessing("zhusha_fengbi")) ? 2 : 1;
    const calcAtk = base => Math.max(0, (base + inkBonus - cursePenalty)) * atkMult;

    if (def.type === "equip") {
      if (combat.equips.length >= store.run.equipSlots) {
        const replaced = combat.equips.shift();
        combat.discardPile.push(replaced);
        showToast("装备槽已满，替换了「" + CARD_MAP[replaced.id].name + "」");
      }
      combat.equips.push(inst);
      playSfx("equip");
      spawnRingVfx(document.getElementById("mid-strip"), "#e0be7c");
      floatPop("🪶 装备 " + def.name, "#f3d598", "equip");
      combat.busy = false;
      renderCombat();
      return;
    }

    if (def.effectKey === "dmg") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false);
    } else if (def.effectKey === "armor") {
      gainPlayerArmor(v);
    } else if (def.effectKey === "draw_ap") {
      drawCards(v);
      if (s > 0) combat.ap += s;
      spawnRingVfx(document.getElementById("player-bar"), "#e0be7c");
      floatPop("📖 抽" + v + (s > 0 ? " +" + s + "行" : ""), "#ffe7b3", "player");
    } else if (def.effectKey === "armor_draw") {
      gainPlayerArmor(v);
      drawCards(s || 1);
    } else if (def.effectKey === "counter_negate") {
      combat.activeCounter = { kind: "attack", val: v, cap: s || 8 };
      playSfx("counter");
      spawnRingVfx(document.getElementById("player-bar"), "#6ee0b2");
      floatPop("🛡️ 反制(免" + (s || 8) + ")", "#8ef0c9", "player");
    } else if (def.effectKey === "counter_mirror") {
      combat.activeCounter = { kind: "non_attack", val: v };
      playSfx("counter");
      spawnRingVfx(document.getElementById("player-bar"), "#78e0ff");
      floatPop("🪞 照妖反制", "#a6f0ff", "player");
    } else if (def.effectKey === "atk_combo_draw") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false);
      if (combat.attacksPlayedThisTurn >= 2 && !combat.comboDrawUsedThisTurn) {
        combat.comboDrawUsedThisTurn = true;
        drawCards(1);
        floatPop("📖 连击抽1", "#a7e0fa", "player");
      }
    } else if (def.effectKey === "atk_multi") {
      combat.attacksPlayedThisTurn++;
      const hits = s || 2;
      for (let h = 0; h < hits; h++) {
        dealDamageToEnemy(calcAtk(v), false);
        renderCombat();
        if (combat.enemyHp <= 0) break;
        if (h < hits - 1) {
          await wait(180);
          if (!combat || combat.id !== cid) return;
        }
      }
    } else if (def.effectKey === "atk_per_equip") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(Math.max(1, calcAtk(combat.equips.length * v)), false);
    } else if (def.effectKey === "atk_armor_slam") {
      combat.attacksPlayedThisTurn++;
      if (s > 0) gainPlayerArmor(s);
      dealDamageToEnemy(calcAtk(combat.armor * v), false);
    } else if (def.effectKey === "atk_vuln_ap") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false);
      if (combat.enemyVuln > 0) {
        combat.ap += 1;
        floatPop("🏮 破绽返1行", "#ffe7b3", "player");
      }
    } else if (def.effectKey === "atk_poison") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false);
      applyEnemyPoison(s || 4);
    } else if (def.effectKey === "atk_shatter") {
      combat.attacksPlayedThisTurn++;
      if (combat.enemyArmor > 0) {
        const broke = Math.min(combat.enemyArmor, s || 10);
        combat.enemyArmor -= broke;
        floatPop("💥 破甲 -" + broke, "#ffe28a", "enemy");
        if (combat.enemy.passiveId === "huapi_shell" && combat.enemyArmor === 0) {
          applyEnemyVuln(2);
        }
      }
      dealDamageToEnemy(calcAtk(v), true);
    } else if (def.effectKey === "atk_blood_pierce") {
      combat.attacksPlayedThisTurn++;
      store.run.hp = Math.max(1, store.run.hp - (s || 3));
      floatPop("🩸 -" + (s || 3), "#ff7a8a", "player");
      dealDamageToEnemy(calcAtk(v), true);
    } else if (def.effectKey === "atk_gain_armor") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false);
      gainPlayerArmor(v);
    } else if (def.effectKey === "atk_scale_turn") {
      const scaled = (combat.attacksPlayedThisTurn + 1) * v;
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(scaled), false);
    } else if (def.effectKey === "retrigger_equips") {
      spawnRingVfx(document.getElementById("mid-strip"), "#e0be7c");
      for (let t = 0; t < v; t++) {
        triggerEquipTurnStart();
        if (combat.enemyHp <= 0) break;
      }
      if (s > 0) drawCards(s);
    } else if (def.effectKey === "armor_temp_equip") {
      gainPlayerArmor(v);
      const equipPool = DATA.cards.filter(c => c.type === "equip");
      const pick = equipPool[Math.floor(Math.random() * equipPool.length)];
      if (pick) {
        const tc = { uid: nextUid(), id: pick.id, star: 1, temp: true };
        combat.hand.push(tc);
        combat.freshDrawUids[tc.uid] = true;
        showToast("临时生成「" + pick.name + "」");
      }
    } else if (def.effectKey === "double_armor") {
      if (s > 0) gainPlayerArmor(s);
      if (combat.armor > 0) gainPlayerArmor(combat.armor);
      else showToast("当前尚无浩然气可翻倍");
    } else if (def.effectKey === "draw_cleanse") {
      drawCards(v);
      if (s > 0) gainPlayerArmor(s);
      let cleansed = 0;
      for (let i = combat.hand.length - 1; i >= 0 && cleansed < 2; i--) {
        if (CARD_MAP[combat.hand[i].id].type === "curse") {
          combat.removedPile.push(combat.hand.splice(i, 1)[0]);
          cleansed++;
        }
      }
      if (cleansed > 0) {
        playSfx("counter");
        showToast("净化了 " + cleansed + " 张诅咒牌");
        if (combat.enemy.passiveId === "jiuwei_flame" && combat.enemyHp > 0) {
          dealDamageToEnemy(5 * cleansed, true, "净咒反噬");
        }
      }
    } else if (def.effectKey === "apply_vuln_draw") {
      applyEnemyVuln(v);
      drawCards(s || 1);
    } else if (def.effectKey === "exhaust_ap_burst") {
      const totalSpent = apBefore;
      combat.ap = 0;
      for (let k = 0; k < totalSpent; k++) {
        dealDamageToEnemy(v, true);
        drawCards(1);
        renderCombat();
        if (combat.enemyHp <= 0) break;
        if (k < totalSpent - 1) {
          await wait(190);
          if (!combat || combat.id !== cid) return;
        }
      }
    } else if (def.effectKey === "upgrade_hand_temp") {
      const cands = shuffle(combat.hand.filter(c => (c.star || 1) < CARD_MAP[c.id].maxStar)).slice(0, v);
      cands.forEach(c => { c.star = (c.star || 1) + 1; });
      drawCards(1);
      playSfx("levelup");
      floatPop("✨ 升星 " + cands.length + " 张", "#ffe28a", "player");
    } else if (def.effectKey === "trigger_poison") {
      applyEnemyPoison(s || 2);
      for (let t = 0; t < v; t++) {
        if (combat.enemyPoison > 0) {
          dealDamageToEnemy(combat.enemyPoison, true, "墨毒", { isPoison: true });
          renderCombat();
          if (combat.enemyHp <= 0) break;
          if (t < v - 1) { await wait(180); if (!combat || combat.id !== cid) return; }
        }
      }
    } else if (def.effectKey === "pierce_dmg") {
      dealDamageToEnemy(v, true);
    } else if (def.effectKey === "curse_wangnian" || def.effectKey === "curse_paper") {
      playSfx("curse");
      spawnRingVfx(document.getElementById("player-bar"), "#b884eb");
      showToast("已焚毁移除「" + def.name + "」");
      if (combat.enemy.passiveId === "jiuwei_flame" && combat.enemyHp > 0) {
        dealDamageToEnemy(5, true, "焚咒反噬");
      }
    }

    if (def.removeOnPlay || inst.temp) combat.removedPile.push(inst);
    else combat.discardPile.push(inst);

    if (combat && combat.enemyHp > 0) {
      const pid = combat.enemy.passiveId;
      if (pid === "weasel_armor" && combat.cardsPlayedThisTurn % 4 === 0) {
        combat.enemyArmor += 4;
        floatPop("讨封 +4甲", "#a7ddf5", "enemy");
      } else if (pid === "ink_leech" && def.type === "action") {
        combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + 2);
        floatPop("噬墨 +2血", "#8ef0c9", "enemy");
      } else if (pid === "fox_charm" && combat.cardsPlayedThisTurn >= 4) {
        if (combat.armor > 0) combat.armor--;
        else {
          store.run.hp = Math.max(0, store.run.hp - 1);
          triggerPlayerHitVfx();
        }
        floatPop("魅香 -1", "#ff9cd6", "player");
        if (store.run.hp <= 0) { onPlayerDefeated(); return; }
      }
    }

    if (checkEnemyDefeated()) return;
    if (combat.pendingBossTransform) {
      await maybeRunBossPhase2();
      if (!combat || combat.id !== cid) return;
    }
    combat.busy = false;
    renderCombat();
  }

  async function endPlayerTurn() {
    if (!combat || combat.busy) return;
    const cid = combat.id;
    combat.busy = true;
    const r = store.run;

    // Hidden Boss 墨骨文魁 passive: unused AP > 0 grants +6 armor
    if (combat.enemy.passiveId === "wenkui_ink" && combat.ap > 0) {
      combat.enemyArmor += 6;
      floatPop("状元怨墨 +6甲", "#a7ddf5", "enemy");
    }

    let curseDmg = 0;
    combat.hand.forEach(c => { if (c.id === "wangnian") curseDmg += 3; });
    if (curseDmg > 0) {
      r.hp = Math.max(0, r.hp - curseDmg);
      playSfx("curse");
      triggerPlayerHitVfx();
      floatPop("妄念噬心 -" + curseDmg, "#d79eff", "player");
      if (r.hp <= 0) { onPlayerDefeated(); return; }
    }

    while (combat.hand.length > 0) {
      const c = combat.hand.pop();
      if (c.temp) combat.removedPile.push(c);
      else combat.discardPile.push(c);
    }

    renderCombat();
    await wait(260);
    if (!combat || combat.id !== cid) return;
    await executeEnemyTurn();
  }

  async function executeEnemyTurn() {
    if (!combat) return;
    const cid = combat.id;
    const r = store.run;

    if (combat.enemy.isBoss && combat.enemyPhase === 2) {
      combat.enemyArmor += 4;
      combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + 2);
      floatPop("枯槐 +4甲 +2血", "#a7ddf5", "enemy");
      renderCombat();
      await wait(240);
      if (!combat || combat.id !== cid) return;
    }

    if (combat.enemy.passiveId === "bride_curse" && combat.turn % 2 === 0) {
      combat.drawPile.push({ uid: nextUid(), id: "zhaohun_zhiqian", star: 1, temp: true });
      floatPop("冥婚 +1纸钱", "#deb8ff", "player");
    }

    const intent = getCurrentIntent();
    let firstHitUsed = false;

    if (combat.chargeStunned) {
      combat.chargeStunned = false;
      playSfx("card");
      floatPop("💫 破招眩晕，行动取消", "#a8ffe0", "enemy");
      renderCombat();
      await wait(320);
      if (!combat || combat.id !== cid) return;
    } else {
      const intentEl = document.getElementById("enemy-intent");
      if (intentEl) intentEl.classList.add("firing");
      await wait(210);
      if (!combat || combat.id !== cid) return;
      if (intentEl) intentEl.classList.remove("firing");

      const isNonAtk = (intent.type === "armor" || intent.type === "curse" || intent.type === "curse_paper" || intent.type === "heal");
      const isAnyAtk = (intent.type === "attack" || intent.type === "multi_attack" || intent.type === "charge");

      if (isAnyAtk && combat.substitute) {
        combat.substitute = false;
        playSfx("counter");
        spawnRingVfx(document.getElementById("player-bar"), "#ffe8b6");
        floatPop("🎎 替身代劫！完全抵挡", "#ffe8b6", "player");
        renderCombat();
      } else if (isNonAtk && combat.activeCounter && combat.activeCounter.kind === "non_attack") {
        const vulnAmt = combat.activeCounter.val;
        combat.activeCounter = null;
        playSfx("counter");
        spawnCounterBeam();
        floatPop("🪞 照妖破法！", "#a6f0ff", "player");
        applyEnemyVuln(vulnAmt);
        drawCards(1);
        renderCombat();
      } else {
        const triggerEnemyLunge = () => {
          const wrap = document.getElementById("enemy-card-wrap");
          if (wrap) { wrap.classList.remove("lunge"); void wrap.offsetWidth; wrap.classList.add("lunge"); }
        };

        const applyHit = async (rawDmg) => {
          triggerEnemyLunge();
          await wait(140);
          if (!combat || combat.id !== cid) return;

          let dmg = rawDmg;
          if (combat.activeCounter && combat.activeCounter.kind === "attack") {
            const refVal = combat.activeCounter.val;
            const cap = combat.activeCounter.cap || 8;
            combat.activeCounter = null;
            const mitigated = Math.min(dmg, cap);
            dmg = Math.max(0, dmg - mitigated);
            playSfx("counter");
            spawnRingVfx(document.getElementById("player-bar"), "#6ee0b2");
            spawnCounterBeam();
            floatPop(dmg === 0 ? "🛡️ 以礼反击！" : "🛡️ 抵挡 " + mitigated + "！", "#8ef0c9", "player");
            renderCombat();
            await wait(160);
            if (!combat || combat.id !== cid) return;
            dealDamageToEnemy(refVal, false);
            renderCombat();
            if (dmg === 0 || combat.enemyHp <= 0) return;
          }

          if (!firstHitUsed && hasBlessing("qingtong_ling")) {
            dmg = Math.floor(dmg / 2);
            firstHitUsed = true;
          }
          let rem = dmg;
          if (combat.armor > 0) {
            const blk = Math.min(combat.armor, rem);
            combat.armor -= blk;
            rem -= blk;
          }
          if (rem > 0) {
            r.hp = Math.max(0, r.hp - rem);
            playSfx("player_hit");
            triggerPlayerHitVfx();
            floatPop("受到 -" + rem, "#ff6b57", "player");
          } else {
            playSfx("shield");
            spawnRingVfx(document.getElementById("combat-armor"), "#9ce0ff");
            floatPop("浩然气格挡！", "#9ce0ff", "player");
          }
          renderCombat();

          let thorns = 0;
          combat.equips.forEach(eq => {
            const def = CARD_MAP[eq.id];
            if (def.effectKey === "equip_thorns") {
              thorns += def.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
            }
          });
          if (thorns > 0 && dmg > 0 && combat.enemyHp > 0) {
            await wait(150);
            if (!combat || combat.id !== cid) return;
            dealDamageToEnemy(thorns, true);
            renderCombat();
          }
        };

        if (intent.type === "attack" || intent.type === "charge") {
          await applyHit(intent.value);
        } else if (intent.type === "multi_attack") {
          const hits = intent.hits || 2;
          for (let i = 0; i < hits; i++) {
            await applyHit(intent.value);
            if (!combat || combat.id !== cid) return;
            if (r.hp <= 0 || combat.enemyHp <= 0) break;
            if (i < hits - 1) { await wait(280); if (!combat || combat.id !== cid) return; }
          }
        } else if (intent.type === "armor") {
          combat.enemyArmor += intent.value;
          playSfx("shield");
          spawnRingVfx(document.getElementById("enemy-card-wrap"), "#a7ddf5");
          floatPop("敌方护甲 +" + intent.value, "#a7ddf5", "enemy");
          renderCombat();
        } else if (intent.type === "curse" || intent.type === "curse_paper") {
          const cidCard = intent.type === "curse_paper" ? "zhaohun_zhiqian" : "wangnian";
          for (let i = 0; i < intent.value; i++) {
            combat.drawPile.push({ uid: nextUid(), id: cidCard, star: 1, temp: true });
          }
          playSfx("curse");
          spawnRingVfx(document.getElementById("enemy-card-wrap"), "#b884eb");
          floatPop("🌀 " + CARD_MAP[cidCard].name + " +" + intent.value, "#deb8ff", "player");
          renderCombat();
        } else if (intent.type === "heal") {
          combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + intent.value);
          playSfx("shield");
          spawnRingVfx(document.getElementById("enemy-card-wrap"), "#8ef0c9");
          floatPop("敌方回血 +" + intent.value, "#8ef0c9", "enemy");
          renderCombat();
        }
      }
    }

    if (!combat || combat.id !== cid) return;

    if (combat.enemyPoison > 0 && combat.enemyHp > 0) {
      await wait(200);
      if (!combat || combat.id !== cid) return;
      dealDamageToEnemy(combat.enemyPoison, true, "墨毒", { isPoison: true });
      combat.enemyPoison = Math.max(0, combat.enemyPoison - 1);
      renderCombat();
    }

    if (combat.enemyVuln > 0 && !hasBlessing("pozhan_dongcha")) {
      combat.enemyVuln = Math.max(0, combat.enemyVuln - 1);
    }

    if (checkEnemyDefeated()) return;
    if (r.hp <= 0) { onPlayerDefeated(); return; }
    if (combat.pendingBossTransform) {
      await maybeRunBossPhase2();
      if (!combat || combat.id !== cid) return;
    }

    combat.intentIndex++;
    await wait(320);
    if (!combat || combat.id !== cid) return;
    startPlayerTurn();
  }

  // --- Drag-to-Play + Tap-to-Play Hand Interaction ---
  function bindHandInteractions(handEl) {
    const cards = handEl.querySelectorAll("[data-hand-idx]");
    const hintPill = document.getElementById("drag-hint-pill");
    const enemyWrap = document.getElementById("enemy-card-wrap");
    const midStrip = document.getElementById("mid-strip");

    cards.forEach(cardEl => {
      const idx = Number(cardEl.getAttribute("data-hand-idx"));
      let startX = 0, startY = 0, startTime = 0;
      let active = false, dragging = false, longPressed = false, lastDx = 0, lastDy = 0;
      let lpTimer = null;

      const cancelLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
      const clearHighlights = () => {
        if (enemyWrap) enemyWrap.classList.remove("target-glow");
        if (midStrip) midStrip.classList.remove("target-glow-equip");
        hintPill.classList.remove("show");
      };

      const onStart = (cx, cy) => {
        if (!combat || combat.busy) return;
        ensureAudio();
        cancelLp();
        active = true; dragging = false; longPressed = false;
        startX = cx; startY = cy; lastDx = 0; lastDy = 0; startTime = Date.now();
        lpTimer = setTimeout(() => {
          lpTimer = null;
          if (!active || dragging || !combat) return;
          longPressed = true;
          active = false;
          cardEl.classList.remove("dragging", "drag-ready");
          cardEl.style.transform = "";
          clearHighlights();
          const inst = combat.hand[idx];
          if (inst) {
            playSfx("card");
            openCardInspect(inst, { liveCombat: true });
          }
        }, 350);
      };

      const onMove = (cx, cy) => {
        if (!active || !combat || combat.busy) return;
        const dx = cx - startX;
        const dy = cy - startY;
        lastDx = dx; lastDy = dy;
        if (!dragging && Math.hypot(dx, dy) > 10) {
          cancelLp();
          dragging = true;
          cardEl.classList.add("dragging");
        }
        if (!dragging) return;

        const inst = combat.hand[idx];
        const def = inst ? CARD_MAP[inst.id] : null;
        const starIdx = inst ? Math.max(0, Math.min(2, (inst.star || 1) - 1)) : 0;
        const canPlay = def && combat.ap >= def.cost[starIdx];

        const rot = Math.max(-12, Math.min(12, dx * 0.05));
        cardEl.style.transform = "translate(" + dx + "px, " + (dy - 24) + "px) scale(1.1) rotate(" + rot + "deg)";

        if (dy < -60 && canPlay) {
          cardEl.classList.add("drag-ready");
          hintPill.textContent = def.type === "equip" ? "↑ 松手装备器物" : (def.type === "attack" || def.type === "special" ? "↑ 松手攻击妖邪" : "↑ 松手施展");
          hintPill.style.top = Math.max(88, cy - 135) + "px";
          hintPill.classList.add("show");
          if (def.type === "attack" || def.type === "special") {
            if (enemyWrap) enemyWrap.classList.add("target-glow");
          } else if (def.type === "equip") {
            if (midStrip) midStrip.classList.add("target-glow-equip");
          }
        } else {
          cardEl.classList.remove("drag-ready");
          clearHighlights();
        }
      };

      const onEnd = () => {
        cancelLp();
        if (longPressed) { longPressed = false; active = false; return; }
        if (!active) return;
        active = false;
        const elapsed = Date.now() - startTime;
        const moved = Math.hypot(lastDx, lastDy);
        const rect = cardEl.getBoundingClientRect();

        cardEl.classList.remove("dragging", "drag-ready");
        cardEl.style.transform = "";
        clearHighlights();

        if (!combat || combat.busy) return;
        const inst = combat.hand[idx];
        if (!inst) return;
        const def = CARD_MAP[inst.id];
        const starIdx = Math.max(0, Math.min(2, (inst.star || 1) - 1));
        const canPlay = combat.ap >= def.cost[starIdx];

        if ((dragging && lastDy < -60) || (!dragging && moved < 14 && elapsed < 340)) {
          if (!canPlay) {
            cardEl.classList.remove("shake-no");
            void cardEl.offsetWidth;
            cardEl.classList.add("shake-no");
            showToast("行动力不足");
            return;
          }
          playHandCard(idx, rect);
        }
      };

      cardEl.addEventListener("touchstart", e => {
        if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      cardEl.addEventListener("touchmove", e => {
        if (!active || e.touches.length !== 1) return;
        e.preventDefault();
        onMove(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: false });
      cardEl.addEventListener("touchend", () => onEnd());
      cardEl.addEventListener("touchcancel", () => {
        cancelLp();
        active = false; dragging = false; longPressed = false;
        cardEl.classList.remove("dragging", "drag-ready");
        cardEl.style.transform = "";
        clearHighlights();
      });
      cardEl.addEventListener("mousedown", e => {
        onStart(e.clientX, e.clientY);
        const mm = ev => onMove(ev.clientX, ev.clientY);
        const mu = () => {
          window.removeEventListener("mousemove", mm);
          window.removeEventListener("mouseup", mu);
          onEnd();
        };
        window.addEventListener("mousemove", mm);
        window.addEventListener("mouseup", mu);
      });
    });
  }

  function renderCombat() {
    if (!combat) return;
    updateHud("c");
    const e = combat.enemy;
    const isP2 = combat.enemyPhase === 2;
    document.getElementById("enemy-img").src = ASSETS[isP2 && e.artPhase2 ? e.artPhase2 : e.art];
    document.getElementById("enemy-name").textContent = isP2 && e.namePhase2 ? e.namePhase2 : e.name;
    document.getElementById("enemy-card-wrap").className = "enemy-card-wrap" + (e.isHiddenBoss ? " hidden-boss" : (e.isBoss ? " boss" : ""));

    const hpPct = Math.max(0, Math.min(100, Math.round((combat.enemyHp / combat.enemyMaxHp) * 100)));
    document.getElementById("enemy-hp-fill").style.width = hpPct + "%";
    document.getElementById("enemy-hp-txt").textContent = combat.enemyHp + " / " + combat.enemyMaxHp;

    const eArmor = document.getElementById("enemy-armor");
    if (combat.enemyArmor > 0) {
      eArmor.style.display = "inline-block";
      eArmor.textContent = "🛡️ " + combat.enemyArmor;
    } else {
      eArmor.style.display = "none";
    }

    const pName = isP2 && e.passiveP2Name ? e.passiveP2Name : e.passiveName;
    const pDesc = isP2 && e.passiveP2Desc ? e.passiveP2Desc : e.passiveDesc;
    const statusRow = document.getElementById("enemy-status-row");
    let stHtml = "";
    if (pName) stHtml += '<span class="status-chip passive" id="btn-enemy-passive">✦ ' + pName + '</span>';
    if (combat.chargeRemain > 0 && !combat.chargeStunned) {
      stHtml += '<span class="status-chip charge-chip" id="btn-enemy-charge">⚡ 破招还需 ' + combat.chargeRemain + '</span>';
    }
    if (combat.enemyVuln > 0) stHtml += '<span class="status-chip vuln" id="btn-enemy-vuln">🎯 破绽 ' + combat.enemyVuln + '</span>';
    if (combat.enemyPoison > 0) stHtml += '<span class="status-chip poison" id="btn-enemy-poison">☠️ 墨毒 ' + combat.enemyPoison + '</span>';
    statusRow.innerHTML = stHtml;

    const pChip = document.getElementById("btn-enemy-passive");
    if (pChip && pDesc) {
      pChip.onclick = () => openInfoInspect({
        icon: "✦", title: "妖邪特性 · " + pName,
        art: isP2 && e.artPhase2 ? e.artPhase2 : e.art,
        badges: [isP2 && e.namePhase2 ? e.namePhase2 : e.name],
        body: pDesc
      });
    }
    const chChip = document.getElementById("btn-enemy-charge");
    if (chChip) {
      chChip.onclick = () => openInfoInspect({
        icon: "⚡", title: "蓄力破招（剩余 " + combat.chargeRemain + " / " + combat.chargeMax + "）",
        badges: ["打满阈值立刻眩晕", "并施加 2 层破绽"],
        body: GLOSSARY["蓄力"] + "<br><br>" + GLOSSARY["破招"],
        keywords: ["破绽"]
      });
    }
    const vChip = document.getElementById("btn-enemy-vuln");
    if (vChip) {
      vChip.onclick = () => openInfoInspect({
        icon: "🎯", title: "破绽（当前 " + combat.enemyVuln + " 层）",
        badges: ["非毒伤害 +50%", hasBlessing("pozhan_dongcha") ? "洞若观火：不衰减" : "回合末 -1 层"],
        body: GLOSSARY["破绽"]
      });
    }
    const poChip = document.getElementById("btn-enemy-poison");
    if (poChip) {
      poChip.onclick = () => openInfoInspect({
        icon: "☠️", title: "墨毒（当前 " + combat.enemyPoison + " 层）",
        badges: ["敌回合末 -" + combat.enemyPoison + " 穿刺", "结算后 -1 层"],
        body: GLOSSARY["墨毒"], keywords: ["穿刺"]
      });
    }
    document.getElementById("enemy-passive-line").textContent = pDesc || "";

    const intent = getCurrentIntent();
    const intentEl = document.getElementById("enemy-intent");
    const isCurse = intent.type === "curse" || intent.type === "curse_paper";
    const isCharge = intent.type === "charge";
    if (isCharge && combat.chargeStunned) {
      intentEl.textContent = "💫 已破招打断（本回合眩晕）";
      intentEl.className = "enemy-intent stunned";
    } else if (isCharge) {
      intentEl.textContent = "⚡ " + intent.label + "（破招还需 " + combat.chargeRemain + "/" + combat.chargeMax + "）";
      intentEl.className = "enemy-intent charge";
    } else {
      const prefix = intent.type === "armor" ? "🛡️ " : (isCurse ? "🌀 " : (intent.type === "heal" ? "💚 " : "⚔️ "));
      intentEl.textContent = "下回合：" + prefix + intent.label;
      intentEl.className = "enemy-intent" + (intent.type === "armor" ? " def" : (isCurse ? " curse" : ""));
    }
    intentEl.onclick = () => {
      let detail = "";
      let kws = [];
      let icon = "⚔️";
      if (isCharge) {
        icon = combat.chargeStunned ? "💫" : "⚡";
        detail = combat.chargeStunned
          ? "敌方蓄力已被成功破招打断，本回合将眩晕并跳过行动！"
          : "敌方正在蓄力，下回合将释放高达 <strong>" + intent.value + " 点重击</strong>！本回合累计造成 <strong>" + combat.chargeRemain + " 点伤害</strong>（或使用随身符囊「镇魂黄符」）即可破招打断并施加 2 层破绽。";
        kws = ["蓄力", "破招", "破绽"];
      } else if (intent.type === "attack") {
        detail = "敌方下回合将发动攻击，造成 <strong>" + intent.value + " 点伤害</strong>。可预先叠高浩然气、使用「替身纸偶」或埋伏「以礼相待」反制。";
        kws = ["浩然气", "反制", "替身"];
      } else if (intent.type === "multi_attack") {
        detail = "敌方下回合将连续攻击 <strong>" + (intent.hits || 2) + " 次</strong>，每次 <strong>" + intent.value + " 点</strong>（总计 " + (intent.value * (intent.hits || 2)) + " 点）。反制仅抵挡首次命中，而「替身纸偶」可挡下整段连击。";
        kws = ["浩然气", "反制", "替身"];
      } else if (intent.type === "armor") {
        icon = "🛡️";
        detail = "敌方下回合将获得 <strong>" + intent.value + " 点护甲</strong>。可用穿刺伤害绕过，或埋伏「照妖古镜」破法。";
        kws = ["护甲", "穿刺", "反制"];
      } else if (isCurse) {
        icon = "🌀";
        const cname = intent.type === "curse_paper" ? "招魂纸钱" : "妄念";
        detail = "敌方下回合将向你的牌堆塞入 <strong>" + intent.value + " 张「" + cname + "」</strong>。可埋伏「照妖古镜」将其反制！";
        kws = [cname, "反制"];
      } else if (intent.type === "heal") {
        icon = "💚";
        detail = "敌方下回合将回复 <strong>" + intent.value + " 点生命</strong>。可埋伏「照妖古镜」阻止回血并施加破绽。";
        kws = ["反制", "破绽"];
      }
      openInfoInspect({
        icon: icon, title: "敌方意图 · " + intent.label,
        badges: [isP2 && e.namePhase2 ? e.namePhase2 : e.name],
        body: detail, keywords: kws
      });
    };

    const eWrap = document.getElementById("enemy-card-wrap");
    eWrap.onclick = () => {
      const cycle = (isP2 && e.phase2Intents) ? e.phase2Intents : e.intents;
      const curIdx = combat.intentIndex % cycle.length;
      const rows = cycle.map((it, idx) =>
        '<span class="star-tag">' + (idx === curIdx ? "▶ 本回" : "第" + (idx + 1) + "步") + '</span><span>' + it.label + '</span>'
      );
      openInfoInspect({
        icon: e.isHiddenBoss ? "🔥" : (e.isBoss ? "👹" : "👁️"),
        title: isP2 && e.namePhase2 ? e.namePhase2 : e.name,
        art: isP2 && e.artPhase2 ? e.artPhase2 : e.art,
        badges: [
          "生命 " + combat.enemyHp + "/" + combat.enemyMaxHp,
          combat.enemyArmor > 0 ? "护甲 " + combat.enemyArmor : "无护甲",
          e.isHiddenBoss ? "隐藏首领" : (e.isBoss ? (isP2 ? "二阶段" : "一阶段") : (e.isElite ? "精英妖邪" : "妖邪"))
        ],
        body: (pName ? ("<strong>【" + pName + "】</strong>" + pDesc) : "无特殊被动特性。") + (e.lore ? "<br><br><span style='color:#9fb0b6;font-size:11.5px;'>" + e.lore + "</span>" : ""),
        rowsTitle: "意图循环预告",
        rows: rows
      });
    };

    const eqBox = document.getElementById("equip-slots");
    let eqHtml = "";
    for (let i = 0; i < store.run.equipSlots; i++) {
      if (combat.equips[i]) {
        const def = CARD_MAP[combat.equips[i].id];
        eqHtml += '<span class="equip-pill" data-eq-idx="' + i + '">🪶 ' + def.name + (combat.equips[i].star > 1 ? "★".repeat(combat.equips[i].star) : "") + '</span>';
      } else {
        eqHtml += '<span class="equip-empty" data-eq-empty="1">空器物槽</span>';
      }
    }
    eqBox.innerHTML = eqHtml;
    eqBox.querySelectorAll("[data-eq-idx]").forEach(el => {
      el.onclick = () => {
        const eq = combat.equips[Number(el.getAttribute("data-eq-idx"))];
        if (eq) openCardInspect(eq, { liveCombat: true });
      };
    });
    eqBox.querySelectorAll("[data-eq-empty]").forEach(el => {
      el.onclick = () => openInfoInspect({
        icon: "🪶", title: "器物装备槽（" + combat.equips.length + " / " + store.run.equipSlots + "）",
        badges: ["可扩容至 4 格"],
        body: GLOSSARY["器物"]
      });
    });

    const subPill = document.getElementById("sub-pill");
    if (combat.substitute) {
      subPill.style.display = "inline-block";
      subPill.onclick = () => openInfoInspect({
        icon: "🎎", title: "替身纸偶 · 护佑中",
        art: "item_paper_substitute", squareArt: true,
        badges: ["本回合有效"],
        body: GLOSSARY["替身"]
      });
    } else {
      subPill.style.display = "none";
      subPill.onclick = null;
    }

    const cPill = document.getElementById("counter-pill");
    if (combat.activeCounter) {
      cPill.style.display = "inline-block";
      cPill.textContent = combat.activeCounter.kind === "non_attack"
        ? "🪞 照妖 " + combat.activeCounter.val
        : "🛡️ 反制 免" + (combat.activeCounter.cap || 8) + "/反" + combat.activeCounter.val;
      cPill.onclick = () => {
        const isMirror = combat.activeCounter.kind === "non_attack";
        openInfoInspect({
          icon: isMirror ? "🪞" : "🛡️",
          title: isMirror ? "照妖古镜 · 已埋伏" : "以礼相待 · 已埋伏",
          badges: ["反制就绪"],
          body: isMirror
            ? "敌方下回合施展<strong>非攻击意图</strong>（加甲、诅咒、回血）时自动触发：无效化该行动，施加 <strong>" + combat.activeCounter.val + " 层破绽</strong>并抽 1 张牌。"
            : "敌方下回合发动<strong>攻击</strong>时自动触发：抵挡首次攻击最多 <strong>" + (combat.activeCounter.cap || 8) + " 点伤害</strong>，并立刻反击造成 <strong>" + combat.activeCounter.val + " 点伤害</strong>。",
          keywords: isMirror ? ["反制", "破绽"] : ["反制"]
        });
      };
    } else {
      cPill.style.display = "none";
      cPill.onclick = null;
    }

    // Combat Pouch Bar
    const pouchSlots = document.getElementById("pouch-slots");
    const rPouch = store.run.pouch || [];
    let pHtml = "";
    for (let i = 0; i < POUCH_MAX; i++) {
      const pid = rPouch[i];
      const it = pid ? CONSUMABLE_MAP[pid] : null;
      if (it) {
        pHtml += '<span class="pouch-pill" data-combat-pouch="' + i + '"><img src="' + (ASSETS[it.art] || "") + '" alt="' + it.name + '" />' + it.name + '</span>';
      } else {
        pHtml += '<span class="pouch-pill empty" data-pouch-empty="1">空符位</span>';
      }
    }
    pouchSlots.innerHTML = pHtml;
    pouchSlots.querySelectorAll("[data-combat-pouch]").forEach(el => {
      const pIdx = Number(el.getAttribute("data-combat-pouch"));
      el.onclick = () => openConsumableUseInspect(pIdx);
      bindLongPress(el, () => openConsumableUseInspect(pIdx));
    });
    pouchSlots.querySelectorAll("[data-pouch-empty]").forEach(el => {
      el.onclick = () => openInfoInspect({
        icon: "🧧", title: "随身符囊（" + rPouch.length + " / " + POUCH_MAX + "）",
        badges: ["0 行动力消耗品"],
        body: GLOSSARY["符囊"]
      });
    });

    const maxAp = store.run.maxAp + (hasBlessing("canpo_liandeng") ? 1 : 0) + (hasBlessing("xie_shen_qi") ? 1 : 0);
    const apEl = document.getElementById("combat-ap");
    apEl.textContent = "🏮 " + combat.ap + "/" + maxAp;
    apEl.onclick = () => openInfoInspect({
      icon: "🏮", title: "行动力（" + combat.ap + " / " + maxAp + "）",
      badges: ["基础上限 " + store.run.maxAp],
      body: GLOSSARY["行动力"] + (combat.enemy.passiveId === "bell_drain" && combat.equips.length === 0 ? "<br><br>⚠️ 当前受「摄魂铃音」影响：未装备器物时回合初行动力 -1。" : "")
    });

    const armEl = document.getElementById("combat-armor");
    armEl.textContent = "🛡️ " + combat.armor;
    armEl.onclick = () => {
      const cap = getArmorRetentionCap();
      openInfoInspect({
        icon: "🛡️", title: "浩然气 / 护甲（当前 " + combat.armor + "）",
        badges: [cap > 0 ? "下回合最多留存 " + cap + " 点" : "下回合初清空"],
        body: GLOSSARY["浩然气"]
      });
    };

    document.getElementById("btn-draw-pile").textContent = "抽 " + combat.drawPile.length;
    document.getElementById("btn-discard-pile").textContent = "弃 " + combat.discardPile.length;

    const bsBtn = document.getElementById("btn-battle-skill");
    if (combat.battleSkillCd <= 0) {
      bsBtn.disabled = combat.busy;
      bsBtn.classList.add("ready");
      bsBtn.textContent = "🏮 挑灯";
    } else {
      bsBtn.disabled = true;
      bsBtn.classList.remove("ready");
      bsBtn.textContent = "🏮 " + combat.battleSkillCd + "回";
    }
    document.getElementById("btn-end-turn").disabled = combat.busy;

    const handEl = document.getElementById("hand-zone");
    const count = combat.hand.length;
    const availW = Math.min(window.innerWidth - 16, 420);
    let cardW = 110;
    let overlap = 6;
    handEl.classList.remove("compact-4", "compact-5");
    if (count <= 3) {
      cardW = Math.min(112, Math.floor((availW - 14) / 3));
      overlap = 7;
    } else if (count === 4) {
      cardW = Math.floor((availW - 12) / 4);
      overlap = 4;
      handEl.classList.add("compact-4");
    } else if (count === 5) {
      cardW = Math.floor((availW + 16) / 5);
      overlap = -4;
      handEl.classList.add("compact-5");
    } else {
      cardW = Math.floor((availW + (count - 1) * 10) / count);
      overlap = -10;
      handEl.classList.add("compact-5");
    }
    handEl.style.setProperty("--hand-card-w", cardW + "px");
    handEl.style.setProperty("--hand-overlap", overlap + "px");

    const mid = (count - 1) / 2;
    handEl.innerHTML = combat.hand.map((inst, idx) => {
      const def = CARD_MAP[inst.id];
      const cost = def.cost[Math.max(0, Math.min(2, (inst.star || 1) - 1))];
      const offset = idx - mid;
      const rot = count <= 1 ? 0 : (offset * (count >= 5 ? 2.1 : 1.6)).toFixed(1);
      const liftY = count <= 2 ? 0 : Math.round(Math.abs(offset) * (count >= 5 ? 3.2 : 2.2));
      const isFresh = !!combat.freshDrawUids[inst.uid];
      return renderCardHtml(inst, {
        liveCombat: true,
        unplayable: combat.ap < cost || combat.busy,
        extraCls: isFresh ? "draw-in" : "",
        styleAttr: "--fan-rot:" + rot + "deg;--fan-y:" + liftY + "px;z-index:" + (idx + 2) + (isFresh ? ";animation-delay:" + (idx * 0.04) + "s" : ""),
        dataAttr: 'data-hand-idx="' + idx + '"'
      });
    }).join("");

    bindHandInteractions(handEl);
  }

  function onCombatVictory(enemy) {
    const r = store.run;
    r.coins += enemy.coins;
    r.xp += enemy.xp;
    if (r.skillCd > 0) r.skillCd--;
    if (hasBlessing("gu_shu_hui_chun")) {
      r.hp = Math.min(r.maxHp, r.hp + 6);
    }
    // Elites drop a random consumable into the pouch
    if (enemy.isElite) {
      const drop = randomConsumableDef();
      if (drop) addConsumableToPouch(drop.id);
    }
    playSfx("gong");

    const xpTable = DATA.meta.protagonist.xpTable;
    const nextNeed = xpTable[r.level] || 999;
    const leveledUp = r.xp >= nextNeed;
    if (leveledUp) {
      r.level++;
      r.maxHp += 4;
      r.hp = Math.min(r.maxHp, r.hp + 4);
    }
    persistState();

    const showCardReward = () => {
      if (enemy.isBoss) {
        enterExplore();
      } else {
        openCardPickModal(
          "战斗胜利 · 获 💰" + enemy.coins + " 经验+" + enemy.xp,
          enemy.defeatLine + " 从下列儒生牌中择一收入牌库：",
          false,
          () => enterExplore()
        );
      }
    };

    const afterLevel = () => {
      // Alignment-gated hidden dungeon after defeating 无相老僧
      if (enemy.id === "monk_boss") {
        if (r.renxin >= 5 && r.renxin >= r.zhinian) {
          openStoryEvent("evt_secret_gate_mercy");
        } else if (r.zhinian >= 4 && r.zhinian > r.renxin) {
          openStoryEvent("evt_secret_gate_demon");
        } else {
          openStoryEvent("evt_chapter1_ending");
        }
        return;
      }
      if (enemy.postBattleEventId) {
        if (enemy.isBoss) openStoryEvent(enemy.postBattleEventId);
        else openStoryEvent(enemy.postBattleEventId, showCardReward);
      } else {
        showCardReward();
      }
    };

    if (leveledUp) openLevelUpModal(afterLevel);
    else afterLevel();
  }

  function openLevelUpModal(onDone) {
    const r = store.run;
    playSfx("levelup");
    const pool = DATA.levelUpChoices.filter(c => !(c.id === "equip_slot" && r.equipSlots >= 4));
    const picks = shuffle(pool).slice(0, 3);
    openModal(
      '<h3 class="modal-title">✨ 境界提升 · Lv.' + r.level + '</h3>' +
      '<p class="modal-sub">最大生命 +4 并回复 4 点生命！请择一项永久成长：</p>' +
      '<div class="choice-list">' +
        picks.map((p, i) =>
          '<button class="choice-btn" data-lv-pick="' + i + '">' +
            '<div class="choice-head">' + p.icon + ' ' + p.title + '</div>' +
            '<div class="choice-hint">' + p.desc + '</div>' +
          '</button>'
        ).join("") +
      '</div>'
    );
    document.querySelectorAll("[data-lv-pick]").forEach(btn => {
      btn.onclick = () => {
        const ch = picks[Number(btn.getAttribute("data-lv-pick"))];
        if (ch.id === "equip_slot") r.equipSlots = Math.min(4, r.equipSlots + 1);
        else if (ch.id === "max_ap") r.maxAp += 1;
        else if (ch.id === "draw_plus") r.drawCount += 1;
        else if (ch.id === "max_hp") { r.maxHp += 6; r.hp = Math.min(r.maxHp, r.hp + 6); }
        persistState();
        playSfx("shield");
        showToast("已习得「" + ch.title + "」");
        closeModal();
        onDone();
      };
    });
  }

  function onPlayerDefeated() {
    const r = store.run;
    const consolSparks = r.pagesCleared >= 16 ? 2 : (r.pagesCleared >= 7 ? 1 : 0);
    if (consolSparks > 0) store.meta.sparks = (store.meta.sparks || 0) + consolSparks;
    combat = null;
    r.active = false;
    persistState();
    playSfx("gong");
    openModal(
      '<h3 class="modal-title">青灯熄灭 · 考途折戟</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.bg_05_back_courtyard + '" alt="兰若古刹" />' +
      '<div class="dialogue-text">冷雨漫过青石阶，手中的残灯终究没能撑到天明。' +
        (consolSparks > 0 ? '<br><br>本次前行收获 <strong>✦ ' + consolSparks + ' 点青灯星火</strong>，可于主界面点亮天赋再战！' : '') +
      '</div>' +
      '<button class="btn btn-primary" id="btn-retry-run">重燃青灯（再启一局）</button>' +
      '<button class="btn btn-ghost" id="btn-defeat-home">返回主界面</button>'
    );
    document.getElementById("btn-retry-run").onclick = () => { closeModal(); startNewRun(); };
    document.getElementById("btn-defeat-home").onclick = () => { closeModal(); renderTitle(); };
  }

  // --- Talents, Deck & Illustrated 《兰若志异录》 Codex ---
  function openTalentsModal() {
    const renderT = () => {
      const rem = availSparks();
      openModal(
        '<h3 class="modal-title">✦ 青灯天赋 · 可用星火 ' + rem + ' / ' + (store.meta.sparks || 0) + '</h3>' +
        '<p class="modal-sub">推进关卡或通关可获星火，天赋对所有新局永久生效，可随时免费重置。</p>' +
        DATA.talents.map(t => {
          const on = hasTalent(t.id);
          return (
            '<div class="talent-row' + (on ? ' active' : '') + '">' +
              '<div class="shop-info"><div class="n">' + t.icon + ' ' + t.name + '（消耗 ' + t.cost + '✦）</div>' +
              '<div class="d">' + t.desc + '</div></div>' +
              '<button class="btn btn-sm ' + (on ? 'btn-ghost' : 'btn-primary') + '" data-toggle-talent="' + t.id + '"' + (!on && rem < t.cost ? ' disabled' : '') + '>' +
                (on ? '已点亮' : '点亮') +
              '</button>' +
            '</div>'
          );
        }).join("") +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<button class="btn btn-ghost" id="btn-reset-talents">重置天赋</button>' +
          '<button class="btn btn-primary" id="btn-close-talents">完成</button>' +
        '</div>'
      );
      document.querySelectorAll("[data-toggle-talent]").forEach(btn => {
        btn.onclick = () => {
          const id = btn.getAttribute("data-toggle-talent");
          if (hasTalent(id)) {
            delete store.meta.talents[id];
            playSfx("card");
          } else if (availSparks() >= TALENT_MAP[id].cost) {
            store.meta.talents[id] = true;
            playSfx("levelup");
          }
          persistState();
          renderT();
        };
      });
      document.getElementById("btn-reset-talents").onclick = () => {
        store.meta.talents = {};
        persistState();
        playSfx("card");
        renderT();
      };
      document.getElementById("btn-close-talents").onclick = () => { closeModal(); renderTitle(); };
    };
    renderT();
  }

  function openDeckModal() {
    const r = store.run;
    if (!r) return;
    cleanPreEquipped();
    openModal(
      '<h3 class="modal-title">当前牌库（共 ' + r.deck.length + ' 张）</h3>' +
      '<p class="modal-sub">器物槽 ' + r.equipSlots + ' 格（已预装 ' + r.preEquipped.length + '） · 符囊 ' + (r.pouch ? r.pouch.length : 0) + '/' + POUCH_MAX + ' · 抽 ' + r.drawCount + ' · 行动力 ' + r.maxAp + '</p>' +
      '<div class="deck-grid">' +
        r.deck.map((inst, i) => renderCardHtml(inst, {
          preEquipped: r.preEquipped.indexOf(inst.uid) >= 0,
          dataAttr: 'data-deck-idx="' + i + '"'
        })).join("") +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-close-deck">关闭</button>'
    );
    document.querySelectorAll("[data-deck-idx]").forEach(el => {
      el.onclick = () => {
        const inst = r.deck[Number(el.getAttribute("data-deck-idx"))];
        if (inst) openCardInspect(inst, { liveCombat: false });
      };
    });
    document.getElementById("btn-close-deck").onclick = closeModal;
  }

  function openCodexModal(initialTab) {
    let tab = initialTab || "enemies";
    const enemyList = Object.keys(DATA.enemies).map(k => DATA.enemies[k]);
    const sceneList = (DATA.codex && DATA.codex.scenes) || [];
    const nodeList = (DATA.codex && DATA.codex.nodes) || [];
    const endingList = (DATA.codex && DATA.codex.endings) || [];
    const itemList = DATA.consumables || [];

    const renderCodex = () => {
      const artProg = countUnlockedArtworks();
      let bodyHtml = "";

      if (tab === "enemies") {
        const unlE = enemyList.filter(e => !!(store.meta.unlockedEnemies && store.meta.unlockedEnemies[e.id])).length;
        bodyHtml =
          '<p class="modal-sub">已遭遇妖邪 ' + unlE + ' / ' + enemyList.length + '（点击已解锁立绘可全屏鉴赏志异传记）</p>' +
          '<div class="codex-grid-3">' +
            enemyList.map((e, i) => {
              const ok = !!(store.meta.unlockedEnemies && store.meta.unlockedEnemies[e.id]);
              return (
                '<div class="codex-tile' + (ok ? '' : ' locked') + '" data-cx-enemy="' + i + '">' +
                  '<img src="' + (ASSETS[e.art] || "") + '" alt="' + (ok ? e.name : "未知妖邪") + '" />' +
                  (ok ? '' : '<div class="codex-lock-mark">🔒</div>') +
                  '<div class="codex-tile-cap">' +
                    '<div class="codex-tile-name">' + (ok ? e.name : (e.isHiddenBoss ? "隐藏首领" : "？？？")) + '</div>' +
                    '<div class="codex-tile-sub">' + (ok ? e.title : "尚未遭遇") + '</div>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>';
      } else if (tab === "scenes") {
        const unlS = sceneList.filter(s => !!(store.meta.unlockedScenes && store.meta.unlockedScenes[s.id])).length;
        bodyHtml =
          '<p class="modal-sub">已踏足山川绘卷 ' + unlS + ' / ' + sceneList.length + '（点击可全屏赏画）</p>' +
          '<div class="codex-grid-2">' +
            sceneList.map((sc, i) => {
              const ok = !!(store.meta.unlockedScenes && store.meta.unlockedScenes[sc.id]);
              return (
                '<div class="codex-tile scene' + (ok ? '' : ' locked') + '" data-cx-scene="' + i + '">' +
                  '<img src="' + (ASSETS[sc.id] || "") + '" alt="' + (ok ? sc.name : "未知场景") + '" />' +
                  (ok ? '' : '<div class="codex-lock-mark">🔒</div>') +
                  '<div class="codex-tile-cap">' +
                    '<div class="codex-tile-name">' + (ok ? sc.name : "未踏之境") + '</div>' +
                    '<div class="codex-tile-sub">' + (ok ? "点击赏画" : "探索解锁") + '</div>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>';
      } else if (tab === "items") {
        const unlCards = Object.keys(store.meta.unlockedCards || {}).length;
        const unlItems = itemList.filter(it => !!(store.meta.unlockedItems && store.meta.unlockedItems[it.id])).length;
        const unlNodes = nodeList.filter(nd => !!(store.meta.unlockedNodes && store.meta.unlockedNodes[nd.id])).length;
        bodyHtml =
          '<div class="codex-sec-hdr">🧧 随身符囊（' + unlItems + ' / ' + itemList.length + '）</div>' +
          '<div class="codex-grid-2">' +
            itemList.map((it, i) => {
              const ok = !!(store.meta.unlockedItems && store.meta.unlockedItems[it.id]);
              return (
                '<div class="codex-tile square' + (ok ? '' : ' locked') + '" data-cx-item="' + i + '">' +
                  '<img src="' + (ASSETS[it.art] || "") + '" alt="' + (ok ? it.name : "未知符物") + '" />' +
                  (ok ? '' : '<div class="codex-lock-mark">🔒</div>') +
                  '<div class="codex-tile-cap">' +
                    '<div class="codex-tile-name">' + (ok ? it.name : "？？？") + '</div>' +
                    '<div class="codex-tile-sub">' + (ok ? it.tag : "未获得") + '</div>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>' +
          '<div class="codex-sec-hdr">🏮 古刹奇遇节点（' + unlNodes + ' / ' + nodeList.length + '）</div>' +
          '<div class="codex-grid-2">' +
            nodeList.map((nd, i) => {
              const ok = !!(store.meta.unlockedNodes && store.meta.unlockedNodes[nd.id]);
              return (
                '<div class="codex-tile' + (ok ? '' : ' locked') + '" data-cx-node="' + i + '">' +
                  '<img src="' + (ASSETS[nd.id] || "") + '" alt="' + (ok ? nd.name : "未知节点") + '" />' +
                  (ok ? '' : '<div class="codex-lock-mark">🔒</div>') +
                  '<div class="codex-tile-cap">' +
                    '<div class="codex-tile-name">' + (ok ? nd.name : "？？？") + '</div>' +
                    '<div class="codex-tile-sub">' + (ok ? "点击鉴赏" : "尚未造访") + '</div>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>' +
          '<div class="codex-sec-hdr">📜 儒生牌卷（' + unlCards + ' / ' + DATA.cards.length + '）</div>' +
          '<div class="codex-grid-3">' +
            DATA.cards.map((c, i) => {
              const ok = !!(store.meta.unlockedCards && store.meta.unlockedCards[c.id]);
              return (
                '<div class="codex-tile square' + (ok ? '' : ' locked') + '" data-cx-card="' + i + '">' +
                  '<img src="' + (ASSETS[c.art] || "") + '" alt="' + (ok ? c.name : "未知卡牌") + '" />' +
                  (ok ? '' : '<div class="codex-lock-mark">🔒</div>') +
                  '<div class="codex-tile-cap">' +
                    '<div class="codex-tile-name">' + (ok ? c.name : "？？？") + '</div>' +
                    '<div class="codex-tile-sub">' + (ok ? TYPE_LABELS[c.type] : "未收入") + '</div>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>';
      } else {
        const choiceCount = Object.keys(store.meta.rememberedChoices || {}).length;
        bodyHtml =
          '<div class="dialogue-text">' +
            '通关次数：<strong>' + store.meta.runsCompleted + '</strong> · 累计星火：<strong>✦ ' + (store.meta.sparks || 0) + '</strong><br>' +
            '绘卷收藏进度：<strong>' + artProg.count + ' / ' + artProg.total + '</strong> · 已探明因果：<strong>' + choiceCount + ' 项</strong>' +
          '</div>' +
          endingList.map((ed, i) => {
            const ok = store.meta.unlockedEndings.indexOf(ed.id) >= 0;
            return (
              '<div class="ending-card' + (ok ? '' : ' locked') + '" data-cx-ending="' + i + '">' +
                '<img src="' + (ASSETS[ed.art] || "") + '" alt="' + ed.name + '" />' +
                '<div class="shop-info">' +
                  '<div class="n">' + (ok ? "✨ " + ed.name : "🔒 " + ed.name) + '</div>' +
                  '<div class="d">' + ed.condition + '</div>' +
                '</div>' +
              '</div>'
            );
          }).join("");
      }

      openModal(
        '<h3 class="modal-title">📖 兰若志异录 · 收藏 ' + artProg.count + '/' + artProg.total + '</h3>' +
        '<div class="codex-tabs">' +
          '<button class="codex-tab' + (tab === "enemies" ? " active" : "") + '" data-cx-tab="enemies">妖邪志</button>' +
          '<button class="codex-tab' + (tab === "scenes" ? " active" : "") + '" data-cx-tab="scenes">山川卷</button>' +
          '<button class="codex-tab' + (tab === "items" ? " active" : "") + '" data-cx-tab="items">奇物篇</button>' +
          '<button class="codex-tab' + (tab === "endings" ? " active" : "") + '" data-cx-tab="endings">结局录</button>' +
        '</div>' +
        bodyHtml +
        '<button class="btn btn-ghost" id="btn-close-codex">合上志异录</button>'
      );

      document.querySelectorAll("[data-cx-tab]").forEach(btn => {
        btn.onclick = () => {
          tab = btn.getAttribute("data-cx-tab");
          playSfx("card");
          renderCodex();
        };
      });
      document.querySelectorAll("[data-cx-enemy]").forEach(el => {
        el.onclick = () => {
          const e = enemyList[Number(el.getAttribute("data-cx-enemy"))];
          if (!e || !(store.meta.unlockedEnemies && store.meta.unlockedEnemies[e.id])) {
            showToast(e && e.isHiddenBoss ? "需在击败无相老僧后达成仁心/执念条件解锁地宫" : "尚未遭遇该妖邪");
            return;
          }
          openLightbox({
            art: e.art,
            altArt: e.artPhase2 || null,
            title: e.name,
            altTitle: e.namePhase2 || null,
            sub: e.title + " · 生命 " + e.hp + (e.passiveName ? " · 【" + e.passiveName + "】" : ""),
            altSub: e.passiveP2Name ? ("二阶段 · 【" + e.passiveP2Name + "】" + (e.passiveP2Desc || "")) : "",
            lore: (e.lore || "") + (e.passiveDesc ? "<br><br><strong>特性：</strong>" + e.passiveDesc : "")
          });
        };
      });
      document.querySelectorAll("[data-cx-scene]").forEach(el => {
        el.onclick = () => {
          const sc = sceneList[Number(el.getAttribute("data-cx-scene"))];
          if (!sc || !(store.meta.unlockedScenes && store.meta.unlockedScenes[sc.id])) {
            showToast("推进探索或达成真结局后解锁此绘卷");
            return;
          }
          openLightbox({ art: sc.id, title: sc.name, sub: "山川绘卷", lore: sc.desc });
        };
      });
      document.querySelectorAll("[data-cx-item]").forEach(el => {
        el.onclick = () => {
          const it = itemList[Number(el.getAttribute("data-cx-item"))];
          if (!it || !(store.meta.unlockedItems && store.meta.unlockedItems[it.id])) {
            showToast("尚未获得该随身符物");
            return;
          }
          openLightbox({ art: it.art, title: it.name, sub: "随身符囊 · " + it.tag, lore: it.desc + "<br><br>" + it.lore });
        };
      });
      document.querySelectorAll("[data-cx-node]").forEach(el => {
        el.onclick = () => {
          const nd = nodeList[Number(el.getAttribute("data-cx-node"))];
          if (!nd || !(store.meta.unlockedNodes && store.meta.unlockedNodes[nd.id])) {
            showToast("造访该古刹节点后解锁");
            return;
          }
          openLightbox({ art: nd.id, title: nd.name, sub: "古刹奇遇节点", lore: nd.desc });
        };
      });
      document.querySelectorAll("[data-cx-card]").forEach(el => {
        el.onclick = () => {
          const c = DATA.cards[Number(el.getAttribute("data-cx-card"))];
          if (!c || !(store.meta.unlockedCards && store.meta.unlockedCards[c.id])) {
            showToast("在局内获得该卡牌后解锁");
            return;
          }
          openCardInspect({ id: c.id, star: 1 }, { liveCombat: false });
        };
      });
      document.querySelectorAll("[data-cx-ending]").forEach(el => {
        el.onclick = () => {
          const ed = endingList[Number(el.getAttribute("data-cx-ending"))];
          if (!ed || store.meta.unlockedEndings.indexOf(ed.id) < 0) return;
          openLightbox({ art: ed.art, title: ed.name, sub: "已达成结局绘卷", lore: "达成条件：" + ed.condition });
        };
      });
      document.getElementById("btn-close-codex").onclick = closeModal;
    };
    renderCodex();
  }

  // --- Title Screen ---
  function renderTitle() {
    setBg("bg_01_temple_gate");
    syncSoundButtons();
    playBgm("bgm_explore_early");
    document.getElementById("title-hero-img").src = ASSETS.char_scholar;
    const contBtn = document.getElementById("btn-continue");
    contBtn.style.display = (store.run && store.run.active) ? "block" : "none";
    document.getElementById("btn-talents").textContent = "✦ 天赋 (" + availSparks() + "星火)";
    const artProg = countUnlockedArtworks();
    document.getElementById("btn-codex").textContent = "📖 志异录 (" + artProg.count + "/" + artProg.total + ")";

    const maxUnlocked = Math.min(3, (store.meta.maxClearedTier ?? -1) + 1);
    if ((store.meta.selectedTier || 0) > maxUnlocked) store.meta.selectedTier = 0;

    const pillsEl = document.getElementById("tier-pills");
    pillsEl.innerHTML = DATA.nightmares.map(n => {
      const locked = n.tier > maxUnlocked;
      const active = (store.meta.selectedTier || 0) === n.tier;
      return '<div class="tier-pill' + (active ? ' active' : '') + (locked ? ' locked' : '') + '" data-tier="' + n.tier + '">' +
        (locked ? '🔒 ' : '') + (n.tier === 0 ? '常世' : '劫数' + n.tier) +
      '</div>';
    }).join("");
    document.getElementById("tier-desc").textContent = DATA.nightmares[store.meta.selectedTier || 0].desc;

    pillsEl.querySelectorAll("[data-tier]").forEach(el => {
      el.onclick = () => {
        const t = Number(el.getAttribute("data-tier"));
        if (t > maxUnlocked) { showToast("通关上一劫数即可解锁"); return; }
        store.meta.selectedTier = t;
        persistState();
        playSfx("ui_click");
        renderTitle();
      };
    });

    switchScreen("screen-title");
  }

  // --- Subtle Rain Canvas ---
  function initRainCanvas() {
    const canvas = document.getElementById("rain-canvas");
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0;
    const drops = [];
    function resize() { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; }
    window.addEventListener("resize", resize);
    resize();
    for (let i = 0; i < 42; i++) {
      drops.push({ x: Math.random() * w, y: Math.random() * h, l: 10 + Math.random() * 14, v: 4 + Math.random() * 5 });
    }
    function tick() {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(186, 208, 218, 0.32)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 2, d.y + d.l);
        d.y += d.v; d.x -= 0.7;
        if (d.y > h) { d.y = -d.l; d.x = Math.random() * (w + 40); }
      }
      ctx.stroke();
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // --- Wire Events ---
  document.getElementById("btn-continue").onclick = () => { playSfx("ui_click"); enterExplore(); };
  document.getElementById("btn-new-run").onclick = () => { playSfx("ui_click"); startNewRun(); };
  document.getElementById("btn-talents").onclick = () => { playSfx("ui_click"); openTalentsModal(); };
  document.getElementById("btn-codex").onclick = () => { playSfx("ui_click"); openCodexModal("enemies"); };
  document.getElementById("btn-deck-e").onclick = () => { playSfx("ui_click"); openDeckModal(); };
  document.getElementById("btn-deck-c").onclick = () => { playSfx("ui_click"); openDeckModal(); };
  document.getElementById("btn-pre-equip").onclick = () => { playSfx("ui_click"); openPreEquipModal(); };
  document.getElementById("btn-pouch-e").onclick = () => { playSfx("ui_click"); openPouchModal(); };
  document.getElementById("btn-home-e").onclick = () => { playSfx("ui_click"); persistState(); renderTitle(); };
  document.getElementById("btn-draw-pile").onclick = () => { playSfx("ui_click"); openPileModal("draw"); };
  document.getElementById("btn-discard-pile").onclick = () => { playSfx("ui_click"); openPileModal("discard"); };
  document.getElementById("btn-battle-skill").onclick = () => useBattleSkill();
  bindLongPress(document.getElementById("btn-battle-skill"), () => openInfoInspect({
    icon: "🏮", title: "战斗主动技 · 挑灯",
    badges: [combat && combat.battleSkillCd > 0 ? "冷却剩余 " + combat.battleSkillCd + " 回合" : "已就绪", "冷却 3 回合"],
    body: GLOSSARY["挑灯"],
    keywords: ["破绽"]
  }));
  bindLongPress(document.getElementById("btn-skill"), () => openInfoInspect({
    icon: "📖", title: "探索技能 · 温故知新",
    badges: [store.run && store.run.skillCd > 0 ? "还需 " + store.run.skillCd + " 场战斗" : "已就绪", "每 3 战充能"],
    body: "充能完成后可从 3 张随机儒生卡牌中择一加入牌库，助你更快凑齐流派核心。"
  }));
  bindLongPress(document.getElementById("btn-pre-equip"), () => openInfoInspect({
    icon: "🪶", title: "书箧预装器物",
    badges: ["当前上限 " + (store.run ? store.run.equipSlots : 2) + " 格"],
    body: "可提前挑选牌库中的器物牌穿戴在身，每场战斗第 1 回合自动装备生效，无需消耗手牌与行动力。",
    keywords: ["器物"]
  }));
  bindLongPress(document.getElementById("btn-pouch-e"), () => openInfoInspect({
    icon: "🧧", title: "随身符囊",
    badges: ["上限 " + POUCH_MAX + " 格", "战斗中 0 耗施展"],
    body: GLOSSARY["符囊"]
  }));
  document.getElementById("btn-end-turn").onclick = () => { playSfx("ui_click"); endPlayerTurn(); };
  document.getElementById("btn-skill").onclick = () => {
    const r = store.run;
    if (!r || r.skillCd > 0) return;
    r.skillCd = DATA.meta.protagonist.skillCooldown;
    persistState();
    openCardPickModal("温故知新", "你翻阅随身书卷，顿悟新法，择一加入牌库：", false, () => enterExplore());
  };
  ["t", "e", "c"].forEach(s => {
    const btn = document.getElementById("btn-sound-" + s);
    if (!btn) return;
    btn.onclick = () => {
      store.soundOn = !store.soundOn;
      ensureAudio();
      syncAudioMute();
      persistState();
      syncSoundButtons();
      if (s !== "t") updateHud(s);
    };
  });

  loadState();
  syncSoundButtons();
  initRainCanvas();
  renderTitle();
})();
</script>
</body>
</html>`
}
