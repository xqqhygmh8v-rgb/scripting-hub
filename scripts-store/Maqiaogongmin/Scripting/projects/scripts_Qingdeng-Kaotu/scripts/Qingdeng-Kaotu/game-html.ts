// Complete vertical-portrait WebView HTML/CSS/JS builder for 《青灯考途》 v0.2.0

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
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
html, body {
  margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
  background: var(--ink-bg); color: var(--paper);
  font-family: "PingFang SC", "Songti SC", "Hiragino Sans GB", -apple-system, serif;
  overscroll-behavior: none;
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
  background: linear-gradient(180deg, rgba(8,14,18,0.78) 0%, rgba(10,17,22,0.34) 38%, rgba(8,13,17,0.88) 85%, rgba(6,10,14,0.97) 100%);
}
#rain-canvas {
  position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0.48;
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
  justify-content: space-between; align-items: center;
  padding: calc(var(--safe-top) + 26px) 20px calc(var(--safe-bottom) + 22px);
}
.title-header { text-align: center; margin-top: 8px; }
.title-badge {
  display: inline-block; padding: 4px 12px; border-radius: 999px;
  border: 1px solid rgba(224,190,124,0.45); background: rgba(16,25,30,0.65);
  color: var(--gold); font-size: 12px; letter-spacing: 3px; margin-bottom: 10px;
}
.title-main {
  font-size: 42px; font-weight: 700; letter-spacing: 10px; margin: 0;
  color: #f6ebd5; text-shadow: 0 4px 20px rgba(0,0,0,0.85), 0 0 24px rgba(224,190,124,0.32);
  padding-left: 10px;
}
.title-sub {
  margin-top: 8px; font-size: 13px; color: #c7d1d4; letter-spacing: 2px;
}
.hero-card {
  width: 100%; max-width: 340px; border-radius: 18px;
  background: rgba(14, 22, 27, 0.84); border: 1px solid var(--ink-border);
  backdrop-filter: blur(10px); padding: 14px; display: flex; gap: 14px; align-items: center;
  box-shadow: 0 12px 32px rgba(0,0,0,0.55);
}
.hero-portrait {
  width: 84px; height: 112px; border-radius: 12px; object-fit: cover;
  border: 1px solid rgba(224,190,124,0.5); flex-shrink: 0;
}
.hero-info h3 { margin: 0 0 4px; font-size: 18px; color: var(--gold); letter-spacing: 1px; }
.hero-tag {
  display: inline-block; font-size: 11px; padding: 2px 8px; border-radius: 6px;
  background: rgba(90,182,147,0.18); color: var(--jade); border: 1px solid rgba(90,182,147,0.38);
  margin-bottom: 6px;
}
.hero-info p { margin: 0; font-size: 12px; line-height: 1.5; color: #cfd8db; }
.title-actions { width: 100%; max-width: 340px; display: flex; flex-direction: column; gap: 10px; }
.btn {
  appearance: none; border: 1px solid rgba(224,190,124,0.45); border-radius: 12px;
  background: linear-gradient(180deg, rgba(36,52,60,0.92), rgba(18,28,34,0.96));
  color: var(--paper); font-size: 15px; font-weight: 600; padding: 12px 16px;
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
  background: rgba(16, 25, 30, 0.72); border-color: rgba(255,255,255,0.18);
  color: #d6dfe2; font-size: 13px; padding: 10px 14px;
}
.btn-sm { padding: 7px 11px; font-size: 12px; border-radius: 9px; }

/* HUD Top Bar */
.hud {
  padding: calc(var(--safe-top) + 6px) 12px 8px;
  background: linear-gradient(180deg, rgba(10,16,20,0.94), rgba(10,16,20,0.72));
  border-bottom: 1px solid rgba(224,190,124,0.2);
  display: flex; flex-direction: column; gap: 6px; z-index: 5;
}
.hud-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.hud-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
.hud-avatar {
  width: 38px; height: 38px; border-radius: 10px; object-fit: cover; object-position: top;
  border: 1px solid var(--gold-soft); flex-shrink: 0;
}
.hud-stats { display: flex; flex-direction: column; gap: 3px; }
.hud-name-row { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; }
.lv-pill {
  font-size: 10px; padding: 1px 6px; border-radius: 999px;
  background: rgba(224,190,124,0.2); color: var(--gold); border: 1px solid rgba(224,190,124,0.4);
}
.hp-bar-wrap {
  width: 112px; height: 12px; border-radius: 999px; background: rgba(255,255,255,0.12);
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
.hud-pills { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; justify-content: flex-end; }
.stat-pill {
  font-size: 11px; padding: 3px 7px; border-radius: 8px;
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
  color: var(--paper); border-radius: 8px; padding: 4px 8px; font-size: 11px; cursor: pointer;
}

/* Exploration Screen */
.explore-body {
  flex: 1; display: flex; flex-direction: column; justify-content: space-between;
  padding: 12px 12px calc(var(--safe-bottom) + 12px); overflow: hidden;
}
.chapter-banner {
  background: rgba(14,22,27,0.78); border: 1px solid var(--ink-border);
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
.table-hint { font-size: 12px; color: #c5d1d4; text-align: center; text-shadow: 0 1px 4px #000; }
.encounter-row {
  width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
  align-items: stretch;
}
.encounter-row.boss-mode {
  display: flex; justify-content: center;
}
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
.enc-card.dismissing {
  opacity: 0; transform: translateY(-16px) scale(0.86); pointer-events: none;
}
.enc-card:active { transform: scale(0.96); }
.enc-card.combat { border-color: rgba(212, 88, 70, 0.72); }
.enc-card.event { border-color: rgba(155, 107, 201, 0.75); }
.enc-card.node { border-color: rgba(90, 182, 147, 0.65); }
.enc-card.boss {
  width: 210px; min-height: 280px; border: 2px solid #e76552;
  box-shadow: 0 0 28px rgba(201, 76, 60, 0.45);
}
.enc-art {
  width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block;
}
.enc-overlay {
  position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(8,12,16,0.35) 0%, transparent 40%, rgba(8,12,16,0.92) 82%, rgba(8,12,16,0.98) 100%);
  display: flex; flex-direction: column; justify-content: space-between; padding: 7px;
}
.enc-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 4px; }
.enc-tag {
  font-size: 10px; padding: 2px 6px; border-radius: 6px; font-weight: 700;
  background: rgba(10,16,20,0.82); border: 1px solid rgba(255,255,255,0.2);
}
.enc-tag.combat { color: #f18d7e; border-color: rgba(241,141,126,0.5); }
.enc-tag.event { color: #cfa7f7; border-color: rgba(207,167,247,0.5); }
.enc-tag.node { color: #8be0be; border-color: rgba(139,224,190,0.5); }
.enc-dismiss {
  width: 24px; height: 24px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.35);
  background: rgba(12,18,22,0.86); color: #eee; font-size: 14px; line-height: 21px;
  text-align: center; cursor: pointer; padding: 0;
}
.enc-bottom { text-align: center; }
.enc-title { font-size: 13px; font-weight: 700; color: #f6ebd5; line-height: 1.25; }
.enc-sub { font-size: 10px; color: #bdcacf; margin-top: 2px; line-height: 1.25; }
.enc-empty {
  border-radius: 14px; border: 1px dashed rgba(255,255,255,0.16);
  background: rgba(12,18,22,0.35); min-height: 218px;
  display: flex; align-items: center; justify-content: center; color: #67787f; font-size: 11px;
}

.explore-footer {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.skill-btn {
  flex: 1; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 10px 12px; border-radius: 12px;
  background: rgba(18, 30, 36, 0.9); border: 1px solid rgba(224,190,124,0.45);
  color: var(--paper); cursor: pointer;
}
.skill-btn.ready {
  background: linear-gradient(90deg, rgba(164,121,54,0.88), rgba(105,74,30,0.94));
  border-color: #f3d598; box-shadow: 0 0 18px rgba(224,190,124,0.35);
}
.skill-btn:disabled { opacity: 0.58; cursor: not-allowed; }
.skill-title { font-size: 13px; font-weight: 700; color: var(--gold); }
.skill-btn.ready .skill-title { color: #fff8ea; }
.skill-sub { font-size: 10px; color: #cad4d8; }

/* Combat Screen */
.combat-body {
  flex: 1; display: flex; flex-direction: column; justify-content: space-between;
  padding: 6px 8px calc(var(--safe-bottom) + 8px); overflow: hidden; gap: 5px;
}
.enemy-zone {
  position: relative; display: flex; flex-direction: column; align-items: center;
  padding-top: 2px;
}
.enemy-intent {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 4px 11px; border-radius: 999px; font-size: 12px; font-weight: 700;
  background: rgba(20, 26, 30, 0.9); border: 1px solid rgba(235, 118, 99, 0.65);
  color: #ffb6a8; margin-bottom: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.45);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.enemy-intent.def { border-color: rgba(92,165,198,0.65); color: #a7ddf5; }
.enemy-intent.curse { border-color: rgba(155,107,201,0.7); color: #deb8ff; }
.enemy-intent.firing {
  transform: scale(1.12);
  box-shadow: 0 0 18px rgba(235, 118, 99, 0.85);
}
.enemy-card-wrap {
  position: relative; width: 144px; height: 182px; border-radius: 14px; overflow: hidden;
  border: 2px solid rgba(224,190,124,0.48); box-shadow: 0 10px 26px rgba(0,0,0,0.62);
  background: #10191e; transition: transform 0.15s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.enemy-card-wrap.boss { border-color: #e46350; box-shadow: 0 0 24px rgba(228,99,80,0.38); }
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
@keyframes hitFlash {
  0% { opacity: 0.72; }
  100% { opacity: 0; }
}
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
  position: absolute; bottom: 0; left: 0; right: 0; padding: 18px 6px 6px;
  background: linear-gradient(180deg, transparent, rgba(7,11,14,0.94));
  text-align: center; font-size: 13px; font-weight: 700; color: #f6ebd5;
}
.enemy-bars {
  width: 220px; margin-top: 6px; display: flex; align-items: center; gap: 6px;
}
.enemy-hp-track {
  flex: 1; height: 15px; border-radius: 999px; background: rgba(255,255,255,0.12);
  overflow: hidden; position: relative; border: 1px solid rgba(255,255,255,0.18);
}
.enemy-hp-fill {
  height: 100%; background: linear-gradient(90deg, #9d2f24, #d95a49); transition: width 0.25s ease;
}
.enemy-hp-txt {
  position: absolute; inset: 0; text-align: center; font-size: 11px; line-height: 14px;
  font-weight: 700; color: #fff; text-shadow: 0 1px 2px #000;
}
.armor-badge {
  padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700;
  background: rgba(92,165,198,0.22); border: 1px solid rgba(92,165,198,0.6); color: #a7e0fa;
  white-space: nowrap; transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.armor-badge.pulse {
  transform: scale(1.18); box-shadow: 0 0 14px rgba(130, 215, 255, 0.75);
}
.enemy-quote {
  margin-top: 3px; font-size: 11px; color: #cfd8db; text-align: center;
  max-width: 92%; min-height: 15px; text-shadow: 0 1px 4px #000;
}

/* Equip & Counter Bar */
.mid-strip {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 5px 8px; border-radius: 10px;
  background: rgba(14,22,27,0.82); border: 1px solid rgba(224,190,124,0.24);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.mid-strip.target-glow-equip {
  border-color: #f4d28b;
  box-shadow: 0 0 18px rgba(224, 190, 124, 0.6);
}
.equip-slots { display: flex; align-items: center; gap: 5px; overflow-x: auto; flex: 1; }
.equip-pill {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px 7px; border-radius: 8px;
  background: rgba(224,190,124,0.14); border: 1px solid rgba(224,190,124,0.45);
  font-size: 11px; color: var(--gold); white-space: nowrap;
  animation: equipPop 0.25s ease;
}
@keyframes equipPop {
  0% { transform: scale(0.75); opacity: 0.4; }
  70% { transform: scale(1.08); }
  100% { transform: scale(1); opacity: 1; }
}
.equip-empty {
  padding: 3px 7px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.2);
  font-size: 10px; color: #75868d; white-space: nowrap;
}
.counter-pill {
  padding: 3px 8px; border-radius: 8px; font-size: 11px; font-weight: 700;
  background: rgba(90,182,147,0.22); border: 1px solid rgba(90,182,147,0.65); color: #8ef0c9;
  white-space: nowrap;
  animation: equipPop 0.25s ease;
}

/* Player Combat Controls */
.player-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 4px 2px 5px;
}
.player-metrics { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ap-badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 10px; border-radius: 999px; font-size: 13px; font-weight: 700;
  background: rgba(224,190,124,0.22); border: 1.5px solid var(--gold); color: #ffe7b3;
}
.pile-pill {
  font-size: 11px; color: #c4d0d4; padding: 3px 7px; border-radius: 8px;
  background: rgba(16,25,30,0.82); border: 1px solid rgba(255,255,255,0.14);
}
.end-turn-btn {
  padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 700;
  background: linear-gradient(180deg, #b88844, #875d24); border: 1px solid #f2d394;
  color: #fff8eb; cursor: pointer; white-space: nowrap;
}
.end-turn-btn:disabled { opacity: 0.45; }

/* Adaptive Hand Cards (No Clipping for 4-6 Cards + Drag-to-Play) */
.hand-zone {
  position: relative;
  display: flex; justify-content: center; align-items: flex-end;
  padding: 6px 2px 4px;
  min-height: 176px;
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
.hand-zone .card-item.shake-no {
  animation: cardNo 0.24s ease;
}
@keyframes cardNo {
  0%,100% { transform: translateY(var(--fan-y, 0px)) rotate(var(--fan-rot, 0deg)); }
  25% { transform: translate(-6px, var(--fan-y, 0px)) rotate(var(--fan-rot, 0deg)); }
  75% { transform: translate(6px, var(--fan-y, 0px)) rotate(var(--fan-rot, 0deg)); }
}
.hand-zone.compact-4 .card-art-box { height: 64px; }
.hand-zone.compact-4 .card-name { font-size: 11px; }
.hand-zone.compact-4 .card-desc { font-size: 9.5px; line-height: 1.28; }
.hand-zone.compact-5 .card-art-box { height: 56px; }
.hand-zone.compact-5 .card-name { font-size: 10.5px; }
.hand-zone.compact-5 .card-desc { font-size: 9px; line-height: 1.24; }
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
.card-item.type-attack { border-color: #d65f4d; }
.card-item.type-action { border-color: #5ca5c6; }
.card-item.type-equip { border-color: #e0be7c; }
.card-item.type-counter { border-color: #5ab693; }
.card-item.type-special { border-color: #ee8c45; }
.card-item.type-curse { border-color: #9b6bc9; background: #1e1627; }

.card-art-box { position: relative; width: 100%; height: 74px; overflow: hidden; }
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
.card-body { padding: 5px 6px 6px; flex: 1; display: flex; flex-direction: column; gap: 3px; }
.card-name { font-size: 12px; font-weight: 700; color: #f7ecd6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card-desc { font-size: 10px; line-height: 1.32; color: #c8d3d7; }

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
  font-size: 21px; font-weight: 800; pointer-events: none; z-index: 52;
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
  position: fixed; left: 50%; bottom: calc(var(--safe-bottom) + 226px); transform: translateX(-50%);
  background: rgba(14, 22, 27, 0.94); border: 1px solid var(--gold); color: #f7ecd6;
  padding: 7px 14px; border-radius: 999px; font-size: 12px; z-index: 65;
  opacity: 0; pointer-events: none; transition: opacity 0.2s ease, transform 0.2s ease;
  max-width: 88%; text-align: center; box-shadow: 0 8px 24px rgba(0,0,0,0.6);
  backdrop-filter: blur(6px);
}
#toast.show { opacity: 1; }

/* Boss Phase 2 Cutscene Overlay */
#boss-cutscene {
  position: fixed; inset: 0; z-index: 80;
  background: radial-gradient(circle at center, rgba(64, 16, 14, 0.92), rgba(5, 8, 11, 0.98));
  display: none; flex-direction: column; align-items: center; justify-content: center;
  padding: 24px; text-align: center; gap: 14px;
}
#boss-cutscene.open { display: flex; animation: cutFadeIn 0.24s ease; }
@keyframes cutFadeIn {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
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
.cutscene-quote {
  font-size: 14px; color: #ebd7c5; max-width: 300px; line-height: 1.55; margin: 0;
}

/* Modal Overlay */
.modal-backdrop {
  position: fixed; inset: 0; z-index: 55; background: rgba(5, 9, 12, 0.82);
  backdrop-filter: blur(6px); display: none; align-items: center; justify-content: center;
  padding: calc(var(--safe-top) + 12px) 14px calc(var(--safe-bottom) + 12px);
}
.modal-backdrop.open { display: flex; }
.modal-box {
  width: 100%; max-width: 390px; max-height: 86vh; overflow-y: auto;
  background: #121c22; border: 1.5px solid rgba(224,190,124,0.45); border-radius: 18px;
  padding: 16px; box-shadow: 0 18px 46px rgba(0,0,0,0.75);
  display: flex; flex-direction: column; gap: 12px;
}
.modal-title { font-size: 17px; font-weight: 700; color: var(--gold); text-align: center; margin: 0; }
.modal-sub { font-size: 12px; color: #c5d1d5; text-align: center; line-height: 1.5; margin: 0; }
.dialogue-art {
  width: 120px; height: 156px; border-radius: 12px; object-fit: cover; margin: 0 auto;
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
.list-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.shop-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 10px; border-radius: 10px; background: rgba(20,30,36,0.92);
  border: 1px solid rgba(255,255,255,0.12);
}
.shop-row img { width: 42px; height: 42px; border-radius: 8px; object-fit: cover; flex-shrink: 0; }
.shop-info { flex: 1; min-width: 0; }
.shop-info .n { font-size: 13px; font-weight: 700; color: #f6ebd5; }
.shop-info .d { font-size: 11px; color: #b9c7cb; line-height: 1.35; }
.deck-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
.deck-grid .card-item { width: 100%; min-width: 0; }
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
    <div class="title-header">
      <div class="title-badge">聊斋志异 · 竖屏构筑</div>
      <h1 class="title-main">青灯考途</h1>
      <div class="title-sub">第一章 · 暮雨兰若</div>
    </div>

    <div class="hero-card">
      <img id="title-hero-img" class="hero-portrait" alt="沈青崖" />
      <div class="hero-info">
        <h3>沈青崖</h3>
        <span class="hero-tag">儒生 · 器物浩然流</span>
        <p>赴京赶考误入兰若古刹。以文房四宝叠器物，以浩然正气守心神，在妖邪与人心间走出自己的考途。</p>
      </div>
    </div>

    <div class="title-actions">
      <button id="btn-continue" class="btn btn-primary" style="display:none;">继续上次考途</button>
      <button id="btn-new-run" class="btn btn-primary">执灯启程（新局）</button>
      <button id="btn-codex" class="btn btn-ghost">图鉴与旧梦记录</button>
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
              <div id="hud-hp-txt-e" class="hp-bar-text">35/35</div>
            </div>
          </div>
        </div>
        <div class="hud-pills">
          <span id="hud-coin-e" class="stat-pill coin">💰 20</span>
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
            <span id="explore-loc" class="loc">暮雨山门</span>
            <span id="explore-prog" class="prog">剩余遭遇 12 / 12</span>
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
          <div>
            <div class="skill-title">📖 温故知新</div>
            <div id="skill-sub" class="skill-sub">战斗充能中 (0/3)</div>
          </div>
          <span id="skill-badge" class="lv-pill">3战</span>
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
              <div id="hud-hp-txt-c" class="hp-bar-text">35/35</div>
            </div>
          </div>
        </div>
        <div class="hud-pills">
          <span id="hud-coin-c" class="stat-pill coin">💰 20</span>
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
            <div id="enemy-hp-txt" class="enemy-hp-txt">24 / 24</div>
          </div>
          <span id="enemy-armor" class="armor-badge" style="display:none;">🛡️ 0</span>
        </div>
        <div id="enemy-quote" class="enemy-quote"></div>
      </div>

      <div id="mid-strip" class="mid-strip">
        <div id="equip-slots" class="equip-slots"></div>
        <span id="counter-pill" class="counter-pill" style="display:none;">🛡️ 反制就绪</span>
      </div>

      <div>
        <div id="player-bar" class="player-bar">
          <div class="player-metrics">
            <span id="combat-ap" class="ap-badge">🏮 2/2</span>
            <span id="combat-armor" class="armor-badge">🛡️ 0</span>
            <span id="combat-piles" class="pile-pill">抽0 · 弃0</span>
          </div>
          <button id="btn-end-turn" class="end-turn-btn">结束回合</button>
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

  <div id="toast"></div>
</div>

<script>
(function() {
  const ASSETS = ${assetsJson};
  const DATA = ${dataJson};
  const INITIAL_SAVE = ${initialSaveJson};
  const LS_KEY = "qingdeng_kaotu_save_v1";

  const CARD_MAP = {};
  DATA.cards.forEach(c => { CARD_MAP[c.id] = c; });
  const BLESSING_MAP = {};
  DATA.blessings.forEach(b => { BLESSING_MAP[b.id] = b; });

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
      unlockedEndings: []
    },
    run: null,
    soundOn: true
  };

  let combat = null;

  // --- Rich Chinese-Style Web Audio Engine + Subtle Rain Ambience ---
  let audioCtx = null;
  let masterGain = null;
  let noiseBuf = null;
  let rainNode = null;
  let rainGain = null;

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
        masterGain.connect(comp);
        comp.connect(audioCtx.destination);

        // Pre-build 2s white noise buffer for paper swish, impact crack & rain
        const sr = audioCtx.sampleRate;
        noiseBuf = audioCtx.createBuffer(1, sr * 2, sr);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      startRainAmbience();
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
      bp.type = "bandpass";
      bp.frequency.value = 780;
      bp.Q.value = 0.7;
      const lp = audioCtx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1850;
      rainGain = audioCtx.createGain();
      rainGain.gain.value = store.soundOn ? 0.032 : 0;
      src.connect(bp);
      bp.connect(lp);
      lp.connect(rainGain);
      rainGain.connect(masterGain);
      src.start();
      rainNode = src;
    } catch (e) {}
  }

  function syncAudioMute() {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    masterGain.gain.setTargetAtTime(store.soundOn ? 0.85 : 0, now, 0.04);
    if (rainGain) rainGain.gain.setTargetAtTime(store.soundOn ? 0.032 : 0, now, 0.08);
  }

  function playNoiseBurst(dur, freqStart, freqEnd, q, vol, type) {
    if (!audioCtx || !noiseBuf || !masterGain) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = audioCtx.createBiquadFilter();
    flt.type = type || "bandpass";
    flt.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    }
    flt.Q.value = q || 1.2;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt); flt.connect(g); g.connect(masterGain);
    src.start(now, Math.random() * 0.8, dur);
  }

  function playTone(freqStart, freqEnd, dur, type, vol, delay) {
    if (!audioCtx || !masterGain) return;
    const t0 = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(masterGain);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function playSfx(kind) {
    if (!store.soundOn) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      if (kind === "card") {
        playNoiseBurst(0.085, 1100, 2600, 1.4, 0.22, "bandpass");
        playTone(420, 620, 0.06, "triangle", 0.14);
      } else if (kind === "hit") {
        playTone(195, 48, 0.16, "triangle", 0.42);
        playTone(140, 42, 0.14, "sawtooth", 0.2);
        playNoiseBurst(0.11, 1400, 380, 1.0, 0.34, "bandpass");
      } else if (kind === "pierce") {
        playNoiseBurst(0.26, 2200, 420, 0.9, 0.36, "highpass");
        playTone(587, 293, 0.24, "sawtooth", 0.22);
        playTone(880, 440, 0.22, "triangle", 0.18, 0.03);
      } else if (kind === "shield") {
        playTone(523.25, 523.25, 0.28, "sine", 0.24);
        playTone(783.99, 783.99, 0.32, "triangle", 0.18, 0.04);
        playTone(1046.5, 1046.5, 0.34, "sine", 0.12, 0.08);
      } else if (kind === "counter") {
        playTone(659.25, 659.25, 0.24, "sine", 0.26);
        playTone(987.77, 987.77, 0.32, "triangle", 0.22, 0.07);
      } else if (kind === "equip") {
        playTone(260, 160, 0.08, "triangle", 0.28);
        playTone(392, 587.3, 0.24, "sine", 0.22, 0.04);
      } else if (kind === "player_hit") {
        playTone(115, 36, 0.22, "sawtooth", 0.38);
        playNoiseBurst(0.16, 420, 120, 0.9, 0.34, "lowpass");
      } else if (kind === "curse") {
        playTone(311, 220, 0.32, "sine", 0.2);
        playTone(293, 207, 0.34, "triangle", 0.16, 0.04);
      } else if (kind === "gong") {
        playTone(110, 104, 1.05, "sine", 0.34);
        playTone(165, 158, 0.85, "triangle", 0.22);
        playTone(224, 218, 0.72, "sine", 0.16);
        playTone(338, 326, 0.52, "sine", 0.1);
      } else if (kind === "boss_transform") {
        playNoiseBurst(0.65, 240, 65, 0.7, 0.42, "lowpass");
        playTone(92, 62, 1.2, "sawtooth", 0.24);
        playTone(110, 102, 1.25, "sine", 0.38, 0.05);
        playTone(165, 155, 0.95, "triangle", 0.24, 0.08);
        playTone(224, 210, 0.75, "sine", 0.18, 0.12);
      } else if (kind === "levelup") {
        const notes = [293.66, 329.63, 392.0, 440.0, 587.33];
        notes.forEach((f, idx) => playTone(f, f, 0.36, "triangle", 0.22, idx * 0.07));
      }
    } catch (e) {}
  }

  ["touchstart", "pointerdown", "click"].forEach(evt => {
    window.addEventListener(evt, () => { ensureAudio(); }, { once: true, passive: true });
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
          store.run = parsed.run || null;
          if (typeof parsed.soundOn === "boolean") store.soundOn = parsed.soundOn;
        }
      } catch (e) {}
    }
  }

  function persistState() {
    try {
      const raw = JSON.stringify(store);
      localStorage.setItem(LS_KEY, raw);
    } catch (e) {}
  }

  window.__EXPORT_SAVE__ = function() {
    try { return JSON.stringify(store); } catch (e) { return null; }
  };

  // --- UI & VFX Helpers ---
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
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
        if (r.width > 0) { x = r.left + r.width * 0.36; y = r.top - 10; }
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
    if (store.run.renxin >= 4 && !hasBlessing("canpo_liandeng")) {
      grantBlessing("canpo_liandeng");
      playSfx("gong");
    }
  }

  function formatCardDesc(cardDef, star, liveCombat) {
    const idx = Math.max(0, Math.min(2, (star || 1) - 1));
    let v = cardDef.values[idx];
    const s = cardDef.secondary ? cardDef.secondary[idx] : 0;
    let desc = cardDef.descTemplate;
    if (liveCombat) {
      const inkBonus = getEquipAtkBonus();
      if (cardDef.type === "attack" && cardDef.effectKey !== "atk_armor_slam" && cardDef.effectKey !== "atk_per_equip") {
        v = v + inkBonus;
      }
    }
    desc = desc.replace("{v}", String(v));
    desc = desc.replace("{s_ap}", s > 0 ? "，并 +" + s + " 行动力" : "");
    desc = desc.replace("{s_draw}", s > 0 ? "，并抽 " + s + " 张牌" : "");
    if (liveCombat && cardDef.effectKey === "atk_per_equip") {
      const tot = combat.equips.length * v + getEquipAtkBonus();
      desc += "（当前 " + tot + "）";
    } else if (liveCombat && cardDef.effectKey === "atk_armor_slam") {
      const tot = combat.armor * v + getEquipAtkBonus();
      desc += "（当前 " + tot + "）";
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
    const extraCls = opts && opts.extraCls ? " " + opts.extraCls : "";
    const styleAttr = opts && opts.styleAttr ? ' style="' + opts.styleAttr + '"' : "";
    const dataAttr = opts && opts.dataAttr ? opts.dataAttr : "";
    return (
      '<div class="card-item type-' + def.type + unplayable + extraCls + '" ' + dataAttr + styleAttr + '>' +
        '<div class="card-art-box">' +
          '<img src="' + (ASSETS[def.art] || "") + '" alt="' + def.name + '" draggable="false" />' +
          '<div class="card-cost">' + cost + '</div>' +
          '<div class="card-stars">' + starsStr + '</div>' +
          '<div class="card-type-ribbon">' + (TYPE_LABELS[def.type] || "") + '</div>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="card-name">' + def.name + '</div>' +
          '<div class="card-desc">' + desc + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // --- New Run Setup ---
  function createChapter1Queue() {
    const act1 = shuffle([
      { kind: "combat", enemyId: "weasel", title: "讨封黄皮子", sub: "妖邪 · 24血", art: "char_weasel" },
      { kind: "node", nodeType: "incense", title: "破庙香案", sub: "升级一张卡牌", art: "node_incense" },
      { kind: "combat", enemyId: "paperman", title: "纸扎挑夫", sub: "妖邪 · 30血", art: "char_paperman" },
      { kind: "node", nodeType: "rest", title: "檐下休整", sub: "回复生命或提上限", art: "bg_01_temple_gate" }
    ]);
    const act2 = shuffle([
      { kind: "event", eventId: "evt_taoist_camp", title: "游方道士 · 玄尘子", sub: "奇遇 · 篝火对话", art: "char_taoist" },
      { kind: "node", nodeType: "peddler", title: "雨夜货郎", sub: "购买卡牌与机缘", art: "node_peddler" },
      { kind: "node", nodeType: "chest", title: "残破经箱", sub: "择一儒生秘卷", art: "card_scroll" },
      { kind: "combat", enemyId: "weasel_elder", title: "雨夜灰狐魅", sub: "妖邪 · 34血", art: "char_weasel" }
    ]);
    const act3 = shuffle([
      { kind: "event", eventId: "evt_fox_encounter", title: "檐下狐女 · 苏小青", sub: "奇遇 · 残灯孤影", art: "char_fox" },
      { kind: "node", nodeType: "well", title: "荒井照影", sub: "精简移除一张牌", art: "node_well" },
      { kind: "node", nodeType: "incense", title: "破庙香案", sub: "升级一张卡牌", art: "node_incense" },
      { kind: "combat", enemyId: "paperman", title: "阴雨纸傀", sub: "妖邪 · 30血", art: "char_paperman" }
    ]);
    return act1.concat(act2, act3);
  }

  function startNewRun() {
    const p = DATA.meta.protagonist;
    const deck = DATA.starterDeck.map(id => {
      store.meta.unlockedCards[id] = true;
      return { uid: nextUid(), id: id, star: 1 };
    });
    const queue = createChapter1Queue();
    const table = [queue.shift(), queue.shift(), queue.shift()];
    store.run = {
      active: true,
      level: 1,
      xp: 0,
      hp: p.initHp,
      maxHp: p.initHp,
      maxAp: p.initAp,
      drawCount: p.initDraw,
      maxHand: p.initMaxHand,
      equipSlots: p.initEquipSlots,
      coins: p.initCoins,
      renxin: 0,
      zhinian: 0,
      deck: deck,
      blessings: [],
      flags: {},
      skillCd: p.skillCooldown,
      pageQueue: queue,
      table: table,
      pagesCleared: 0,
      totalPages: DATA.meta.totalPages,
      bossSpawned: false,
      wellFreeUsed: false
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
    document.getElementById("btn-sound-" + suffix).textContent = store.soundOn ? "🔊" : "🔇";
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
          if (b) showToast("【" + b.name + "】" + b.desc);
        };
      });
    }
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

  function enterExplore() {
    const r = store.run;
    if (!r || !r.active) { renderTitle(); return; }
    refillTable();
    if (r.bossSpawned) {
      setBg("bg_03_boss_shrine");
    } else if (r.pagesCleared >= 5) {
      setBg("bg_02_temple_hall");
    } else {
      setBg("bg_01_temple_gate");
    }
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

    if (r.bossSpawned) {
      locEl.textContent = "槐树荒祠 · 首领降临";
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
              '<div class="enc-sub">点击迎战 · 76血（二阶段变身）</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.getElementById("btn-boss-card").onclick = () => startCombat("monk_boss", -1);
    } else {
      locEl.textContent = r.pagesCleared >= 5 ? "古刹大殿 · 深宵" : "暮雨山门 · 初入";
      progEl.textContent = "剩余遭遇 " + rem + " / " + r.totalPages;
      hintEl.textContent = "择一遭遇前行；非战斗牌可点右上角 × 跳过，亦可留置桌面待用";
      rowEl.className = "encounter-row";
      rowEl.innerHTML = r.table.map((enc, idx) => {
        if (!enc) return '<div class="enc-empty">空位</div>';
        const tagLabel = enc.kind === "combat" ? "妖邪" : (enc.kind === "event" ? "奇遇" : "机缘");
        const dismissHtml = enc.kind !== "combat"
          ? '<button class="enc-dismiss" data-dismiss="' + idx + '" title="跳过">×</button>'
          : "";
        return (
          '<div class="enc-card ' + enc.kind + '" data-slot="' + idx + '" style="animation-delay:' + (idx * 0.05) + 's">' +
            '<img class="enc-art" src="' + (ASSETS[enc.art] || ASSETS.bg_01_temple_gate) + '" alt="' + enc.title + '" />' +
            '<div class="enc-overlay">' +
              '<div class="enc-top"><span class="enc-tag ' + enc.kind + '">' + tagLabel + '</span>' + dismissHtml + '</div>' +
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
        card.onclick = () => {
          const slot = Number(card.getAttribute("data-slot"));
          triggerEncounter(slot);
        };
      });
    }

    const skillBtn = document.getElementById("btn-skill");
    const skillSub = document.getElementById("skill-sub");
    const skillBadge = document.getElementById("skill-badge");
    if (r.skillCd <= 0) {
      skillBtn.disabled = false;
      skillBtn.classList.add("ready");
      skillSub.textContent = "已就绪：点击从 3 张随机儒生牌中择一加入牌库";
      skillBadge.textContent = "施展";
    } else {
      skillBtn.disabled = true;
      skillBtn.classList.remove("ready");
      skillSub.textContent = "再经历 " + r.skillCd + " 场战斗即可施展";
      skillBadge.textContent = "冷却 " + r.skillCd;
    }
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
    }
  }

  // --- Functional Nodes ---
  function randomUnlockableCards(count) {
    const pool = DATA.cards.filter(c => c.unlockable || c.starter);
    return shuffle(pool).slice(0, count);
  }

  function addCardToDeck(cardId, star) {
    store.run.deck.push({ uid: nextUid(), id: cardId, star: star || 1 });
    store.meta.unlockedCards[cardId] = true;
    persistState();
  }

  function openUpgradeNode() {
    const r = store.run;
    const upgradable = r.deck.filter(c => (c.star || 1) < CARD_MAP[c.id].maxStar);
    if (upgradable.length === 0) {
      showToast("牌库中暂无可升级的卡牌。");
      enterExplore();
      return;
    }
    const html =
      '<h3 class="modal-title">破庙香案 · 温书精进</h3>' +
      '<p class="modal-sub">择一张卡牌研读升星（1★→2★→3★）</p>' +
      '<div class="deck-grid">' +
        upgradable.map(inst => renderCardHtml(inst, { dataAttr: 'data-up-uid="' + inst.uid + '"' })).join("") +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-cancel-node">暂不升级</button>';
    openModal(html);
    document.querySelectorAll("[data-up-uid]").forEach(el => {
      el.onclick = () => {
        const uid = el.getAttribute("data-up-uid");
        const target = r.deck.find(c => c.uid === uid);
        if (target) {
          target.star = (target.star || 1) + 1;
          playSfx("shield");
          showToast("「" + CARD_MAP[target.id].name + "」升至 " + target.star + "★");
          persistState();
        }
        closeModal();
        enterExplore();
      };
    });
    document.getElementById("btn-cancel-node").onclick = () => { closeModal(); enterExplore(); };
  }

  function openShopNode() {
    const r = store.run;
    const shopCards = randomUnlockableCards(4).map(c => ({ card: c, bought: false }));
    const shopBlessings = DATA.blessings
      .filter(b => b.source === "shop" && !hasBlessing(b.id))
      .slice(0, 2)
      .map(b => ({ blessing: b, bought: false }));

    function renderShop() {
      let rows = "";
      shopCards.forEach((item, i) => {
        const c = item.card;
        rows +=
          '<div class="shop-row">' +
            '<img src="' + ASSETS[c.art] + '" alt="' + c.name + '" />' +
            '<div class="shop-info"><div class="n">' + c.name + '（' + TYPE_LABELS[c.type] + '）</div>' +
            '<div class="d">' + formatCardDesc(c, 1, false) + '</div></div>' +
            '<button class="btn btn-sm ' + (item.bought ? "btn-ghost" : "btn-primary") + '" data-buy-card="' + i + '"' + (item.bought || r.coins < c.price ? " disabled" : "") + '>' +
              (item.bought ? "已购" : "💰 " + c.price) +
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
            '<button class="btn btn-sm ' + (item.bought ? "btn-ghost" : "btn-primary") + '" data-buy-blessing="' + i + '"' + (item.bought || r.coins < b.price ? " disabled" : "") + '>' +
              (item.bought ? "已得" : "💰 " + b.price) +
            '</button>' +
          '</div>';
      });

      openModal(
        '<h3 class="modal-title">雨夜货郎</h3>' +
        '<p class="modal-sub">「书生赶路辛苦，挑些趁手文房器物防身罢？」 · 当前盘缠 💰 ' + r.coins + '</p>' +
        rows +
        '<button class="btn btn-ghost" id="btn-leave-shop">告辞离去</button>'
      );

      document.querySelectorAll("[data-buy-card]").forEach(btn => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute("data-buy-card"));
          const item = shopCards[idx];
          if (!item.bought && r.coins >= item.card.price) {
            r.coins -= item.card.price;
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
          const idx = Number(btn.getAttribute("data-buy-blessing"));
          const item = shopBlessings[idx];
          if (!item.bought && r.coins >= item.blessing.price) {
            r.coins -= item.blessing.price;
            item.bought = true;
            grantBlessing(item.blessing.id);
            persistState();
            playSfx("gong");
            renderShop();
          }
        };
      });
      document.getElementById("btn-leave-shop").onclick = () => { closeModal(); enterExplore(); };
    }
    renderShop();
  }

  function openWellNode() {
    const r = store.run;
    const fee = r.wellFreeUsed ? 10 : 0;
    const html =
      '<h3 class="modal-title">荒井照影 · 涤荡牌库</h3>' +
      '<p class="modal-sub">投入一张多余旧牌，令牌库运转更纯熟（' + (fee === 0 ? "首次免费" : "消耗 💰 " + fee) + '）</p>' +
      '<div class="deck-grid">' +
        r.deck.map(inst => renderCardHtml(inst, { dataAttr: 'data-del-uid="' + inst.uid + '"' })).join("") +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-cancel-well">转身离开</button>';
    openModal(html);
    document.querySelectorAll("[data-del-uid]").forEach(el => {
      el.onclick = () => {
        if (r.deck.length <= 5) { showToast("牌库至少保留 5 张牌"); return; }
        if (r.coins < fee) { showToast("盘缠不足"); return; }
        const uid = el.getAttribute("data-del-uid");
        const idx = r.deck.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const removed = r.deck.splice(idx, 1)[0];
          r.coins -= fee;
          r.wellFreeUsed = true;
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
    const healAmt = Math.ceil(r.maxHp * 0.35);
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
    openCardPickModal("残破经箱 · 择一秘卷", "箱中藏着前代落第书生留下的手札，择一收入牌库：", true);
  }

  function openCardPickModal(title, subtitle, allowCoinsFallback, onDone) {
    const picks = randomUnlockableCards(3);
    const html =
      '<h3 class="modal-title">' + title + '</h3>' +
      '<p class="modal-sub">' + subtitle + '</p>' +
      '<div class="pick-grid">' +
        picks.map((c, i) => renderCardHtml({ id: c.id, star: 1 }, { dataAttr: 'data-pick-idx="' + i + '"' })).join("") +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-skip-pick">' + (allowCoinsFallback ? "不取书卷，换取 💰 12 盘缠" : "跳过") + '</button>';
    openModal(html);
    document.querySelectorAll("[data-pick-idx]").forEach(el => {
      el.onclick = () => {
        const c = picks[Number(el.getAttribute("data-pick-idx"))];
        addCardToDeck(c.id, 1);
        playSfx("card");
        showToast("已将「" + c.name + "」加入牌库");
        closeModal();
        if (onDone) onDone(); else enterExplore();
      };
    });
    document.getElementById("btn-skip-pick").onclick = () => {
      if (allowCoinsFallback) {
        store.run.coins += 12;
        showToast("获得 💰 12 盘缠");
        persistState();
      }
      closeModal();
      if (onDone) onDone(); else enterExplore();
    };
  }

  // --- Story Dialogue Events ---
  function openStoryEvent(eventId) {
    const ev = DATA.events[eventId];
    if (!ev) { enterExplore(); return; }
    const html =
      '<h3 class="modal-title">' + ev.title + '</h3>' +
      '<img class="dialogue-art" src="' + (ASSETS[ev.art] || ASSETS.bg_02_temple_hall) + '" alt="' + ev.speaker + '" />' +
      '<div class="dialogue-text"><strong>' + ev.speaker + '：</strong>' + ev.body + '</div>' +
      '<div class="choice-list">' +
        ev.choices.map((ch, idx) => {
          const remembered = !!store.meta.rememberedChoices[ch.id];
          const classBadge = ch.classTag ? '<span class="choice-class">' + ch.classTag + '</span>' : "";
          const hintHtml = remembered
            ? '<div class="choice-hint">已探明：' + ch.hint + '</div>'
            : '<div class="choice-hint unknown">未知因果（选择后将铭记于旧梦）</div>';
          return '<button class="choice-btn" data-choice="' + idx + '"><div class="choice-head">' + classBadge + '<span>' + ch.text + '</span></div>' + hintHtml + '</button>';
        }).join("") +
      '</div>';
    openModal(html);

    document.querySelectorAll("[data-choice]").forEach(btn => {
      btn.onclick = () => {
        const ch = ev.choices[Number(btn.getAttribute("data-choice"))];
        applyDialogueChoice(ev, ch);
      };
    });
  }

  function applyDialogueChoice(ev, ch) {
    const r = store.run;
    store.meta.rememberedChoices[ch.id] = true;
    if (ch.renxin) r.renxin += ch.renxin;
    if (ch.zhinian) r.zhinian += ch.zhinian;
    if (ch.coins) r.coins += ch.coins;
    if (ch.heal) r.hp = Math.min(r.maxHp, r.hp + ch.heal);
    if (ch.addCard) addCardToDeck(ch.addCard, 1);
    if (ch.addBlessing) grantBlessing(ch.addBlessing);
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
      } else if (ev.id === "evt_chapter1_ending") {
        finishChapter1();
      } else {
        enterExplore();
      }
    };
  }

  function finishChapter1() {
    const r = store.run;
    const endingTitle = r.renxin >= r.zhinian ? "清风明月 · 仁心破妄" : "寒锋问鼎 · 执念斩妖";
    if (store.meta.unlockedEndings.indexOf(endingTitle) < 0) {
      store.meta.unlockedEndings.push(endingTitle);
    }
    store.meta.runsCompleted++;
    r.active = false;
    persistState();
    playSfx("levelup");

    openModal(
      '<h3 class="modal-title">第一章通关 · ' + endingTitle + '</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.char_scholar + '" alt="沈青崖" />' +
      '<div class="dialogue-text">' +
        '沈青崖安然走出兰若古刹。最终等级 <strong>Lv.' + r.level + '</strong>，仁心 <strong>' + r.renxin + '</strong>，执念 <strong>' + r.zhinian + '</strong>，牌库共 <strong>' + r.deck.length + '</strong> 张，携机缘 <strong>' + r.blessings.length + '</strong> 件。<br><br>' +
        '远方薄雾中，第二章<strong>《荒野绣楼》</strong>的灯火已然亮起……' +
      '</div>' +
      '<button class="btn btn-primary" id="btn-back-title">返回主界面</button>'
    );
    document.getElementById("btn-back-title").onclick = () => { closeModal(); renderTitle(); };
  }

  // --- Combat Engine ---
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

  function startCombat(enemyId, sourceSlot) {
    const enemy = DATA.enemies[enemyId];
    if (!enemy) { enterExplore(); return; }
    const r = store.run;
    const drawPile = shuffle(r.deck.map(c => ({ uid: c.uid, id: c.id, star: c.star || 1, temp: false })));

    combat = {
      id: combatSeq++,
      enemyId: enemyId,
      enemy: enemy,
      sourceSlot: sourceSlot,
      enemyHp: enemy.hp,
      enemyMaxHp: enemy.hp,
      enemyArmor: 0,
      enemyPhase: 1,
      pendingBossTransform: false,
      intentIndex: 0,
      drawPile: drawPile,
      hand: [],
      freshDrawUids: {},
      discardPile: [],
      removedPile: [],
      equips: [],
      activeCounter: null,
      armor: 0,
      ap: r.maxAp,
      turn: 0,
      attacksPlayedThisTurn: 0,
      cardsPlayedThisTurn: 0,
      firstArmorUsedThisTurn: false,
      busy: false,
      quote: enemy.introLine
    };

    if (enemy.isBoss) setBg("bg_03_boss_shrine");
    switchScreen("screen-combat");
    renderCombat();

    if (hasBlessing("gudeng_zhaoying")) {
      dealDamageToEnemy(6, true, "孤灯照影");
    }
    startPlayerTurn();
  }

  function getCurrentIntent() {
    const list = (combat.enemyPhase === 2 && combat.enemy.phase2Intents)
      ? combat.enemy.phase2Intents
      : combat.enemy.intents;
    return list[combat.intentIndex % list.length];
  }

  function drawCards(n) {
    const r = store.run;
    const maxHand = r.maxHand + (hasBlessing("canpo_liandeng") ? 1 : 0);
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

  function triggerEquipTurnStart() {
    if (!combat || combat.equips.length === 0) return;
    combat.equips.forEach(eq => {
      const def = CARD_MAP[eq.id];
      const v = def.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
      if (def.effectKey === "equip_turn_dmg") {
        dealDamageToEnemy(v, false, def.name);
      } else if (def.effectKey === "equip_turn_armor") {
        gainPlayerArmor(v);
      } else if (def.effectKey === "equip_turn_per_equip") {
        dealDamageToEnemy(v * combat.equips.length, false, def.name);
      }
    });
  }

  async function maybeRunBossPhase2() {
    if (!combat || !combat.pendingBossTransform) return;
    const cid = combat.id;
    combat.pendingBossTransform = false;
    combat.busy = true;
    combat.enemyPhase = 2;
    combat.enemyArmor += 8;
    combat.intentIndex = 0;
    combat.quote = combat.enemy.phase2Line;
    renderCombat();
    await showBossPhase2Cutscene(combat.enemy);
    if (!combat || combat.id !== cid) return;
    combat.busy = false;
    renderCombat();
    floatPop("🛡️ 枯槐护甲 +8", "#a7ddf5", "enemy");
  }

  async function startPlayerTurn() {
    if (!combat) return;
    const cid = combat.id;
    const r = store.run;
    combat.turn++;
    combat.armor = 0;
    combat.ap = r.maxAp + (hasBlessing("canpo_liandeng") ? 1 : 0);
    combat.attacksPlayedThisTurn = 0;
    combat.cardsPlayedThisTurn = 0;
    combat.firstArmorUsedThisTurn = false;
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

    drawCards(r.drawCount);
    playSfx("card");
    renderCombat();
  }

  function dealDamageToEnemy(amount, pierce, label) {
    if (!combat || amount <= 0) return;
    let rem = amount;
    if (!pierce && combat.enemyArmor > 0) {
      const blocked = Math.min(combat.enemyArmor, rem);
      combat.enemyArmor -= blocked;
      rem -= blocked;
    }
    combat.enemyHp = Math.max(0, combat.enemyHp - rem);
    playSfx(pierce ? "pierce" : "hit");
    spawnSlashVfx(pierce);

    const wrap = document.getElementById("enemy-card-wrap");
    const flash = document.getElementById("enemy-flash");
    if (wrap) {
      wrap.classList.remove("hit");
      void wrap.offsetWidth;
      wrap.classList.add("hit");
    }
    if (flash) {
      flash.classList.remove("on");
      void flash.offsetWidth;
      flash.classList.add("on");
    }
    floatPop((pierce ? "🔥 " : "⚔️ ") + "-" + amount, pierce ? "#ffad66" : "#ff8573", "enemy");

    if (combat.enemy.isBoss && combat.enemyPhase === 1 && combat.enemyHp > 0 && combat.enemyHp <= Math.floor(combat.enemyMaxHp / 2)) {
      combat.pendingBossTransform = true;
    }
  }

  function checkEnemyDefeated() {
    if (!combat || combat.enemyHp > 0) return false;
    combat.busy = true;
    const finished = combat;
    combat = null;
    if (finished.sourceSlot >= 0) consumeSlot(finished.sourceSlot);
    setTimeout(() => onCombatVictory(finished.enemy), 340);
    return true;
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
    combat.ap -= cost;
    combat.hand.splice(handIdx, 1);
    combat.cardsPlayedThisTurn++;
    combat.freshDrawUids = {};
    playSfx("card");

    // Flight VFX
    const targetEl = def.type === "equip"
      ? document.getElementById("mid-strip")
      : (def.type === "attack" || def.type === "special")
        ? document.getElementById("enemy-card-wrap")
        : document.getElementById("player-bar");
    if (fromRect && targetEl) spawnCardFly(fromRect, targetEl, def.type);

    // Blessing: 狐仙残香
    if (combat.cardsPlayedThisTurn === 1 && hasBlessing("huxian_canxiang")) {
      store.run.hp = Math.min(store.run.maxHp, store.run.hp + 2);
      drawCards(1);
      floatPop("🌸 +2血 抽1", "#93f0ca", "player");
    }

    const v = def.values[starIdx];
    const s = def.secondary ? def.secondary[starIdx] : 0;
    const inkBonus = getEquipAtkBonus();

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
      dealDamageToEnemy(v + inkBonus, false);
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
      combat.activeCounter = { val: v };
      playSfx("counter");
      spawnRingVfx(document.getElementById("player-bar"), "#6ee0b2");
      floatPop("🛡️ 反制就绪", "#8ef0c9", "player");
      showToast("反制已布下：将抵消敌方下次攻击并反击 " + v + " 点");
    } else if (def.effectKey === "atk_combo_draw") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(v + inkBonus, false);
      if (combat.attacksPlayedThisTurn >= 2) {
        drawCards(1);
        floatPop("📖 连击抽1", "#a7e0fa", "player");
      }
    } else if (def.effectKey === "atk_multi") {
      combat.attacksPlayedThisTurn++;
      const hits = s || 2;
      for (let h = 0; h < hits; h++) {
        dealDamageToEnemy(v + inkBonus, false);
        renderCombat();
        if (combat.enemyHp <= 0) break;
        if (h < hits - 1) {
          await wait(190);
          if (!combat || combat.id !== cid) return;
        }
      }
    } else if (def.effectKey === "atk_per_equip") {
      combat.attacksPlayedThisTurn++;
      const dmg = combat.equips.length * v + inkBonus;
      dealDamageToEnemy(Math.max(1, dmg), false);
    } else if (def.effectKey === "atk_armor_slam") {
      combat.attacksPlayedThisTurn++;
      const dmg = combat.armor * v + inkBonus;
      dealDamageToEnemy(dmg, false);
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
        const tempCard = { uid: nextUid(), id: pick.id, star: 1, temp: true };
        combat.hand.push(tempCard);
        combat.freshDrawUids[tempCard.uid] = true;
        showToast("临时生成「" + pick.name + "」");
      }
    } else if (def.effectKey === "double_armor") {
      if (combat.armor > 0) {
        gainPlayerArmor(combat.armor);
      } else {
        showToast("当前尚无浩然气可翻倍");
      }
    } else if (def.effectKey === "draw_cleanse") {
      drawCards(v);
      let cleansed = 0;
      for (let i = combat.hand.length - 1; i >= 0 && cleansed < 2; i--) {
        if (combat.hand[i].id === "wangnian") {
          combat.removedPile.push(combat.hand.splice(i, 1)[0]);
          cleansed++;
        }
      }
      if (cleansed > 0) {
        playSfx("counter");
        showToast("净化了 " + cleansed + " 张「妄念」");
      }
    } else if (def.effectKey === "pierce_dmg") {
      dealDamageToEnemy(v, true);
    } else if (def.effectKey === "curse_wangnian") {
      playSfx("curse");
      spawnRingVfx(document.getElementById("player-bar"), "#b884eb");
      showToast("已祛除一张「妄念」");
    }

    if (def.removeOnPlay || inst.temp) {
      combat.removedPile.push(inst);
    } else {
      combat.discardPile.push(inst);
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

    let curseDmg = 0;
    combat.hand.forEach(c => {
      if (c.id === "wangnian") curseDmg += 3;
    });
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
    await wait(280);
    if (!combat || combat.id !== cid) return;
    await executeEnemyTurn();
  }

  async function executeEnemyTurn() {
    if (!combat) return;
    const cid = combat.id;
    const r = store.run;
    const intent = getCurrentIntent();
    let firstHitUsed = false;

    const intentEl = document.getElementById("enemy-intent");
    if (intentEl) intentEl.classList.add("firing");
    await wait(220);
    if (!combat || combat.id !== cid) return;
    if (intentEl) intentEl.classList.remove("firing");

    const triggerEnemyLunge = () => {
      const wrap = document.getElementById("enemy-card-wrap");
      if (wrap) {
        wrap.classList.remove("lunge");
        void wrap.offsetWidth;
        wrap.classList.add("lunge");
      }
    };

    const applyHit = async (rawDmg) => {
      triggerEnemyLunge();
      await wait(140);
      if (!combat || combat.id !== cid) return;

      let dmg = rawDmg;
      if (combat.activeCounter) {
        const refVal = combat.activeCounter.val;
        combat.activeCounter = null;
        playSfx("counter");
        spawnRingVfx(document.getElementById("player-bar"), "#6ee0b2");
        spawnCounterBeam();
        floatPop("🛡️ 以礼反击！", "#8ef0c9", "player");
        renderCombat();
        await wait(160);
        if (!combat || combat.id !== cid) return;
        dealDamageToEnemy(refVal, false);
        renderCombat();
        return;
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

      // 青铜镇纸 reflect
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

    if (intent.type === "attack") {
      await applyHit(intent.value);
    } else if (intent.type === "multi_attack") {
      const hits = intent.hits || 2;
      for (let i = 0; i < hits; i++) {
        await applyHit(intent.value);
        if (!combat || combat.id !== cid) return;
        if (r.hp <= 0 || combat.enemyHp <= 0) break;
        if (i < hits - 1) {
          await wait(290);
          if (!combat || combat.id !== cid) return;
        }
      }
    } else if (intent.type === "armor") {
      combat.enemyArmor += intent.value;
      playSfx("shield");
      spawnRingVfx(document.getElementById("enemy-card-wrap"), "#a7ddf5");
      floatPop("敌方护甲 +" + intent.value, "#a7ddf5", "enemy");
      renderCombat();
    } else if (intent.type === "curse") {
      for (let i = 0; i < intent.value; i++) {
        combat.drawPile.push({ uid: nextUid(), id: "wangnian", star: 1, temp: true });
      }
      playSfx("curse");
      spawnRingVfx(document.getElementById("enemy-card-wrap"), "#b884eb");
      floatPop("🌀 妄念 +" + intent.value, "#deb8ff", "player");
      showToast("敌方置入了 " + intent.value + " 张「妄念」至抽牌堆顶！");
      renderCombat();
    } else if (intent.type === "heal") {
      combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + intent.value);
      playSfx("shield");
      spawnRingVfx(document.getElementById("enemy-card-wrap"), "#8ef0c9");
      floatPop("敌方回血 +" + intent.value, "#8ef0c9", "enemy");
      renderCombat();
    }

    if (!combat || combat.id !== cid) return;
    if (checkEnemyDefeated()) return;
    if (r.hp <= 0) { onPlayerDefeated(); return; }
    if (combat.pendingBossTransform) {
      await maybeRunBossPhase2();
      if (!combat || combat.id !== cid) return;
    }

    combat.intentIndex++;
    await wait(340);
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
      let active = false, dragging = false, lastDx = 0, lastDy = 0;

      const clearHighlights = () => {
        if (enemyWrap) enemyWrap.classList.remove("target-glow");
        if (midStrip) midStrip.classList.remove("target-glow-equip");
        hintPill.classList.remove("show");
      };

      const onStart = (clientX, clientY) => {
        if (!combat || combat.busy) return;
        ensureAudio();
        active = true;
        dragging = false;
        startX = clientX;
        startY = clientY;
        lastDx = 0;
        lastDy = 0;
        startTime = Date.now();
      };

      const onMove = (clientX, clientY) => {
        if (!active || !combat || combat.busy) return;
        const dx = clientX - startX;
        const dy = clientY - startY;
        lastDx = dx;
        lastDy = dy;

        if (!dragging && Math.hypot(dx, dy) > 10) {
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
          hintPill.style.top = Math.max(88, clientY - 135) + "px";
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

        const isDragRelease = dragging && lastDy < -60;
        const isQuickTap = !dragging && moved < 14 && elapsed < 340;

        if (isDragRelease || isQuickTap) {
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
        if (e.touches.length !== 1) return;
        onStart(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      cardEl.addEventListener("touchmove", e => {
        if (!active || e.touches.length !== 1) return;
        e.preventDefault();
        onMove(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: false });
      cardEl.addEventListener("touchend", () => onEnd());
      cardEl.addEventListener("touchcancel", () => {
        active = false; dragging = false;
        cardEl.classList.remove("dragging", "drag-ready");
        cardEl.style.transform = "";
        clearHighlights();
      });

      // Desktop / mouse fallback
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
    document.getElementById("enemy-card-wrap").className = "enemy-card-wrap" + (e.isBoss ? " boss" : "");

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
    document.getElementById("enemy-quote").textContent = combat.quote || "";

    const intent = getCurrentIntent();
    const intentEl = document.getElementById("enemy-intent");
    const prefix = intent.type === "armor" ? "🛡️ " : (intent.type === "curse" ? "🌀 " : (intent.type === "heal" ? "💚 " : "⚔️ "));
    intentEl.textContent = "下回合：" + prefix + intent.label;
    intentEl.className = "enemy-intent" + (intent.type === "armor" ? " def" : (intent.type === "curse" ? " curse" : ""));

    // Equips
    const eqBox = document.getElementById("equip-slots");
    let eqHtml = "";
    for (let i = 0; i < store.run.equipSlots; i++) {
      if (combat.equips[i]) {
        const def = CARD_MAP[combat.equips[i].id];
        eqHtml += '<span class="equip-pill">🪶 ' + def.name + (combat.equips[i].star > 1 ? "★".repeat(combat.equips[i].star) : "") + '</span>';
      } else {
        eqHtml += '<span class="equip-empty">空器物槽</span>';
      }
    }
    eqBox.innerHTML = eqHtml;

    const cPill = document.getElementById("counter-pill");
    if (combat.activeCounter) {
      cPill.style.display = "inline-block";
      cPill.textContent = "🛡️ 反制 " + combat.activeCounter.val;
    } else {
      cPill.style.display = "none";
    }

    const maxAp = store.run.maxAp + (hasBlessing("canpo_liandeng") ? 1 : 0);
    document.getElementById("combat-ap").textContent = "🏮 " + combat.ap + "/" + maxAp;
    document.getElementById("combat-armor").textContent = "🛡️ " + combat.armor;
    document.getElementById("combat-piles").textContent = "抽" + combat.drawPile.length + " · 弃" + combat.discardPile.length;
    document.getElementById("btn-end-turn").disabled = combat.busy;

    // Adaptive fan hand layout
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
    playSfx("gong");

    const xpTable = DATA.meta.protagonist.xpTable;
    const nextNeed = xpTable[r.level] || 999;
    const leveledUp = r.xp >= nextNeed;
    if (leveledUp) {
      r.level++;
      r.hp = r.maxHp;
    }
    persistState();

    const afterLevel = () => {
      if (enemy.postBattleEventId) {
        openStoryEvent(enemy.postBattleEventId);
      } else {
        openCardPickModal(
          "战斗胜利 · 获 💰" + enemy.coins + " 经验+" + enemy.xp,
          enemy.defeatLine + " 从下列儒生牌中择一收入牌库：",
          false,
          () => enterExplore()
        );
      }
    };

    if (leveledUp) {
      openLevelUpModal(afterLevel);
    } else {
      afterLevel();
    }
  }

  function openLevelUpModal(onDone) {
    const r = store.run;
    playSfx("levelup");
    const pool = DATA.levelUpChoices.filter(c => !(c.id === "equip_slot" && r.equipSlots >= 4));
    const picks = shuffle(pool).slice(0, 3);
    openModal(
      '<h3 class="modal-title">✨ 境界提升 · Lv.' + r.level + '</h3>' +
      '<p class="modal-sub">生命已完全回复！请择一项永久成长：</p>' +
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
        else if (ch.id === "max_hp") { r.maxHp += 8; r.hp = r.maxHp; }
        persistState();
        playSfx("shield");
        showToast("已习得「" + ch.title + "」");
        closeModal();
        onDone();
      };
    });
  }

  function onPlayerDefeated() {
    combat = null;
    store.run.active = false;
    persistState();
    playSfx("gong");
    openModal(
      '<h3 class="modal-title">青灯熄灭 · 考途折戟</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.bg_02_temple_hall + '" alt="兰若古刹" />' +
      '<div class="dialogue-text">冷雨漫过青石阶，手中的残灯终究没能撑到天明。但你在旧梦中探明的因果，仍会留待来世重逢。</div>' +
      '<button class="btn btn-primary" id="btn-retry-run">重燃青灯（再启一局）</button>' +
      '<button class="btn btn-ghost" id="btn-defeat-home">返回主界面</button>'
    );
    document.getElementById("btn-retry-run").onclick = () => { closeModal(); startNewRun(); };
    document.getElementById("btn-defeat-home").onclick = () => { closeModal(); renderTitle(); };
  }

  // --- Deck & Codex Modals ---
  function openDeckModal() {
    const r = store.run;
    if (!r) return;
    openModal(
      '<h3 class="modal-title">当前牌库（共 ' + r.deck.length + ' 张）</h3>' +
      '<p class="modal-sub">器物槽 ' + r.equipSlots + ' 格 · 每回合抽 ' + r.drawCount + ' 张 · 初始行动力 ' + r.maxAp + '</p>' +
      '<div class="deck-grid">' +
        r.deck.map(inst => renderCardHtml(inst, {})).join("") +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-close-deck">关闭</button>'
    );
    document.getElementById("btn-close-deck").onclick = closeModal;
  }

  function openCodexModal() {
    const unlockedCount = Object.keys(store.meta.unlockedCards).length;
    const choiceCount = Object.keys(store.meta.rememberedChoices).length;
    const endings = store.meta.unlockedEndings.length > 0 ? store.meta.unlockedEndings.join("、") : "尚未达成";
    openModal(
      '<h3 class="modal-title">图鉴与旧梦记录</h3>' +
      '<div class="dialogue-text">' +
        '通关次数：<strong>' + store.meta.runsCompleted + '</strong><br>' +
        '已解锁卡牌：<strong>' + unlockedCount + ' / ' + DATA.cards.length + '</strong><br>' +
        '已探明对话因果：<strong>' + choiceCount + ' 项</strong><br>' +
        '已达成结局：<strong>' + endings + '</strong>' +
      '</div>' +
      '<button class="btn btn-ghost" id="btn-close-codex">关闭</button>'
    );
    document.getElementById("btn-close-codex").onclick = closeModal;
  }

  // --- Title Screen ---
  function renderTitle() {
    setBg("bg_01_temple_gate");
    document.getElementById("title-hero-img").src = ASSETS.char_scholar;
    const contBtn = document.getElementById("btn-continue");
    contBtn.style.display = (store.run && store.run.active) ? "block" : "none";
    switchScreen("screen-title");
  }

  // --- Subtle Rain & Ember Canvas ---
  function initRainCanvas() {
    const canvas = document.getElementById("rain-canvas");
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0;
    const drops = [];
    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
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
        d.y += d.v;
        d.x -= 0.7;
        if (d.y > h) { d.y = -d.l; d.x = Math.random() * (w + 40); }
      }
      ctx.stroke();
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // --- Wire Events ---
  document.getElementById("btn-continue").onclick = () => enterExplore();
  document.getElementById("btn-new-run").onclick = () => startNewRun();
  document.getElementById("btn-codex").onclick = () => openCodexModal();
  document.getElementById("btn-deck-e").onclick = () => openDeckModal();
  document.getElementById("btn-deck-c").onclick = () => openDeckModal();
  document.getElementById("btn-home-e").onclick = () => { persistState(); renderTitle(); };
  document.getElementById("btn-end-turn").onclick = () => endPlayerTurn();
  document.getElementById("btn-skill").onclick = () => {
    const r = store.run;
    if (!r || r.skillCd > 0) return;
    r.skillCd = DATA.meta.protagonist.skillCooldown;
    persistState();
    openCardPickModal("温故知新", "你翻阅随身书卷，顿悟新法，择一加入牌库：", false, () => enterExplore());
  };
  ["e", "c"].forEach(s => {
    document.getElementById("btn-sound-" + s).onclick = () => {
      store.soundOn = !store.soundOn;
      ensureAudio();
      syncAudioMute();
      persistState();
      updateHud(s);
    };
  });

  loadState();
  initRainCanvas();
  renderTitle();
})();
</script>
</body>
</html>`
}
