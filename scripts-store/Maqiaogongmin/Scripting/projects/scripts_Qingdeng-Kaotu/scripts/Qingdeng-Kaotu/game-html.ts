// Complete vertical-portrait WebView HTML/CSS/JS builder for 《青灯考途》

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
.codex-locked-ph { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 50% 42%, rgba(44,62,72,0.55), rgba(10,16,20,0.94)); color: rgba(212,202,175,0.45); font-size: 24px; }
.codex-ch-pills { display: flex; gap: 6px; margin: 0 0 10px; }
.codex-ch-pill { flex: 1; padding: 5px 8px; border-radius: 8px; border: 1px solid rgba(212,188,136,0.22); background: rgba(16,25,30,0.65); color: rgba(232,223,200,0.75); font-size: 12px; }
.codex-ch-pill.active { background: rgba(212,175,105,0.22); border-color: rgba(232,196,125,0.65); color: #f6e7c5; font-weight: 600; }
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
.hp-bar-ghost {
  position: absolute; top: 0; left: 0; bottom: 0;
  background: rgba(255, 236, 198, 0.85);
  transition: width 0.42s cubic-bezier(0.22, 1, 0.36, 1) 0.22s;
  z-index: 1;
}
.hp-bar-fill {
  position: relative; z-index: 2;
  height: 100%; background: linear-gradient(90deg, #b83b2e, #df6452);
  transition: width 0.22s ease;
}
.hp-bar-text { z-index: 3; }
.hud-avatar.hurt {
  animation: avatarHurtShake 0.28s ease;
  border-color: #ff5b47 !important;
  box-shadow: 0 0 12px rgba(255, 76, 56, 0.85);
  filter: brightness(1.35) saturate(1.4);
}
.hud-avatar.low-hp {
  border-color: rgba(232, 74, 58, 0.92);
  box-shadow: 0 0 10px rgba(214, 58, 44, 0.65);
  animation: lowHpPulse 1.8s ease-in-out infinite;
}
@keyframes avatarHurtShake {
  0%,100% { transform: translateX(0); }
  22% { transform: translateX(-5px) rotate(-4deg); }
  55% { transform: translateX(5px) rotate(4deg); }
  80% { transform: translateX(-2px); }
}
@keyframes lowHpPulse {
  0%,100% { box-shadow: 0 0 6px rgba(214, 58, 44, 0.45); }
  50% { box-shadow: 0 0 14px rgba(255, 86, 66, 0.9); }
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
.enemy-flash.on { animation: hitFlash 0.28s ease; }
@keyframes hitFlash {
  0% { opacity: 0.78; background: #ffffff; }
  35% { opacity: 0.48; background: #ff4e3b; }
  100% { opacity: 0; background: #ff4e3b; }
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
.enemy-hp-ghost {
  position: absolute; top: 0; left: 0; bottom: 0;
  background: rgba(255, 236, 198, 0.88);
  transition: width 0.44s cubic-bezier(0.22, 1, 0.36, 1) 0.22s;
  z-index: 1;
}
.enemy-hp-fill {
  position: relative; z-index: 2;
  height: 100%; background: linear-gradient(90deg, #9d2f24, #d95a49); transition: width 0.22s ease;
}
.enemy-hp-txt {
  position: absolute; inset: 0; z-index: 3; text-align: center; font-size: 10.5px; line-height: 13px;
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
.card-item.type-mana { border-color: #4db8ff; }
.card-item.type-spell { border-color: #b47cff; }
.card-cost.mana-cost { border-color: #5ac8ff; color: #b8ecff; background: rgba(12,32,52,0.92); }
.mana-badge {
  padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 700;
  background: rgba(60,155,230,0.22); border: 1px solid rgba(90,200,255,0.65); color: #9de4ff;
  white-space: nowrap;
}
.dodge-badge {
  padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 700;
  background: rgba(90,210,165,0.22); border: 1px solid rgba(110,235,185,0.65); color: #96ffd8;
  white-space: nowrap;
}
.status-chip.bleed { color: #ff8c9e; border-color: rgba(255,110,130,0.65); background: rgba(65,16,24,0.88); }
.status-chip.burn { color: #ffad66; border-color: rgba(255,140,60,0.7); background: rgba(70,26,12,0.88); }
.status-chip.chill { color: #9de8ff; border-color: rgba(115,215,255,0.7); background: rgba(14,42,58,0.88); }
.class-strip {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; width: 100%; max-width: 390px;
}
.class-pill {
  display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 4px;
  border-radius: 10px; background: rgba(12,20,25,0.78); border: 1.5px solid rgba(255,255,255,0.14);
  cursor: pointer; transition: all 0.18s ease;
}
.class-pill img { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; border: 1.5px solid rgba(255,255,255,0.25); }
.class-pill span { font-size: 11px; font-weight: 700; color: #cfd8db; }
.class-pill.active { border-color: var(--gold); background: rgba(34,46,42,0.92); box-shadow: 0 0 12px rgba(224,190,124,0.32); }
.class-pill.active span { color: #ffe7b3; }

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
  position: fixed; width: 7px; height: 7px; border-radius: 50%;
  margin: -3.5px 0 0 -3.5px;
  pointer-events: none; z-index: 49;
  animation: sparkFly 0.42s ease-out forwards;
}
@keyframes sparkFly {
  from { box-shadow: var(--start); opacity: 1; }
  to { box-shadow: var(--end); opacity: 0; }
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
  white-space: nowrap; letter-spacing: 0.5px;
  text-shadow: -1.5px -1.5px 0 rgba(0,0,0,0.92), 1.5px -1.5px 0 rgba(0,0,0,0.92),
               -1.5px 1.5px 0 rgba(0,0,0,0.92), 1.5px 1.5px 0 rgba(0,0,0,0.92),
               0 3px 10px rgba(0,0,0,0.95);
  animation: floatUp 1.45s cubic-bezier(0.2, 0.85, 0.3, 1) forwards;
}
.float-pop.big {
  font-size: 26px; font-weight: 900; z-index: 54;
}
@keyframes floatUp {
  0% { opacity: 0; transform: translate(-50%, 10px) scale(0.72); }
  13% { opacity: 1; transform: translate(-50%, -6px) scale(1.18); }
  25% { opacity: 1; transform: translate(-50%, -10px) scale(1.0); }
  66% { opacity: 1; transform: translate(-50%, -18px) scale(1.0); }
  100% { opacity: 0; transform: translate(-50%, -56px) scale(0.92); }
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
.talent-row .btn { flex-shrink: 0; white-space: nowrap; }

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
      <div class="title-badge">聊斋志异 · 青灯夜行</div>
      <h1 class="title-main">青灯考途</h1>
      <div id="title-chapter-sub" class="title-sub">第一章 · 暮雨兰若</div>
    </div>

    <div id="chapter-pills" class="tier-pills" style="width:100%;max-width:348px;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:4px;"></div>
    <div id="class-strip" class="class-strip"></div>
    <div class="hero-card">
      <img id="title-hero-img" class="hero-portrait" alt="沈青崖" />
      <div class="hero-info">
        <h3 id="title-hero-name">儒生 · 沈青崖</h3>
        <span id="title-hero-tag" class="hero-tag">文房器物 / 浩然叠甲 / 狂笔破绽</span>
        <p id="title-hero-desc">赴京赶考误入兰若古刹。凭文房器物、青灯破招与随身符囊步步前行，勘破荒寺秘辛。</p>
      </div>
    </div>

    <div class="tier-strip">
      <div id="tier-pills" class="tier-pills"></div>
      <div id="tier-desc" class="tier-desc">常世难度，完整体验兰若古刹一程。</div>
    </div>

    <div class="title-actions">
      <button id="btn-continue" class="btn btn-primary" style="display:none;">继续上次考途</button>
      <button id="btn-new-run" class="btn btn-primary">执灯启程</button>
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
              <div id="hud-hp-ghost-e" class="hp-bar-ghost" style="width:100%"></div>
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
              <div id="hud-hp-ghost-c" class="hp-bar-ghost" style="width:100%"></div>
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
            <div id="enemy-hp-ghost" class="enemy-hp-ghost" style="width:100%"></div>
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
            <span id="combat-mana" class="mana-badge" style="display:none;">✨ 0/0</span>
            <span id="combat-armor" class="armor-badge">🛡️ 0</span>
            <span id="combat-dodge" class="dodge-badge" style="display:none;">💨 0</span>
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

<script id="game-assets-json" type="application/json">${assetsJson}</script>
<script>
(function() {
  document.addEventListener("contextmenu", e => { e.preventDefault(); });
  document.addEventListener("selectstart", e => { e.preventDefault(); });
  document.addEventListener("dragstart", e => { e.preventDefault(); });

  const _assetsEl = document.getElementById("game-assets-json");
  const ASSETS = _assetsEl ? JSON.parse(_assetsEl.textContent || "{}") : {};
  if (_assetsEl) _assetsEl.remove();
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
    counter: "反制", special: "符箓", curse: "诅咒",
    mana: "聚灵", spell: "符咒"
  };

  function getSelectedClassId() {
    const cid = (store && store.meta && store.meta.selectedClassId) || "rusheng";
    return (DATA.classes && DATA.classes[cid]) ? cid : "rusheng";
  }
  function getRunClassId() {
    const cid = (store && store.run && store.run.classId) || getSelectedClassId();
    return (DATA.classes && DATA.classes[cid]) ? cid : "rusheng";
  }
  function getRunClass() {
    return DATA.classes[getRunClassId()] || DATA.classes.rusheng;
  }
  function cardMatchesClass(c, cid) {
    if (!c) return false;
    if (c.classId) return c.classId === cid;
    return cid === "rusheng";
  }
  function blessingMatchesClass(b, cid) {
    if (!b) return false;
    return !b.classId || b.classId === cid;
  }
  function isPotionCard(def) {
    return !!(def && def.tags && def.tags.indexOf("potion") >= 0);
  }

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
      maxClearedTierCh2: -1,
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
    const totalArt = Object.keys(ASSETS).filter(k => !k.startsWith("vo_") && !k.startsWith("bgm_") && !k.startsWith("sfx_") && !k.endsWith("_hurt")).length;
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
    Object.keys(bgmBufferCache).forEach(k => { if (k !== key) delete bgmBufferCache[k]; });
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
    ui_click: "sfx_ui_click",
    mana: "sfx_mana",
    dodge: "sfx_dodge",
    bleed: "sfx_bleed",
    fire: "sfx_fire",
    ice: "sfx_ice",
    thunder: "sfx_thunder",
    potion: "sfx_potion",
    brew: "sfx_brew",
    poison: "sfx_poison",
    heal: "sfx_heal",
    coin: "sfx_coin"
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
        if (ASSETS && ASSETS[assetKey]) delete ASSETS[assetKey];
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
    const assetKey = SFX_KEY_MAP[kind] || (kind && String(kind).indexOf("sfx_") === 0 ? kind : null);
    if (assetKey && (sfxBufferCache[assetKey] || (ASSETS && ASSETS[assetKey]))) {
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
          if (typeof store.meta.maxClearedTierCh2 !== "number") {
            store.meta.maxClearedTierCh2 = -1;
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
  function getVoiceSpeakerId(cid) {
    return (!cid || cid === "rusheng") ? "scholar" : cid;
  }
  function buildVoiceLinesManifest() {
    const lines = [];
    const pro = DATA.meta.protagonist;
    const pv = pro.voiceLines || {};
    if (pv.skillLine) lines.push({ key: "vo_scholar_skill", speakerId: "scholar", speakerName: pro.name, cue: "skill", text: pv.skillLine });
    if (pv.lowHpLine) lines.push({ key: "vo_scholar_low_hp", speakerId: "scholar", speakerName: pro.name, cue: "low_hp", text: pv.lowHpLine });
    if (pv.victoryLine) lines.push({ key: "vo_scholar_victory", speakerId: "scholar", speakerName: pro.name, cue: "victory", text: pv.victoryLine });
    Object.values(DATA.classes || {}).forEach(cls => {
      const spk = getVoiceSpeakerId(cls.id);
      if (spk === "scholar") return;
      const cv = cls.voiceLines || {};
      const label = cls.name + " · " + pro.name;
      if (cv.skillLine) lines.push({ key: "vo_" + spk + "_skill", speakerId: spk, speakerName: label, cue: "skill", text: cv.skillLine });
      if (cv.lowHpLine) lines.push({ key: "vo_" + spk + "_low_hp", speakerId: spk, speakerName: label, cue: "low_hp", text: cv.lowHpLine });
      if (cv.victoryLine) lines.push({ key: "vo_" + spk + "_victory", speakerId: spk, speakerName: label, cue: "victory", text: cv.victoryLine });
    });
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

  function playVoice(speakerId, cue, text, onEnded) {
    if (!store.soundOn || (!speakerId && !cue)) return null;
    let voiceKey = "";
    if (cue && String(cue).indexOf("vo_") === 0) {
      voiceKey = cue;
    } else if (speakerId && String(speakerId).indexOf("vo_") === 0) {
      voiceKey = speakerId;
    } else {
      let effCue = cue;
      if (speakerId === "c2_ruyan") {
        const isP2 = !!(combat && combat.enemy && combat.enemy.id === "c2_ruyan" && combat.enemyPhase === 2);
        if (cue === "charge") effCue = isP2 ? "p2_charge" : "p1_charge";
        else if (cue === "break") effCue = isP2 ? "break_2" : "break_1";
      }
      voiceKey = "vo_" + speakerId + "_" + effCue;
    }
    if (typeof window.__VOICE_HOOK__ === "function") {
      try { window.__VOICE_HOOK__({ key: voiceKey, speakerId, cue, text: text || "" }); } catch {}
      return null;
    }
    if (ASSETS && ASSETS[voiceKey]) {
      try {
        if (activeVoiceAudio) { try { activeVoiceAudio.pause(); activeVoiceAudio.removeAttribute("src"); activeVoiceAudio.load(); } catch {} activeVoiceAudio = null; }
        const audio = new Audio(ASSETS[voiceKey]);
        activeVoiceAudio = audio;
        let settled = false;
        const finish = (endedNormally) => {
          if (settled) return;
          settled = true;
          if (activeVoiceAudio === audio) {
            activeVoiceAudio = null;
            setBgmDuck(false);
          }
          try { audio.removeAttribute("src"); audio.load(); } catch {}
          if (endedNormally && typeof onEnded === "function") onEnded();
        };
        audio.addEventListener("ended", () => finish(true), { once: true });
        audio.addEventListener("pause", () => finish(false), { once: true });
        audio.addEventListener("error", () => finish(true), { once: true });
        setBgmDuck(true);
        audio.play().catch(() => finish(true));
        return audio;
      } catch {
        setBgmDuck(false);
      }
    }
    return null;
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
    const audio = playVoice(speakerId, cue, text, () => {
      clearTimeout(voiceTimer);
      voiceTimer = setTimeout(() => el.classList.remove("show"), 450);
    });
    voiceTimer = setTimeout(() => el.classList.remove("show"), audio ? Math.max(durationMs || 3000, 12000) : (durationMs || 3000));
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
    popStagger[key] = (idx + 1) % 5;
    clearTimeout(popResetTimers[key]);
    popResetTimers[key] = setTimeout(() => { popStagger[key] = 0; }, 1250);
    const offsetX = [0, -30, 30, -16, 16][idx] || 0;
    const offsetY = -idx * 30;
    return { x: Math.max(44, Math.min(w - 44, x + offsetX)), y: Math.max(44, y + offsetY) };
  }

  function floatPop(text, color, target, big) {
    const pos = getAnchorPos(target || "center");
    const el = document.createElement("div");
    const isBig = big || /^(⚔️|🔥|☠️|💥|受到)\s*-?\d*/.test(String(text || ""));
    el.className = "float-pop" + (isBig ? " big" : "");
    el.textContent = text;
    el.style.color = color || "#f6ebd5";
    el.style.left = pos.x + "px";
    el.style.top = pos.y + "px";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1480);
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

    // Draw all eight sparks as circular shadows so WebKit needs only one animation per hit.
    const sparks = document.createElement("div");
    sparks.className = "vfx-spark";
    // Keep the shadow source outside the burst so its box never clips a spark.
    const offset = 100;
    sparks.style.left = (cx - offset) + "px";
    sparks.style.top = cy + "px";
    const from = [], to = [];
    for (let i = 0; i < 8; i++) {
      const color = i % 2 === 0 ? c1 : "#ffe8b6";
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const dist = 36 + Math.random() * 44;
      const dx = Math.round(Math.cos(a) * dist);
      const dy = Math.round(Math.sin(a) * dist);
      from.unshift(offset + "px 0 0 0 " + color);
      to.unshift((offset + dx) + "px " + dy + "px 0 -2.8px " + color);
    }
    sparks.style.setProperty("--start", from.join(","));
    sparks.style.setProperty("--end", to.join(","));
    vfx.appendChild(sparks);
    setTimeout(() => sparks.remove(), 440);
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

  let playerHurtUntil = 0;
  let playerHurtTimer = null;
  let enemyHurtUntil = 0;
  let enemyHurtTimer = null;

  function isPlayerLowHp() {
    const r = store.run;
    return !!(r && r.maxHp > 0 && (r.hp / r.maxHp) < 0.30);
  }

  function getPlayerPortraitSrc() {
    const cls = getRunClass();
    const wantHurt = (Date.now() < playerHurtUntil) || isPlayerLowHp();
    if (wantHurt && ASSETS[cls.hurtArt]) return ASSETS[cls.hurtArt];
    return ASSETS[cls.art] || ASSETS.char_scholar;
  }

  function getEnemyPortraitSrc() {
    if (!combat) return "";
    const e = combat.enemy;
    const isP2 = combat.enemyPhase === 2;
    const baseKey = (isP2 && e.artPhase2) ? e.artPhase2 : e.art;
    if (Date.now() < enemyHurtUntil && ASSETS[baseKey + "_hurt"]) {
      return ASSETS[baseKey + "_hurt"];
    }
    return ASSETS[baseKey];
  }

  function triggerEnemyHurtFx() {
    enemyHurtUntil = Date.now() + 480;
    const wrap = document.getElementById("enemy-card-wrap");
    const img = document.getElementById("enemy-img");
    if (img && combat) img.src = getEnemyPortraitSrc();
    clearTimeout(enemyHurtTimer);
    enemyHurtTimer = setTimeout(() => {
      if (wrap) wrap.classList.remove("hit");
      const curImg = document.getElementById("enemy-img");
      if (curImg && combat) curImg.src = getEnemyPortraitSrc();
    }, 500);
  }

  function triggerPlayerHitVfx() {
    playerHurtUntil = Date.now() + 520;
    const vig = document.getElementById("damage-vignette");
    const app = document.getElementById("app");
    vig.classList.add("flash");
    app.classList.remove("screen-shake");
    void app.offsetWidth;
    app.classList.add("screen-shake");
    setTimeout(() => vig.classList.remove("flash"), 300);

    if (combat && !combat.lowHpVoiced && store.run && store.run.hp > 0 && isPlayerLowHp()) {
      combat.lowHpVoiced = true;
      const cls = getRunClass();
      const cid = getRunClassId();
      const lowLine = cls.voiceLines && cls.voiceLines.lowHpLine;
      if (lowLine) {
        showVoiceLine(cls.name + " · 沈青崖", getVoiceSpeakerId(cid), "low_hp", lowLine, "player", 2400);
      }
    }

    const av = document.getElementById("hud-avatar-c");
    if (av) {
      av.src = getPlayerPortraitSrc();
      av.classList.remove("hurt");
      void av.offsetWidth;
      av.classList.add("hurt");
    }
    clearTimeout(playerHurtTimer);
    playerHurtTimer = setTimeout(() => {
      const av2 = document.getElementById("hud-avatar-c");
      if (av2) {
        av2.classList.remove("hurt");
        av2.src = getPlayerPortraitSrc();
      }
    }, 540);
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
    "仁心": "善念与克制的积累。仁心 ≥ 5 自动觉醒机缘「残破莲灯」；击败无相老僧时仁心 ≥ 5 且不低于执念，将叩开兰若地宫秘门，窥见仁心真结局。",
    "执念": "果决与禁忌交易的积累。击败无相老僧时执念 ≥ 4 且高于仁心，将叩开红烛地宫秘门，窥见执念真结局。",
    "灵气": "符生与丹生施放符咒、药剂所消耗的灵力。开战初具灵气（符生 6 / 丹生 4），此后每回合固定回复（符生 +4 / 丹生 +3，上限为灵气上限；主动聚灵溢出部分保留）。",
    "闪避": "抵挡敌方下一次非蓄力攻击最多 8 点伤害（消耗 1 层，溢出部分由护甲或生命承受），并触发相关闪避器物与机缘；无法躲避敌方「蓄力」重击。回合开始最多留存 2 层。",
    "流血": "敌方每次受到攻击伤害时，额外受到等同当前流血层数的穿刺伤害；敌方回合结束时层数减半。",
    "灼烧": "敌方回合结束时受到等同当前灼烧层数（受赤焰铜灯加成）的穿刺伤害，随后层数 -1。",
    "寒冷": "使敌方本回合每次攻击伤害降低等同寒冷层数（最低 1 点），敌方回合结束时清空。",
    "药剂": "丹生专属丹药牌，受药剂增幅、调合与相关机缘/器物联动加成。"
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

  function blockLethal(damage) {
    if (!combat.operaDoll || damage < store.run.hp) return false;
    combat.operaDoll = false;
    playSfx("counter");
    floatPop("🎭 替身挡下致命伤", "#ffe8b6", "player");
    return true;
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
      playSfx("heal");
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
    } else if (it.effectKey === "golden_shears") {
      combat.enemyArmor = 0;
      let cut = 0;
      for (let i = combat.hand.length - 1; i >= 0; i--) {
        if (CARD_MAP[combat.hand[i].id] && CARD_MAP[combat.hand[i].id].type === "curse") {
          combat.removedPile.push(combat.hand.splice(i, 1)[0]);
          cut++;
        }
      }
      if (combat.chargeRemain > 0 && !combat.chargeStunned) {
        combat.chargeRemain = Math.max(0, combat.chargeRemain - 10);
        if (combat.chargeRemain === 0) triggerChargeBreak("剪纸金剪");
      }
      playSfx("sfx_c2_shears_cut");
      spawnRingVfx(document.getElementById("enemy-card-wrap"), "#ffd97d");
      floatPop("✂️ 碎甲" + (cut > 0 ? " 剪" + cut + "咒" : ""), "#ffd97d", "enemy");
    } else if (it.effectKey === "osmanthus_dew") {
      r.hp = Math.min(r.maxHp, r.hp + 12);
      combat.nextTurnDrawPenalty = 0;
      combat.cleansed = true;
      combat.freshDrawUids = {};
      drawCards(2);
      playSfx("heal");
      spawnRingVfx(document.getElementById("player-bar"), "#ffe7a3");
      floatPop("🍶 +12血 抽2", "#ffe7a3", "player");
    } else if (it.effectKey === "opera_doll") {
      combat.operaDoll = true;
      gainPlayerArmor(15);
      playSfx("sfx_c2_opera_gong");
      spawnRingVfx(document.getElementById("player-bar"), "#ffe8b6");
      floatPop("🎭 替身偶 +15甲", "#ffe8b6", "player");
    }

    if (combat && combat.enemy && combat.enemy.passiveId === "c2_xuanchen_alchemy" && combat.enemyHp > 0) {
      combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + 6);
      floatPop("🏺 丹炉吸灵 +6血", "#8ef0c9", "enemy");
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
    if (id === "bl_fs_mana_crystal") store.run.maxMana = (store.run.maxMana || 0) + 4;
    else if (id === "bl_ds_mana_gourd") store.run.maxMana = (store.run.maxMana || 0) + 3;
    else if (id === "bl_ds_shadow_heart") { store.run.maxHp += 8; store.run.hp = Math.min(store.run.maxHp, store.run.hp + 8); }
    else if (id === "bl_fs_demon_codex") addCardToDeck("wangnian", 1);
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
    if (!combat || combat.cleansed) return 0;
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

  function getEffectiveCardCost(inst) {
    const def = CARD_MAP[inst.id];
    const idx = Math.max(0, Math.min(2, (inst.star || 1) - 1));
    let cost = def.cost[idx];
    if (inst.tempCostZero) return 0;
    if (combat && combat.turn === 1 && !combat.firstSpellFreeUsed && def.type === "spell" && hasBlessing("bl_fs_deer_light")) return 0;
    if (inst.tempDiscount) cost = Math.max(0, cost - inst.tempDiscount);
    return cost;
  }

  function canAffordCard(inst) {
    if (!combat || !inst) return false;
    const def = CARD_MAP[inst.id];
    if (!def) return false;
    if (def.tags && def.tags.includes("exhaust_mana")) return combat.mana > 0;
    const ct = def.costType || "ap";
    if (ct === "free") return true;
    const cost = getEffectiveCardCost(inst);
    if (ct === "mana") return combat.mana >= cost;
    return combat.ap >= cost;
  }

  function getEquipFireBonus() {
    let b = 0;
    if (combat && combat.equips) {
      combat.equips.forEach(eq => {
        const d = CARD_MAP[eq.id];
        if (d && d.effectKey === "equip_spell_fire_buff") {
          b += d.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
        }
      });
    }
    return b;
  }

  function calcSpellDmg(base) {
    let d = base + getEquipFireBonus() + (hasBlessing("bl_fs_demon_codex") ? 2 : 0);
    if (combat && combat.enemyChill > 0 && hasBlessing("bl_fs_frost_crown")) {
      d = Math.ceil(d * 1.25);
    }
    return Math.max(0, d);
  }

  function getPotionBonus(inst) {
    return (inst && inst.potionBonus ? inst.potionBonus : 0) + (hasBlessing("bl_ds_blood_sacrifice") ? 1 : 0);
  }

  function randomTempPotionCard() {
    const pool = DATA.cards.filter(c => isPotionCard(c));
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { uid: nextUid(), id: pick.id, star: 1, temp: true, tempCostZero: true };
  }

  function formatCardDesc(cardDef, star, liveCombat) {
    const idx = Math.max(0, Math.min(2, (star || 1) - 1));
    let v = cardDef.values[idx];
    const s = cardDef.secondary ? cardDef.secondary[idx] : 0;
    let desc = cardDef.descTemplate;
    const liveMult = (liveCombat && combat && cardDef.type === "attack" && combat.nextAtkDouble) ? 2 : 1;
    if (liveCombat && combat && cardDef.type === "attack") {
      const inkBonus = getEquipAtkBonus();
      const cursePenalty = countPaperCurseInHand() * 2;
      if (cardDef.effectKey !== "atk_armor_slam" && cardDef.effectKey !== "atk_per_equip" && cardDef.effectKey !== "atk_scale_turn" && cardDef.effectKey !== "atk_equip_pierce_armor") {
        v = (v > 0 ? Math.max(1, v + inkBonus - cursePenalty) : 0) * liveMult;
      }
    }
    desc = desc.replace(/\{v\}/g, String(v));
    desc = desc.replace(/\{s\}/g, String(s));
    desc = desc.replace("{s_ap}", s > 0 ? "，并 +" + s + " 行动力" : "");
    desc = desc.replace("{s_draw}", s > 0 ? "，并抽 " + s + " 张牌" : "");
    desc = desc.replace("{s_armor}", s > 0 ? "先获得 " + s + " 点浩然气，再" : "");
    desc = desc.replace("{s_arm_end}", s > 0 ? "，并获得 " + s + " 点浩然气" : "");
    desc = desc.replace("{s_eq_bonus}", s > 0 ? "（每有 1 件其他器物额外 +" + s + "）" : "");
    desc = desc.replace("{s_bolan}", s > 0 ? "（2★且本回合 0 费）" : "");
    desc = desc.replace("{s_turn_arm}", s > 0 ? "；每回合开始额外 +" + s + " 浩然气" : "");
    desc = desc.replace("{s_keep3}", (cardDef.keepAtStar3 && (star || 1) >= 3) ? "（3★不再移除）" : "（移除）");
    desc = desc.replace("{s_pierce3}", (star || 1) >= 3 ? "穿透" : "");
    if (liveCombat && combat) {
      const inkBonus = getEquipAtkBonus();
      const cursePenalty = countPaperCurseInHand() * 2;
      if (cardDef.effectKey === "atk_per_equip") {
        const tot = (combat.equips.length > 0 ? Math.max(1, combat.equips.length * v + inkBonus - cursePenalty) : 0) * liveMult;
        desc += "（当前 " + tot + "）";
      } else if (cardDef.effectKey === "atk_equip_pierce_armor") {
        const eqN = combat.equips.length;
        const totDmg = eqN > 0 ? Math.max(1, eqN * v + inkBonus - cursePenalty) * liveMult : 0;
        const totArm = eqN * s;
        desc += "（当前 " + totDmg + "伤/" + totArm + "气）";
      } else if (cardDef.effectKey === "atk_armor_slam") {
        const tot = (combat.armor + s > 0 ? Math.max(1, Math.round((combat.armor + s) * v) + inkBonus - cursePenalty) : 0) * liveMult;
        desc += "（当前 " + tot + "）";
      } else if (cardDef.effectKey === "atk_scale_turn") {
        const tot = Math.max(1, (combat.attacksPlayedThisTurn + 1) * v + inkBonus - cursePenalty) * liveMult;
        desc += "（当前 " + tot + "）";
      } else if (cardDef.effectKey === "armor_scale_turn") {
        const tot = v + (combat.armorGainsThisTurn || 0) * s;
        desc += "（当前 +" + tot + "）";
      } else if (cardDef.effectKey === "atk_per_action_played") {
        const hits = 1 + (combat.actionsPlayedThisTurn || 0);
        desc += "（当前 ×" + hits + "）";
      } else if (cardDef.effectKey === "atk_scale_coins") {
        const bonus = Math.floor((combat.coinsGainedInBattle || 0) / 10) * s;
        desc += "（当前 +" + bonus + "）";
      } else if (cardDef.effectKey === "spell_exhaust_mana_dmg") {
        const tot = calcSpellDmg(Math.ceil((combat.mana || 0) * v));
        desc += "（当前 " + tot + "）";
      } else if (cardDef.effectKey === "spell_maxhp_gain_pierce") {
        const stacks = Math.max(3, Math.floor((combat.battleMaxHpGained || 0) / 2));
        desc += "（当前 " + (stacks * v) + "）";
      } else if (cardDef.effectKey === "spell_missing_hp_pierce") {
        const miss = Math.max(0, store.run.maxHp - store.run.hp);
        const tot = Math.max(s, Math.ceil(miss * v));
        desc += "（当前 " + tot + "）";
      }
    }
    return desc;
  }

  function renderCardHtml(inst, opts) {
    const def = CARD_MAP[inst.id];
    const star = inst.star || 1;
    const cost = getEffectiveCardCost(inst);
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
          '<div class="card-cost' + (def.costType === "mana" ? ' mana-cost' : '') + '">' + (def.tags && def.tags.indexOf("exhaust_mana") >= 0 ? 'X' : cost) + '</div>' +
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

  function createChapter2Queue() {
    const act1Mid = shuffle([
      { kind: "event", eventId: "evt_c2_02_wine_test", title: "前堂暖酒", sub: "奇遇 · 桂花喜酒", art: "char_c2_wine_matron" },
      { kind: "event", eventId: "evt_c2_03_paper_sedan", title: "喜门纸轿", sub: "奇遇 · 轿帘低语", art: "char_c2_paper_servant" },
      { kind: "combat", enemyId: "c2_paper_servant", title: "喜门纸仆", sub: "妖邪 · 脆纸迎客", art: "char_c2_paper_servant" },
      { kind: "combat", enemyId: "c2_lantern_maid", title: "提灯丫鬟", sub: "妖邪 · 胭脂灯烟", art: "char_c2_lantern_maid" },
      { kind: "combat", enemyId: "c2_wine_matron", title: "劝酒喜娘", sub: "妖邪 · 强灌合卺", art: "char_c2_wine_matron" },
      { kind: "node", nodeType: "c2_tea", title: "膳房温茶", sub: "回血或增上限", art: "node_c2_tea" },
      { kind: "node", nodeType: "c2_peddler", title: "纸扎行商", sub: "购牌 / 机缘 / 符囊", art: "node_c2_peddler" }
    ]).slice(0, 3);
    const act1 = [
      { kind: "event", eventId: "evt_c2_01_cuixiu", title: "翠袖照客", sub: "序幕 · 残缺婚书", art: "char_c2_cuixiu" }
    ].concat(act1Mid, [
      { kind: "event", eventId: "evt_c2_04_reject", title: "退货", sub: "奇遇 · 屏风算盘", art: "char_c2_elite_accountant" },
      { kind: "combat", enemyId: "c2_accountant", title: "无影账房", sub: "精英 · 利滚利清算", art: "char_c2_elite_accountant", isElite: true },
      { kind: "node", nodeType: "c2_pawnshop", title: "账房典当", sub: "典当换钱 / 购婚书", art: "node_c2_pawnshop" },
      { kind: "event", eventId: "evt_c2_05_safe_home", title: "报平安", sub: "第一幕终 · 沈宅灶房", art: "char_c2_paper_qingya" }
    ]);

    const act2Mid = shuffle([
      { kind: "event", eventId: "evt_c2_08_dowry", title: "绣楼添妆", sub: "奇遇 · 妆台避墨符", art: "node_c2_embroidery" },
      { kind: "event", eventId: "evt_c2_09_opera_listen", title: "空台听曲", sub: "奇遇 · 水袖替身偶", art: "char_c2_opera_dan" },
      { kind: "event", eventId: "evt_c2_10_xuanchen", title: "故道丹烟", sub: "奇遇 · 梅园玄尘子", art: "char_c2_elite_xuanchen" },
      { kind: "event", eventId: "evt_c2_11_paper_whisper", title: "夜半纸语", sub: "奇遇 · 窗影纸郎", art: "char_c2_paper_qingya" },
      { kind: "combat", enemyId: "c2_blind_musician", title: "盲眼琴师", sub: "妖邪 · 人筋琴弦", art: "char_c2_blind_musician" },
      { kind: "combat", enemyId: "c2_fan_scholar", title: "画扇书生", sub: "妖邪 · 落第妒心", art: "char_c2_fan_scholar" },
      { kind: "combat", enemyId: "c2_opera_dan", title: "戏台花旦", sub: "妖邪 · 长袖缠风", art: "char_c2_opera_dan" },
      { kind: "node", nodeType: "c2_mirror", title: "铜镜拓影", sub: "连星级复制卡牌", art: "node_c2_mirror" }
    ]).slice(0, 4);
    const act2 = [
      { kind: "event", eventId: "evt_c2_06_rain_shelter", title: "梅园避雨", sub: "第二幕 · 翠袖密语", art: "char_c2_cuixiu" },
      { kind: "event", eventId: "evt_c2_07_fox_shadow", title: "纸梅暗影", sub: "奇遇 · 兰若旧缘", art: "char_fox" },
      { kind: "node", nodeType: "c2_embroidery", title: "残红绣案", sub: "升星 / 补全残缺婚书", art: "node_c2_embroidery" }
    ].concat(act2Mid, [
      { kind: "node", nodeType: "c2_costume_box", title: "戏台衣箱", sub: "换牌 / 暗格取银簪", art: "node_c2_costume_box" },
      { kind: "combat", enemyId: "c2_troupe_master", title: "戏骨班主", sub: "精英 · 紧锣密鼓", art: "char_c2_elite_troupe_master", isElite: true },
      { kind: "event", eventId: "evt_c2_12_hundred_mirrors", title: "百镜照心", sub: "第二幕终 · 真假纸郎", art: "char_c2_mirror_phantom" },
      { kind: "node", nodeType: "c2_poetry", title: "绣楼诗社", sub: "题诗升星 / 洗咒养气", art: "node_c2_poetry" }
    ]);

    const act3Mid = shuffle([
      { kind: "event", eventId: "evt_c2_14_measure", title: "绣房量衣", sub: "奇遇 · 海棠长明灯", art: "char_c2_elite_tailor" },
      { kind: "combat", enemyId: "c2_mirror_phantom", title: "镜中影傀", sub: "妖邪 · 铜镜反伤", art: "char_c2_mirror_phantom" },
      { kind: "node", nodeType: "c2_blood_candle", title: "喜堂血烛", sub: "禁忌交易 · 高回报", art: "node_c2_blood_candle", isDemon: true },
      { kind: "node", nodeType: "c2_stone_lamp", title: "海棠石灯", sub: "仁心祈福 / 净咒", art: "node_c2_stone_lamp" }
    ]).slice(0, 2);
    const act3 = [
      { kind: "event", eventId: "evt_c2_13_comb_hair", title: "绣楼梳头", sub: "第三幕 · 帘后木梳", art: "char_c2_boss_liu_ruyan_p1" }
    ].concat(act3Mid, [
      { kind: "event", eventId: "evt_c2_15_ledger", title: "柳氏喜账", sub: "奇遇 · 十七姑爷名录", art: "char_c2_paper_qingya" },
      { kind: "node", nodeType: "c2_well", title: "枯荷寒井", sub: "删牌 / 淘洗沾墨银簪", art: "node_c2_well" },
      { kind: "combat", enemyId: "c2_tailor", title: "金剪绣娘", sub: "精英 · 密针锁肉", art: "char_c2_elite_tailor", isElite: true },
      { kind: "node", nodeType: "c2_peddler", title: "五更纸商", sub: "决战前最终补给", art: "node_c2_peddler" },
      { kind: "event", eventId: "evt_c2_16_betrothal", title: "喜堂试聘", sub: "决战前夕 · 血烛喜堂", art: "char_c2_boss_liu_ruyan_p1" }
    ]);

    return act1.concat(act2, act3);
  }

  function difficulty(chapter, tier) {
    const mode = DATA.nightmares[tier];
    const curse = chapter === 2 ? "c2_curse_wine" : "wangnian";
    return {
      name: chapter === 2 ? mode.name.replace("兰若", "柳府") : mode.name,
      desc: (chapter === 2 ? mode.desc.replace("兰若古刹", "柳家大宅") : mode.desc)
        .replace("{hp}", mode.hpBonus).replace("{curse}", CARD_MAP[curse].name),
      curse: tier >= 2 ? curse : null
    };
  }

  function startChapter2Run(carryOver) {
    const prev = carryOver ? store.run : null;
    const cid = prev ? prev.classId : getSelectedClassId();
    const cls = DATA.classes[cid] || DATA.classes.rusheng;
    const maxCh2Unlocked = Math.min(3, (store.meta.maxClearedTierCh2 ?? -1) + 1);
    const tier = prev ? (prev.tier || 0) : Math.min(maxCh2Unlocked, store.meta.selectedTier || 0);
    const queue = createChapter2Queue();
    const table = [queue.shift(), queue.shift(), queue.shift()];
    unlockCodexScene("bg_c2_01_misty_road");
    unlockCodexScene("bg_c2_02_liu_gate");

    if (prev) {
      const healedHp = Math.max(prev.hp, Math.min(prev.maxHp, Math.ceil(prev.maxHp * 0.75)));
      store.run = {
        ...prev,
        flags: { ...prev.flags, continuedFromChapter1: true },
        active: true,
        chapter: 2,
        hp: healedHp,
        pageQueue: queue,
        table: table,
        pagesCleared: 0,
        totalPages: queue.length + table.filter(Boolean).length,
        bossSpawned: false,
        wellFreeUsed: false
      };
    } else {
      const deck = cls.starterDeck.map(id => {
        store.meta.unlockedCards[id] = true;
        return { uid: nextUid(), id: id, star: 1 };
      });
      // Give standalone Ch2 runs a Lv.4 kit (3 extra class cards, first 2 at 2★, +1 random class blessing)
      const bonusCards = randomUnlockableCards(3, false, cid);
      bonusCards.forEach((c, idx) => {
        store.meta.unlockedCards[c.id] = true;
        deck.push({ uid: nextUid(), id: c.id, star: idx < 2 ? 2 : 1 });
      });
      const curse = difficulty(2, tier).curse;
      if (curse) deck.push({ uid: nextUid(), id: curse, star: 1 });
      const initHp = cls.initHp + 18 + (hasTalent("t_hp") ? 6 : 0);
      const initCoins = cls.initCoins + 45 + (hasTalent("t_coin") ? 12 : 0);
      const initSlots = Math.min(4, cls.initEquipSlots + 1 + (hasTalent("t_slot") ? 1 : 0));
      const starterEq = deck.find(c => CARD_MAP[c.id] && CARD_MAP[c.id].type === "equip");
      const blPool = (DATA.blessings || []).filter(b => (!b.classId || b.classId === cid) && !String(b.id).startsWith("bl_c2_"));
      const starterBlessing = blPool[Math.floor(Math.random() * blPool.length)];
      unlockCodexItem("item_c2_osmanthus_dew");
      store.run = {
        active: true,
        chapter: 2,
        classId: cid,
        tier: tier,
        level: 4,
        xp: 60,
        hp: initHp,
        maxHp: initHp,
        maxAp: cls.initAp,
        maxMana: (cls.initMana || 0) > 0 ? (cls.initMana + 4) : 0,
        usesMana: (cls.initMana || 0) > 0,
        drawCount: cls.initDraw + 1,
        maxHand: cls.initMaxHand,
        equipSlots: initSlots,
        coins: initCoins,
        renxin: 1,
        zhinian: 1,
        deck: deck,
        preEquipped: starterEq ? [starterEq.uid] : [],
        pouch: ["item_c2_osmanthus_dew"],
        blessings: [],
        flags: {},
        skillCd: cls.skillCooldown,
        pageQueue: queue,
        table: table,
        pagesCleared: 0,
        totalPages: queue.length + table.filter(Boolean).length,
        bossSpawned: false,
        wellFreeUsed: false,
        slotBought: false
      };
      if (starterBlessing) grantBlessing(starterBlessing.id);
    }
    persistState();
    playSfx("sfx_c2_doors_open");
    enterExplore();
  }

  function startNewRun() {
    if ((store.meta.selectedChapter || 1) === 2) {
      startChapter2Run(false);
      return;
    }
    const cid = getSelectedClassId();
    const cls = DATA.classes[cid] || DATA.classes.rusheng;
    const tier = store.meta.selectedTier || 0;
    const deck = cls.starterDeck.map(id => {
      store.meta.unlockedCards[id] = true;
      return { uid: nextUid(), id: id, star: 1 };
    });
    const curse = difficulty(1, tier).curse;
    if (curse) deck.push({ uid: nextUid(), id: curse, star: 1 });
    const initHp = cls.initHp + (hasTalent("t_hp") ? 6 : 0);
    const initCoins = cls.initCoins + (hasTalent("t_coin") ? 12 : 0);
    const initSlots = Math.min(4, cls.initEquipSlots + (hasTalent("t_slot") ? 1 : 0));
    const starterEq = deck.find(c => CARD_MAP[c.id].type === "equip");
    const preEquipped = starterEq ? [starterEq.uid] : [];

    unlockCodexItem("cinnabar_pill");
    const queue = createChapter1Queue();
    const table = [queue.shift(), queue.shift(), queue.shift()];
    store.run = {
      active: true,
      chapter: 1,
      classId: cid,
      tier: tier,
      level: 1,
      xp: 0,
      hp: initHp,
      maxHp: initHp,
      maxAp: cls.initAp,
      maxMana: cls.initMana || 0,
      usesMana: (cls.initMana || 0) > 0,
      drawCount: cls.initDraw,
      maxHand: cls.initMaxHand,
      equipSlots: initSlots,
      coins: initCoins,
      renxin: 0,
      zhinian: 0,
      deck: deck,
      preEquipped: preEquipped,
      pouch: ["cinnabar_pill"],
      blessings: [],
      flags: {},
      skillCd: cls.skillCooldown,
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
    const avEl = document.getElementById("hud-avatar-" + suffix);
    avEl.src = getPlayerPortraitSrc();
    avEl.classList.toggle("low-hp", isPlayerLowHp());
    document.getElementById("hud-lv-" + suffix).textContent = "Lv." + r.level;
    const pct = Math.max(0, Math.min(100, Math.round((r.hp / r.maxHp) * 100)));
    const hpFill = document.getElementById("hud-hp-fill-" + suffix);
    const hpGhost = document.getElementById("hud-hp-ghost-" + suffix);
    if (hpGhost) {
      const prevGhost = parseFloat(hpGhost.style.width) || 100;
      if (pct > prevGhost) {
        hpGhost.style.transition = "none";
        hpGhost.style.width = pct + "%";
        void hpGhost.offsetWidth;
        hpGhost.style.transition = "";
      } else {
        hpGhost.style.width = pct + "%";
      }
    }
    hpFill.style.width = pct + "%";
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
      badges: [r.zhinian >= 4 ? "红烛将燃（≥4）" : "执念 ≥ 4 触动地宫秘门"],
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
    if (r.chapter === 2) {
      if (r.bossSpawned) return "bg_c2_08_wedding_hall";
      if (r.pagesCleared >= 20) return "bg_c2_07_embroidery_room";
      if (r.pagesCleared >= 15) return "bg_c2_06_mirror_corridor";
      if (r.pagesCleared >= 11) return "bg_c2_05_opera_stage";
      if (r.pagesCleared >= 8) return "bg_c2_04_plum_garden";
      if (r.pagesCleared >= 4) return "bg_c2_03_banquet_hall";
      return "bg_c2_02_liu_gate";
    }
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
    playBgm(r.bossSpawned || currentAct(r) === 3 ? "bgm_explore_early" : "bgm_explore_late");
    switchScreen("screen-explore");
    renderExplore();
  }

  function currentAct(r) {
    const second = r.chapter === 2;
    if (r.pagesCleared >= (second ? 19 : 16)) return 3;
    return r.pagesCleared >= (second ? 8 : 7) ? 2 : 1;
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
      const isC2 = r.chapter === 2;
      locEl.textContent = (isC2 ? "终局 · 血烛喜堂" : "终局 · 槐树荒祠") + tierLabel;
      progEl.textContent = isC2 ? "第二章决战" : "第一章决战";
      hintEl.textContent = isC2
        ? "八根血烛噼啪作响，红盖头下的柳如烟正等着你拜堂成亲。"
        : "古刹深处梵音低沉，无相老僧正于槐树下静候施主。";
      rowEl.className = "encounter-row boss-mode";
      rowEl.innerHTML =
        '<div class="enc-card boss combat" id="btn-boss-card">' +
          '<img class="enc-art" src="' + (isC2 ? ASSETS.char_c2_boss_liu_ruyan_p1 : ASSETS.char_monk_p1) + '" alt="' + (isC2 ? "柳如烟" : "无相老僧") + '" />' +
          '<div class="enc-overlay">' +
            '<div class="enc-top"><span class="enc-tag combat">' + (isC2 ? "第二章首领" : "第一章首领") + '</span></div>' +
            '<div class="enc-bottom">' +
              '<div class="enc-title">' + (isC2 ? "柳如烟 · 百衲新娘" : "无相老僧") + '</div>' +
              '<div class="enc-sub">点击迎战 · 蓄力破招 / 二阶变身</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.getElementById("btn-boss-card").onclick = () => startCombat(isC2 ? "c2_ruyan" : "monk_boss", -1);
    } else {
      const locations = r.chapter === 2
        ? ["第一幕 · 柳府喜门", "第二幕 · 梅园与戏台", "第三幕 · 绣楼与喜堂"]
        : ["第一幕 · 暮雨山门", "第二幕 · 藏经幽廊", "第三幕 · 槐根血祠"];
      locEl.textContent = locations[currentAct(r) - 1] + tierLabel;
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

    const cls = getRunClass();
    const skillBtn = document.getElementById("btn-skill");
    const skillSub = document.getElementById("skill-sub");
    const skillBadge = document.getElementById("skill-badge");
    const skillNameEl = skillBtn ? skillBtn.querySelector(".skill-name") : null;
    if (skillNameEl) skillNameEl.textContent = cls.skillName;
    if (r.skillCd <= 0) {
      skillBtn.disabled = false;
      skillBtn.classList.add("ready");
      skillSub.textContent = "已就绪：" + cls.skillDesc;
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
      else if (enc.nodeType === "c2_embroidery") openC2EmbroideryNode();
      else if (enc.nodeType === "c2_peddler") { unlockCodexNode("node_c2_peddler"); openShopNode(); }
      else if (enc.nodeType === "c2_well") openC2WellNode();
      else if (enc.nodeType === "c2_tea") { unlockCodexNode("node_c2_tea"); openSpringNode(); }
      else if (enc.nodeType === "c2_stone_lamp") { unlockCodexNode("node_c2_stone_lamp"); openMercyAltarNode(); }
      else if (enc.nodeType === "c2_blood_candle") { unlockCodexNode("node_c2_blood_candle"); openDemonAltarNode(); }
      else if (enc.nodeType === "c2_costume_box") openC2CostumeBoxNode();
      else if (enc.nodeType === "c2_mirror") { unlockCodexNode("node_c2_mirror"); openCopyDeskNode(); }
      else if (enc.nodeType === "c2_pawnshop") openC2PawnshopNode();
      else if (enc.nodeType === "c2_poetry") openC2PoetryNode();
    }
  }

  function hasCardInDeck(cardId) {
    return !!(store.run && store.run.deck && store.run.deck.some(c => c.id === cardId));
  }
  function removeOneCardFromDeck(cardId) {
    if (!store.run || !store.run.deck) return false;
    const idx = store.run.deck.findIndex(c => c.id === cardId);
    if (idx < 0) return false;
    store.run.deck.splice(idx, 1);
    cleanPreEquipped();
    return true;
  }

  function openC2EmbroideryNode() {
    unlockCodexNode("node_c2_embroidery");
    const r = store.run;
    const hasTorn = hasCardInDeck("item_c2_torn_contract");
    const mendCost = hasBlessing("bl_c2_abacus") ? 20 : 25;
    if (!hasTorn) { openUpgradeNode(); return; }
    openModal(
      '<h3 class="modal-title">🪡 残红绣案</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_c2_embroidery + '" alt="残红绣案" />' +
      '<div class="dialogue-text">案上摆着浆糊、针线与竹镊。你怀中的「残缺婚书」贴皮微微卷起，似乎可以在此揭开重纸、显露原本姓名。</div>' +
      '<div class="choice-list">' +
        '<button class="choice-btn" id="btn-c2-mend"' + (r.coins < mendCost ? ' disabled' : '') + '>' +
          '<div class="choice-head"><span>📜 揭皮补纸：升级为「重纸婚书」（消耗 ' + mendCost + ' 文）</span></div>' +
          '<div class="choice-hint">推进照骨银簪解谜链：查出「谢知秋」与「戏台衣箱」暗记</div>' +
        '</button>' +
        '<button class="choice-btn" id="btn-c2-emb-upg">' +
          '<div class="choice-head"><span>✨ 借烛温书：直接为一张牌升星</span></div>' +
          '<div class="choice-hint">前往常规升星界面</div>' +
        '</button>' +
      '</div>'
    );
    document.getElementById("btn-c2-mend").onclick = () => {
      if (r.coins < mendCost) return;
      r.coins -= mendCost;
      removeOneCardFromDeck("item_c2_torn_contract");
      addCardToDeck("item_c2_layered_contract", 1);
      playSfx("sfx_c2_paper_tear");
      persistState();
      showToast("揭开重纸！底页赫然写着「谢知秋 · 戏台衣箱」！");
      closeModal();
      enterExplore();
    };
    document.getElementById("btn-c2-emb-upg").onclick = () => { closeModal(); openUpgradeNode(); };
  }

  function openC2CostumeBoxNode() {
    unlockCodexNode("node_c2_costume_box");
    const hasLayered = hasCardInDeck("item_c2_layered_contract");
    if (!hasLayered) { openSutraExchangeNode(); return; }
    openModal(
      '<h3 class="modal-title">🎭 戏台衣箱</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_c2_costume_box + '" alt="戏台衣箱" />' +
      '<div class="dialogue-text">后台漆木衣箱散发着陈年樟脑味。按照「重纸婚书」背面的暗记，你在箱底夹层摸到了一处隐蔽机括！</div>' +
      '<div class="choice-list">' +
        '<button class="choice-btn" id="btn-c2-box-pin">' +
          '<div class="choice-head"><span>🧷 开启夹层：以「重纸婚书」换取「沾墨银簪」</span></div>' +
          '<div class="choice-hint">推进照骨银簪解谜链：再至「枯荷寒井」淘洗即可觉醒神器</div>' +
        '</button>' +
        '<button class="choice-btn" id="btn-c2-box-swap">' +
          '<div class="choice-head"><span>📜 翻检行头：以旧牌置换随机秘卷</span></div>' +
          '<div class="choice-hint">前往常规换牌界面</div>' +
        '</button>' +
      '</div>'
    );
    document.getElementById("btn-c2-box-pin").onclick = () => {
      removeOneCardFromDeck("item_c2_layered_contract");
      addCardToDeck("item_c2_inked_hairpin", 1);
      playSfx("sfx_c2_opera_gong");
      persistState();
      showToast("取出沾满黑墨的「沾墨银簪」！去枯荷寒井洗净它吧");
      closeModal();
      enterExplore();
    };
    document.getElementById("btn-c2-box-swap").onclick = () => { closeModal(); openSutraExchangeNode(); };
  }

  function openC2WellNode() {
    unlockCodexNode("node_c2_well");
    const hasPin = hasCardInDeck("item_c2_inked_hairpin");
    if (!hasPin) { openWellNode(); return; }
    openModal(
      '<h3 class="modal-title">🪷 枯荷寒井</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_c2_well + '" alt="枯荷寒井" />' +
      '<div class="dialogue-text">井水冷冽如霜，浮满焦黑枯荷。你将「沾墨银簪」探入水面，漆黑怨墨竟如游蛇般散入井底，露出一支清光流转的古银簪！</div>' +
      '<div class="choice-list">' +
        '<button class="choice-btn" id="btn-c2-wash-pin">' +
          '<div class="choice-head"><span>✨ 淘洗银簪：觉醒永久机缘【照骨银簪】</span></div>' +
          '<div class="choice-hint">移除沾墨银簪，获得神器「照骨银簪」（首牌破甲+2破绽，战后直通镜湖喜棺）</div>' +
        '</button>' +
        '<button class="choice-btn" id="btn-c2-well-del">' +
          '<div class="choice-head"><span>🌊 投井删牌：精简牌库</span></div>' +
          '<div class="choice-hint">前往常规删牌界面</div>' +
        '</button>' +
      '</div>'
    );
    document.getElementById("btn-c2-wash-pin").onclick = () => {
      removeOneCardFromDeck("item_c2_inked_hairpin");
      grantBlessing("bl_c2_silver_hairpin");
      playSfx("sfx_c2_water_ripple");
      persistState();
      showToast("✨ 觉醒神器「照骨银簪」！镜湖喜棺之秘已为你敞开");
      closeModal();
      enterExplore();
    };
    document.getElementById("btn-c2-well-del").onclick = () => { closeModal(); openWellNode(); };
  }

  function openC2PawnshopNode() {
    unlockCodexNode("node_c2_pawnshop");
    const r = store.run;
    const needContract = !r.flags.c2_got_contract && !hasCardInDeck("item_c2_torn_contract") && !hasCardInDeck("item_c2_layered_contract") && !hasCardInDeck("item_c2_inked_hairpin") && !hasBlessing("bl_c2_silver_hairpin");
    const contractPrice = hasBlessing("bl_c2_abacus") ? 16 : 20;
    const pouchPrice = hasBlessing("bl_c2_abacus") ? 18 : 22;
    openModal(
      '<h3 class="modal-title">🧮 账房典当</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_c2_pawnshop + '" alt="账房典当" />' +
      '<div class="dialogue-text">铁栅后一双枯瘦白手拨动算盘：「活人当寿，死人当皮——姑爷今天想典当哪张旧牌，还是买些保命物件？」</div>' +
      '<div class="choice-list">' +
        (needContract ? '<button class="choice-btn" id="btn-c2-buy-contract"' + (r.coins < contractPrice ? ' disabled' : '') + '><div class="choice-head"><span>📜 赎买「残缺婚书」（' + contractPrice + ' 文）</span></div><div class="choice-hint">开启照骨银簪解谜链</div></button>' : '') +
        '<button class="choice-btn" id="btn-c2-pawn-card"' + (r.deck.length <= 5 ? ' disabled' : '') + '>' +
          '<div class="choice-head"><span>💰 典当 1 张旧牌换取 24 文铜钱</span></div>' +
          '<div class="choice-hint">随机典当牌库中最旧的一张非核心牌（当前牌库 ' + r.deck.length + ' 张）</div>' +
        '</button>' +
        '<button class="choice-btn" id="btn-c2-pawn-item"' + (r.coins < pouchPrice ? ' disabled' : '') + '>' +
          '<div class="choice-head"><span>✂️ 购入「剪纸金剪」（' + pouchPrice + ' 文）</span></div>' +
          '<div class="choice-hint">碎敌全甲并剪除手牌全部诅咒</div>' +
        '</button>' +
        '<button class="choice-btn" id="btn-c2-pawn-leave"><div class="choice-head"><span>转身离去</span></div><div class="choice-hint">不与账房交易</div></button>' +
      '</div>'
    );
    const bc = document.getElementById("btn-c2-buy-contract");
    if (bc) bc.onclick = () => {
      if (r.coins < contractPrice) return;
      r.coins -= contractPrice;
      r.flags.c2_got_contract = true;
      addCardToDeck("item_c2_torn_contract", 1);
      playSfx("sfx_c2_abacus_clack");
      persistState();
      showToast("购得「残缺婚书」！");
      closeModal();
      enterExplore();
    };
    document.getElementById("btn-c2-pawn-card").onclick = () => {
      if (r.deck.length <= 5) return;
      const idx = r.deck.findIndex(c => CARD_MAP[c.id] && CARD_MAP[c.id].type !== "special");
      if (idx >= 0) {
        const rem = r.deck.splice(idx, 1)[0];
        r.coins += 24;
        cleanPreEquipped();
        playSfx("coin");
        persistState();
        showToast("典当「" + CARD_MAP[rem.id].name + "」，获 24 文铜钱！");
      }
      closeModal();
      enterExplore();
    };
    document.getElementById("btn-c2-pawn-item").onclick = () => {
      if (r.coins < pouchPrice) return;
      r.coins -= pouchPrice;
      addConsumableToPouch("item_c2_golden_shears");
      playSfx("sfx_c2_shears_cut");
      persistState();
      showToast("购得「剪纸金剪」！");
      closeModal();
      enterExplore();
    };
    document.getElementById("btn-c2-pawn-leave").onclick = () => { closeModal(); enterExplore(); };
  }

  function openC2PoetryNode() {
    unlockCodexNode("node_c2_poetry");
    const r = store.run;
    openModal(
      '<h3 class="modal-title">🖋️ 绣楼诗社</h3>' +
      '<img class="dialogue-art" src="' + ASSETS.node_c2_poetry + '" alt="绣楼诗社" />' +
      '<div class="dialogue-text">几案上笔墨犹湿，墙上挂满前任姑爷们留下的绝命残诗。你提笔蘸墨，决定以诗养气还是点睛牌卷。</div>' +
      '<div class="choice-list">' +
        '<button class="choice-btn" id="btn-c2-poet-upg">' +
          '<div class="choice-head"><span>✨ 题诗点睛：为任意卡牌升星</span></div>' +
          '<div class="choice-hint">选择一张未满星的卡牌提升星级</div>' +
        '</button>' +
        '<button class="choice-btn" id="btn-c2-poet-cleanse">' +
          '<div class="choice-head"><span>🌿 吟诗正心：最大生命 +5，回复 10 血并净化 1 张诅咒</span></div>' +
          '<div class="choice-hint">稳固心神，备战后院凶局</div>' +
        '</button>' +
      '</div>'
    );
    document.getElementById("btn-c2-poet-upg").onclick = () => { closeModal(); openUpgradeNode(); };
    document.getElementById("btn-c2-poet-cleanse").onclick = () => {
      r.maxHp += 5;
      r.hp = Math.min(r.maxHp, r.hp + 10);
      const cIdx = r.deck.findIndex(c => CARD_MAP[c.id] && CARD_MAP[c.id].type === "curse");
      if (cIdx >= 0) { r.deck.splice(cIdx, 1); cleanPreEquipped(); }
      playSfx("heal");
      persistState();
      showToast("吟诗正心：最大生命 +5，气血回复！");
      closeModal();
      enterExplore();
    };
  }

  // --- Functional Nodes ---
  function randomUnlockableCards(count, useAffinity, cidOverride) {
    const cid = cidOverride || getRunClassId();
    const pool = DATA.cards.filter(c => (c.unlockable || c.starter) && cardMatchesClass(c, cid));
    if (useAffinity && store.run && (store.run.flags?.continuedFromChapter1 || currentAct(store.run) >= 2) && count >= 2) {
      const counts = {};
      (store.run.deck || []).forEach(inst => {
        const d = CARD_MAP[inst.id];
        if (d && d.archetype) counts[d.archetype] = (counts[d.archetype] || 0) + 1;
      });
      let topArch = null, topN = 0;
      Object.keys(counts).forEach(a => {
        if (counts[a] > topN) { topN = counts[a]; topArch = a; }
      });
      if (topArch && topN >= 2) {
        const archPool = shuffle(pool.filter(c => c.archetype === topArch));
        if (archPool.length > 0) {
          const picked = [archPool[0]];
          const rest = shuffle(pool.filter(c => c.id !== picked[0].id)).slice(0, count - 1);
          return shuffle(picked.concat(rest));
        }
      }
    }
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
    let upgradeCount = 0;
    let tab = "upgrade"; // "upgrade" | "burn"
    const tierMult = (r.tier || 0) >= 3 ? 1.15 : ((r.tier || 0) === 2 ? 1.10 : 1);

    function getUpgradeCost(nextStar) {
      const starBase = nextStar >= 3 ? 30 : 15;
      const voucher = upgradeCount === 0 ? 15 : 0;
      const extraTax = upgradeCount >= 2 ? (upgradeCount - 1) * 5 : 0;
      return Math.max(0, Math.round((starBase - voucher + extraTax) * tierMult));
    }

    function getBurnCost() {
      const n = r.burnCount || 0;
      const bagMult = hasBlessing("bl_js_treasure_bag") ? 0.7 : 1;
      return Math.round((12 + n * 8) * tierMult * bagMult);
    }

    const renderList = () => {
      const upgradable = r.deck.filter(c => (c.star || 1) < CARD_MAP[c.id].maxStar);
      const burnCost = getBurnCost();
      const canBurnMore = r.deck.length > 5;
      const tabBar =
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
          '<button class="btn ' + (tab === "upgrade" ? "btn-primary" : "btn-ghost") + '" id="btn-tab-up">📜 温书升星</button>' +
          '<button class="btn ' + (tab === "burn" ? "btn-primary" : "btn-ghost") + '" id="btn-tab-burn">🔥 焚稿删牌（💰' + burnCost + '）</button>' +
        '</div>';

      if (tab === "upgrade") {
        const next12 = getUpgradeCost(2);
        const next23 = getUpgradeCost(3);
        const feeHint = upgradeCount === 0
          ? "本次香案赠 <strong>15 铜钱抵扣</strong>：首升 2★ 免费，首升 3★ 补差 💰" + next23 + " · 盘缠 💰 " + r.coins
          : "本次已精进 " + upgradeCount + " 次 · 盘缠 💰 " + r.coins + " · 下次升 2★ 💰" + next12 + " / 升 3★ 💰" + next23;

        openModal(
          '<h3 class="modal-title">破庙香案 · 温书精进</h3>' +
          tabBar +
          '<p class="modal-sub">' + feeHint + '</p>' +
          (upgradable.length > 0
            ? '<div class="deck-grid">' +
                upgradable.map(inst => {
                  const cur = inst.star || 1;
                  const cost = getUpgradeCost(cur + 1);
                  const tag = cur + "★→" + (cur + 1) + "★" + (cost === 0 ? " 免费" : " 💰" + cost);
                  return renderCardHtml(inst, {
                    upgradeRibbon: tag,
                    dataAttr: 'data-up-uid="' + inst.uid + '"'
                  });
                }).join("") +
              '</div>'
            : '<div class="dialogue-text" style="text-align:center;color:#9bb0b6;">所有卡牌均已臻至圆满，可切换「焚稿删牌」精简牌库。</div>') +
          '<button class="btn btn-ghost" id="btn-cancel-node">' + (upgradeCount > 0 ? "收卷离去（继续赶路）" : "暂不操作") + '</button>'
        );
        document.querySelectorAll("[data-up-uid]").forEach(el => {
          el.onclick = () => {
            const uid = el.getAttribute("data-up-uid");
            const target = r.deck.find(c => c.uid === uid);
            if (target) {
              playSfx("ui_click");
              renderConfirm(target);
            }
          };
        });
      } else {
        const burnHint = !canBurnMore
          ? "当前牌库仅剩 " + r.deck.length + " 张，至少需保留 5 张牌，无法继续焚稿。"
          : "盘缠 💰 " + r.coins + " · 本次焚稿永久移除 1 张牌需 💰" + burnCost + "（当前共 " + r.deck.length + " 张）";
        openModal(
          '<h3 class="modal-title">破庙香案 · 焚稿删牌</h3>' +
          tabBar +
          '<p class="modal-sub">' + burnHint + '</p>' +
          '<div class="deck-grid">' +
            r.deck.map(inst => renderCardHtml(inst, {
              upgradeRibbon: canBurnMore ? ("🔥 焚稿 💰" + burnCost) : "至少留5张",
              unplayable: !canBurnMore || r.coins < burnCost,
              dataAttr: 'data-burn-uid="' + inst.uid + '"'
            })).join("") +
          '</div>' +
          '<button class="btn btn-ghost" id="btn-cancel-node">收卷离去（继续赶路）</button>'
        );
        document.querySelectorAll("[data-burn-uid]").forEach(el => {
          el.onclick = () => {
            if (!canBurnMore) { showToast("牌库至少保留 5 张牌"); return; }
            if (r.coins < burnCost) { showToast("盘缠不足（需 💰" + burnCost + "）"); return; }
            const uid = el.getAttribute("data-burn-uid");
            const idx = r.deck.findIndex(c => c.uid === uid);
            if (idx < 0) return;
            const target = r.deck[idx];
            const def = CARD_MAP[target.id];
            r.coins -= burnCost;
            r.burnCount = (r.burnCount || 0) + 1;
            r.deck.splice(idx, 1);
            r.preEquipped = (r.preEquipped || []).filter(id => id !== uid);
            playSfx("curse");
            showToast("已焚毁移除「" + def.name + "」（消耗 💰" + burnCost + "）");
            persistState();
            renderList();
          };
        });
      }

      document.getElementById("btn-tab-up").onclick = () => { if (tab !== "upgrade") { tab = "upgrade"; playSfx("ui_click"); renderList(); } };
      document.getElementById("btn-tab-burn").onclick = () => { if (tab !== "burn") { tab = "burn"; playSfx("ui_click"); renderList(); } };
      document.getElementById("btn-cancel-node").onclick = () => {
        playSfx("ui_click");
        closeModal();
        enterExplore();
      };
    };

    const renderConfirm = (target) => {
      const def = CARD_MAP[target.id];
      const curStar = target.star || 1;
      const nextStar = curStar + 1;
      const curCost = def.cost[curStar - 1];
      const nextCost = def.cost[nextStar - 1];
      const nextDesc = formatCardDesc(def, nextStar, false);
      const kws = extractKeywords(nextDesc + " " + def.descTemplate, def.type === "equip" ? ["器物"] : (def.type === "counter" ? ["反制"] : []));
      const coinCost = getUpgradeCost(nextStar);
      const canAfford = r.coins >= coinCost;

      openModal(
        '<h3 class="modal-title">升星预览 · ' + def.name + '</h3>' +
        '<p class="modal-sub">当前盘缠 💰 ' + r.coins + (coinCost === 0 ? ' · 本次免费' : ' · 本次消耗 💰 ' + coinCost) + '</p>' +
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
          '<button class="btn btn-primary" id="btn-up-confirm"' + (canAfford ? '' : ' disabled') + '>' +
            (canAfford
              ? ('确认升至 ' + nextStar + '★' + (coinCost === 0 ? '（免费）' : '（💰' + coinCost + '）'))
              : ('盘缠不足（需 💰' + coinCost + '）')) +
          '</button>' +
        '</div>'
      );
      document.getElementById("btn-up-back").onclick = () => { playSfx("ui_click"); renderList(); };
      document.getElementById("btn-up-confirm").onclick = () => {
        if (r.coins < coinCost) return;
        r.coins -= coinCost;
        target.star = nextStar;
        upgradeCount++;
        playSfx("levelup");
        showToast("「" + def.name + "」升至 " + target.star + "★" + (coinCost > 0 ? "（消耗 💰" + coinCost + "）" : ""));
        persistState();
        renderList();
      };
    };

    renderList();
  }

  function openCopyDeskNode() {
    unlockCodexNode("node_copy_desk");
    const r = store.run;
    const copyable = r.deck.filter(c => CARD_MAP[c.id] && CARD_MAP[c.id].type !== "curse");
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
        persistState();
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
    let refreshCount = 0;
    let slotBoughtHere = false;
    let shopCards = [];
    let shopBlessings = [];
    let shopConsumables = [];

    const tierSurcharge = (r.tier || 0) >= 3 ? 1.15 : ((r.tier || 0) === 2 ? 1.10 : 1);
    const discount = (hasBlessing("shang_dan_ling") ? 0.75 : 1) * (hasBlessing("bl_c2_abacus") ? 0.8 : 1) * (hasTalent("t_shop") ? 0.85 : 1) * tierSurcharge;
    const calcPrice = p => Math.max(6, Math.round(p * discount));

    function getRefreshCost() {
      if (!freeRefreshUsed && hasBlessing("shang_dan_ling")) return 0;
      const base = 5 * (refreshCount + 1);
      const mult = (hasTalent("t_shop") ? 0.7 : 1) * tierSurcharge;
      return Math.max(3, Math.ceil(base * mult));
    }

    function rollStock() {
      shopBlessings = shuffle(DATA.blessings.filter(b => (b.source === "shop" || b.source === "mercy") && !hasBlessing(b.id) && blessingMatchesClass(b, getRunClassId())))
        .slice(0, 1)
        .map(b => ({ blessing: b, bought: false, price: calcPrice(b.price || 32) }));
      shopConsumables = shuffle(DATA.consumables || [])
        .slice(0, 1)
        .map(it => {
          unlockCodexItem(it.id);
          return { item: it, bought: false, price: calcPrice(it.price || 18) };
        });
      const cardSlots = 4 - shopBlessings.length - shopConsumables.length;
      shopCards = randomUnlockableCards(Math.max(2, cardSlots)).map(c => {
        const isStar2 = currentAct(r) >= 3 && (c.maxStar || 1) >= 2 && Math.random() < 0.35;
        const baseP = isStar2 ? (c.price + 12) : c.price;
        return { card: c, star: isStar2 ? 2 : 1, bought: false, price: calcPrice(baseP) };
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
            '<div class="shop-info"><div class="n">' + c.name + (item.star >= 2 ? ' ★★' : '') + '（' + TYPE_LABELS[c.type] + '）</div>' +
            '<div class="d">' + formatCardDesc(c, item.star || 1, false) + '</div></div>' +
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
      const slotBase = r.equipSlots <= 1 ? 28 : (r.equipSlots === 2 ? 38 : 48);
      if (!slotBoughtHere && r.equipSlots < 4) {
        const slotPrice = calcPrice(slotBase);
        rows +=
          '<div class="shop-row" style="border-color:rgba(90,182,147,0.5);">' +
            '<img src="' + ASSETS.card_paperweight + '" alt="扩容" />' +
            '<div class="shop-info"><div class="n">🪶 书箧暗格（器物槽 +1）</div>' +
            '<div class="d">永久增加 1 格器物装备槽（当前 ' + r.equipSlots + '/4）</div></div>' +
            '<button class="btn btn-sm btn-primary" id="btn-buy-slot"' + (r.coins < slotPrice ? " disabled" : "") + '>💰 ' + slotPrice + '</button>' +
          '</div>';
      }

      const refCost = getRefreshCost();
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
            r.coins -= entry.price; playSfx("coin");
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
            addCardToDeck(item.card.id, item.star || 1);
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
          const slotPrice = calcPrice(slotBase);
          if (r.coins >= slotPrice && r.equipSlots < 4) {
            r.coins -= slotPrice; playSfx("coin");
            r.equipSlots++;
            slotBoughtHere = true;
            persistState();
            playSfx("levelup");
            showToast("器物槽扩容至 " + r.equipSlots + " 格！");
            renderShop();
          }
        };
      }
      document.getElementById("btn-refresh-shop").onclick = () => {
        if (r.coins < refCost) return;
        r.coins -= refCost; playSfx("coin");
        if (refCost === 0) {
          freeRefreshUsed = true;
        } else {
          refreshCount++;
        }
        rollStock();
        playSfx("card_action");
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
    const healMult = (r.tier || 0) >= 3 ? 0.75 : ((r.tier || 0) === 2 ? 0.80 : ((r.tier || 0) === 1 ? 0.85 : 1));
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
        playSfx("heal");
        showToast("甘泉润心：回复 " + healAmt + " 点生命");
      }
      persistState(); closeModal(); enterExplore();
    };
    document.getElementById("spring-skip").onclick = () => { closeModal(); enterExplore(); };
  }

  function openMercyAltarNode() {
    unlockCodexNode("node_altar_mercy");
    const r = store.run;
    const pool = shuffle(DATA.blessings.filter(b => (b.source === "mercy" || b.source === "shop") && !hasBlessing(b.id) && blessingMatchesClass(b, getRunClassId()))).slice(0, 3);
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
    const demonPool = DATA.blessings.filter(b => b.source === "demon" && !hasBlessing(b.id) && blessingMatchesClass(b, getRunClassId()));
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
        const picks = shuffle(DATA.cards.filter(c => c.unlockable && c.id !== old.id && cardMatchesClass(c, getRunClassId()))).slice(0, 3);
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
    const tierMult = (r.tier || 0) >= 3 ? 1.15 : ((r.tier || 0) >= 2 ? 1.10 : 1);
    const bagMult = hasBlessing("bl_js_treasure_bag") ? 0.7 : 1;
    const fee = r.wellFreeUsed ? Math.round((12 + (r.burnCount || 0) * 8) * tierMult * bagMult) : 0;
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
          if (fee > 0) r.burnCount = (r.burnCount || 0) + 1;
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
    const healMult = (r.tier || 0) >= 3 ? 0.75 : ((r.tier || 0) === 2 ? 0.80 : ((r.tier || 0) === 1 ? 0.85 : 1));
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
      playSfx("heal");
      showToast("回复 " + healAmt + " 点生命");
      persistState(); closeModal(); enterExplore();
    };
    document.getElementById("rest-maxhp").onclick = () => {
      r.maxHp += 4; r.hp = Math.min(r.maxHp, r.hp + 4);
      playSfx("heal");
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
    const picks = randomUnlockableCards(3, true);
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
    if (ev.sfx) playSfx(ev.sfx);
    if (ev.voice) playVoice("", ev.voice, ev.body);
    if (eventId === "evt_secret_gate_mercy" || eventId === "evt_secret_gate_demon" || eventId === "evt_c2_hidden_a_intro" || eventId === "evt_c2_hidden_b_intro") {
      playBgm("bgm_explore_early");
    }
    const r = store.run;
    const curClass = getRunClassId();
    const visibleChoices = ev.choices.filter(ch => {
      if (ch.reqClass && ch.reqClass !== curClass) return false;
      if (ch.reqFlag && !(r && r.flags && r.flags[ch.reqFlag])) return false;
      if (ch.forbidFlag && (r && r.flags && r.flags[ch.forbidFlag])) return false;
      return true;
    });
    openModal(
      '<h3 class="modal-title">' + ev.title + '</h3>' +
      '<img class="dialogue-art" src="' + (ASSETS[ev.art] || ASSETS.bg_02_temple_hall) + '" alt="' + ev.speaker + '" />' +
      '<div class="dialogue-text"><strong>' + ev.speaker + '：</strong>' + ev.body + '</div>' +
      '<div class="choice-list">' +
        visibleChoices.map((ch, idx) => {
          const remembered = !!store.meta.rememberedChoices[ch.id] || !!ch.endingId || !!ch.nextEvent || ch.id.indexOf("enter_crypt") === 0 || ch.id.indexOf("c2_enter_hidden") === 0;
          const classBadge = ch.classTag ? '<span class="choice-class">' + ch.classTag + '</span>' : "";
          const hintHtml = remembered
            ? '<div class="choice-hint">' + (ch.endingId || ch.nextEvent || ch.id.indexOf("enter_crypt") === 0 || ch.id.indexOf("c2_enter_hidden") === 0 ? ch.hint : "已探明：" + ch.hint) + '</div>'
            : '<div class="choice-hint unknown">未知因果（选择后将铭记于旧梦）</div>';
          return '<button class="choice-btn" data-choice="' + idx + '"><div class="choice-head">' + classBadge + '<span>' + ch.text + '</span></div>' + hintHtml + '</button>';
        }).join("") +
      '</div>'
    );
    document.querySelectorAll("[data-choice]").forEach(btn => {
      btn.onclick = () => {
        const ch = visibleChoices[Number(btn.getAttribute("data-choice"))];
        applyDialogueChoice(ev, ch, onAfterEvent);
      };
    });
  }

  function applyDialogueChoice(ev, ch, onAfterEvent) {
    const r = store.run;
    if (ch.coins < 0 && r.coins < -ch.coins) {
      showToast("盘缠不足，需要 " + (-ch.coins) + " 文");
      return;
    }
    store.meta.rememberedChoices[ch.id] = true;
    if (ch.renxin) r.renxin += ch.renxin;
    if (ch.zhinian) r.zhinian += ch.zhinian;
    if (ch.coins) r.coins += ch.coins;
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
      } else if (ch.endingId && String(ch.endingId).indexOf("c2_end_") === 0) {
        showChapter2BlackScreenEnding(ch.endingId, ch.endingFoley, ch.reply, ch.bonusSparks || 0);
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
        '沈青崖安然走出兰若古刹（' + difficulty(r.chapter, r.tier || 0).name + '）。<br>' +
        '最终等级 <strong>Lv.' + r.level + '</strong>，仁心 <strong>' + r.renxin + '</strong>，执念 <strong>' + r.zhinian + '</strong>，牌库 <strong>' + r.deck.length + '</strong> 张，机缘 <strong>' + r.blessings.length + '</strong> 件。<br><br>' +
        '获得 <strong>✦ ' + gainedSparks + ' 点青灯星火</strong>' + (bonusSparks > 0 ? '（含地宫秘首奖励 +' + bonusSparks + '）' : '') + '，结局绘卷已收入《兰若志异录》！' +
      '</div>' +
      '<button class="btn btn-primary" id="btn-goto-ch2" style="margin-bottom:8px;">🏮 携原卡组进入第二章 · 纸郎归家</button>' +
      '<button class="btn btn-ghost" id="btn-back-title">返回主界面</button>'
    );
    document.getElementById("btn-goto-ch2").onclick = () => { closeModal(); startChapter2Run(true); };
    document.getElementById("btn-back-title").onclick = () => { closeModal(); renderTitle(); };
  }

  function showChapter2BlackScreenEnding(endingId, foleySfx, epilogueText, bonusSparks) {
    if (foleySfx) playSfx(foleySfx);
    const endingDef = (DATA.codex && DATA.codex.endings || []).find(e => e.id === endingId) || {
      id: endingId, name: "第二章终 · 纸郎归家", art: "bg_c2_11_ending_dawn_gate"
    };
    openModal(
      '<div style="background:#050608;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:24px 16px;text-align:center;">' +
        '<div style="font-size:12px;letter-spacing:3px;color:#8e9ba3;margin-bottom:8px;">天 明 余 韵</div>' +
        '<h3 class="modal-title" style="margin-bottom:14px;">' + endingDef.name + '</h3>' +
        '<div class="dialogue-text" style="text-align:left;background:transparent;border:none;padding:4px 0 18px;">' + epilogueText + '</div>' +
        '<button class="btn btn-primary" id="btn-c2-end-settle">收录结局绘卷</button>' +
      '</div>'
    );
    document.getElementById("btn-c2-end-settle").onclick = () => {
      closeModal();
      finishChapter2(endingId, bonusSparks);
    };
  }

  function finishChapter2(endingId, bonusSparks) {
    const r = store.run;
    const endingDef = (DATA.codex && DATA.codex.endings || []).find(e => e.id === endingId) || {
      id: endingId, name: "第二章 · 纸郎归家", art: "bg_c2_11_ending_dawn_gate"
    };
    if (store.meta.unlockedEndings.indexOf(endingId) < 0) {
      store.meta.unlockedEndings.push(endingId);
    }
    unlockCodexScene(endingDef.art);
    const gainedSparks = 4 + (r.tier || 0) * 2 + (bonusSparks || 0);
    store.meta.sparks = (store.meta.sparks || 0) + gainedSparks;
    store.meta.runsCompleted++;
    if ((r.tier || 0) > (store.meta.maxClearedTierCh2 ?? -1)) {
      store.meta.maxClearedTierCh2 = r.tier || 0;
    }
    r.active = false;
    persistState();
    playSfx("levelup");

    openModal(
      '<h3 class="modal-title">' + endingDef.name + '</h3>' +
      '<img class="dialogue-art" src="' + (ASSETS[endingDef.art] || ASSETS.bg_c2_11_ending_dawn_gate) + '" alt="' + endingDef.name + '" />' +
      '<div class="dialogue-text">' +
        '第二章《纸郎归家》已落幕（' + difficulty(r.chapter, r.tier || 0).name + '）。<br>' +
        '最终等级 <strong>Lv.' + r.level + '</strong>，仁心 <strong>' + r.renxin + '</strong>，执念 <strong>' + r.zhinian + '</strong>，牌库 <strong>' + r.deck.length + '</strong> 张，机缘 <strong>' + r.blessings.length + '</strong> 件。<br><br>' +
        '获得 <strong>✦ ' + gainedSparks + ' 点青灯星火</strong>' + (bonusSparks > 0 ? '（含结局奖励 +' + bonusSparks + '）' : '') + '，绘卷已收入《兰若志异录》！' +
      '</div>' +
      '<button class="btn btn-primary" id="btn-back-title-c2">返回主界面</button>'
    );
    document.getElementById("btn-back-title-c2").onclick = () => { closeModal(); renderTitle(); };
  }

  // --- Combat Engine ---
  function startCombat(enemyId, sourceSlot) {
    const baseEnemy = DATA.enemies[enemyId];
    if (!baseEnemy) { enterExplore(); return; }
    const r = store.run;
    cleanPreEquipped();
    unlockCodexEnemy(enemyId);

    const tier = r.tier || 0;
    const hpMult = 1 + DATA.nightmares[tier].hpBonus / 100;
    const isHard = !!(baseEnemy.isBoss || baseEnemy.isElite);
    const atkBonus = tier === 1 ? (isHard ? 2 : 1) : (tier === 2 ? (isHard ? 4 : 2) : (tier >= 3 ? (isHard ? 4 : 3) : 0));
    const chargeBonus = tier === 1 ? 2 : (tier === 2 ? 3 : (tier >= 3 ? 4 : 0));
    const tierArmor = baseEnemy.isBoss
      ? (tier === 1 ? 8 : (tier === 2 ? 12 : (tier >= 3 ? 16 : 0)))
      : (baseEnemy.isElite ? (tier === 1 ? 4 : (tier === 2 ? 6 : (tier >= 3 ? 8 : 0))) : 0);
    const carryBonus = r.flags?.continuedFromChapter1 && !isHard ? 24 : 0;
    const scaledHp = Math.round(baseEnemy.hp * hpMult) + carryBonus;
    const initArmor = (baseEnemy.initArmor || 0) + tierArmor;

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
      enemyStr: 0,
      enemyChargeBonus: chargeBonus,
      sourceSlot: sourceSlot,
      enemyHp: scaledHp,
      enemyMaxHp: scaledHp,
      enemyArmor: initArmor,
      enemyArmorCap: baseEnemy.passiveId === "c2_xie_passive" ? initArmor : Infinity,
      enemyVuln: 0,
      enemyPoison: 0,
      enemyBleed: 0,
      enemyBurn: 0,
      enemyChill: 0,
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
      mana: 0,
      playerDodge: 0,
      turn: 0,
      battleSkillCd: 0,
      attacksPlayedThisTurn: 0,
      actionsPlayedThisTurn: 0,
      spellsPlayedThisTurn: 0,
      potionsPlayedThisTurn: 0,
      armorGainsThisTurn: 0,
      nextAtkDouble: false,
      doubleNextCards: 0,
      doubleNextSpells: 0,
      doubleNextPotions: 0,
      nextTurnBonusAp: 0,
      nextTurnBonusDraw: 0,
      permManaRegen: 0,
      permSpellBurnBonus: 0,
      permSpellArmorBonus: 0,
      coinsGainedInBattle: 0,
      battleMaxHpGained: 0,
      battleMaxHpDelta: 0,
      lastPotionCardId: null,
      brewTriggeredThisTurn: false,
      dodgeArmorDrawCount: 0,
      vampireHealThisTurn: 0,
      firstSpellFreeUsed: false,
      cheeseTrapUsed: {},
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
    if (hasBlessing("bl_js_eagle_eye")) {
      gainPlayerDodge(2);
    }
    if (hasBlessing("bl_js_blood_oath")) {
      r.hp = Math.max(1, r.hp - 4);
      floatPop("🩸 侠客血盟 -4", "#ff7a8a", "player");
    }
    if (hasBlessing("bl_ds_blood_sacrifice")) {
      r.hp = Math.max(1, r.hp - 5);
      floatPop("🩸 放血炼丹 -5", "#ff7a8a", "player");
    }
    if (hasBlessing("bl_ds_toxic_amp")) {
      applyEnemyPoison(4);
      r.hp = Math.min(r.maxHp, r.hp + 3);
      floatPop("💚 百毒不侵 +3", "#8ef0c9", "player");
    }
    if (baseEnemy.introLine) {
      showVoiceLine(baseEnemy.name, baseEnemy.id, "intro", baseEnemy.introLine, "enemy", 3200);
    }
    startPlayerTurn();
  }

  function passiveStrengthGain() {
    const pid = combat.enemy.passiveId;
    if (pid === "c2_accountant_tax" && combat.turn % 2 === 0) return 1;
    if (pid === "c2_troupe_rhythm" && combat.attacksPlayedThisTurn === 0) return 2;
    return 0;
  }

  function getCurrentIntent() {
    const list = (combat.enemyPhase === 2 && combat.enemy.phase2Intents)
      ? combat.enemy.phase2Intents
      : combat.enemy.intents;
    const raw = list[combat.intentIndex % list.length];
    if (raw.type === "curse" || raw.type === "curse_paper") {
      return { ...raw, curseId: raw.curseId || (raw.type === "curse_paper" ? "zhaohun_zhiqian" : "wangnian") };
    }
    if (raw.type === "buff") return { ...raw, label: raw.label + " 力量+" + raw.value };
    const multi = raw.type === "multi_attack";
    if (!multi && raw.type !== "attack" && raw.type !== "charge") return raw;
    const pid = combat.enemy.passiveId;
    const bonus = combat.enemyAtkBonus + (pid === "huapi_shell" && combat.enemyArmor > 0 ? 3 : 0);
    let value = raw.value + (multi ? Math.ceil(bonus / 2) : bonus) + combat.enemyStr;
    value += passiveStrengthGain();
    const perCurse = pid === "c2_wine_force" ? 3 : (pid === "c2_ruyan_passive" && combat.enemyPhase === 2 ? 4 : 0);
    if (perCurse) value += perCurse * combat.hand.filter(c => CARD_MAP[c.id].type === "curse").length;
    const label = raw.label.replace(/ [0-9]+(×[0-9]+)?$/, "") + " " + value + (multi ? "×" + raw.hits : "");
    const intent = { ...raw, label, value };
    if (raw.type === "charge") intent.chargeThreshold = (raw.chargeThreshold || 12) + combat.enemyChargeBonus;
    return intent;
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
      const hit = veilDamage(8);
      combat.enemyHp = Math.max(0, combat.enemyHp - hit);
      floatPop("💥 破招穿刺 -" + hit, "#ffad66", "enemy");
    }
    if (combat.enemy.passiveId === "c2_xie_passive" && combat.enemyHp > 0) {
      combat.enemyArmorCap = Math.max(0, combat.enemyArmorCap - 15);
      combat.enemyArmor = Math.min(combat.enemyArmor, combat.enemyArmorCap);
      const hit = veilDamage(12);
      combat.enemyHp = Math.max(0, combat.enemyHp - hit);
      floatPop("💥 破招碎甲 护甲上限降至" + combat.enemyArmorCap + " -" + hit + "血", "#ffad66", "enemy");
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

  function gainEnemyArmor(amount, source) {
    const gain = Math.min(amount, combat.enemyArmorCap - combat.enemyArmor);
    if (gain <= 0) return;
    combat.enemyArmor += gain;
    floatPop(source + " 敌+" + gain + "甲", "#a7ddf5", "enemy");
  }

  function gainPlayerArmor(amount) {
    let val = amount;
    if (!combat.firstArmorUsedThisTurn && hasBlessing("haoran_buqin")) {
      val = Math.ceil(val * 1.5);
      combat.firstArmorUsedThisTurn = true;
    }
    combat.armor += val;
    combat.armorGainsThisTurn = (combat.armorGainsThisTurn || 0) + 1;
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
    if (combat.equips && combat.equips.length > 0 && combat.enemyHp > 0) {
      combat.equips.forEach(eq => {
        if (combat.enemyHp <= 0) return;
        const ed = CARD_MAP[eq.id];
        if (ed && ed.effectKey === "equip_armor_dmg") {
          const sv = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
          dealDamageToEnemy(sv, false, ed.name);
        }
      });
    }
  }

  function applyEnemyVuln(n) {
    if (!combat || n <= 0) return;
    combat.enemyVuln += n;
    spawnRingVfx(document.getElementById("enemy-card-wrap"), "#ffaa66");
    floatPop("🎯 破绽 +" + n, "#ffba75", "enemy");
  }

  function applyEnemyPoison(n) {
    if (!combat || n <= 0) return;
    let bonus = 0;
    if (combat.equips) {
      combat.equips.forEach(eq => {
        const ed = CARD_MAP[eq.id];
        if (ed && ed.effectKey === "equip_bonus_poison") {
          bonus += ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
        }
      });
    }
    const tot = n + bonus + (hasBlessing("bl_c2_alchemy_gourd") ? 2 : 0);
    combat.enemyPoison += tot;
    playSfx("poison");
    spawnRingVfx(document.getElementById("enemy-card-wrap"), "#73e69d");
    floatPop("☠️ 墨毒 +" + tot, "#8ff2b2", "enemy");
  }

  function applyEnemyBleed(n) {
    if (!combat || n <= 0) return;
    combat.enemyBleed += n;
    playSfx("bleed");
    spawnRingVfx(document.getElementById("enemy-card-wrap"), "#ff6b81");
    floatPop("🩸 流血 +" + n, "#ff8da0", "enemy");
  }

  function applyEnemyBurn(n) {
    if (!combat || n <= 0) return;
    const tot = n + (hasBlessing("bl_fs_fire_spirit") ? 2 : 0) + (hasBlessing("bl_c2_alchemy_gourd") ? 2 : 0);
    combat.enemyBurn += tot;
    playSfx("fire");
    spawnRingVfx(document.getElementById("enemy-card-wrap"), "#ff9f43");
    floatPop("🔥 灼烧 +" + tot, "#ffb973", "enemy");
  }

  function applyEnemyChill(n) {
    if (!combat || n <= 0) return;
    combat.enemyChill += n;
    playSfx("ice");
    spawnRingVfx(document.getElementById("enemy-card-wrap"), "#74d8ff");
    floatPop("❄️ 寒冷 +" + n, "#a6ecff", "enemy");
  }

  function gainPlayerDodge(n) {
    if (!combat || n <= 0) return;
    combat.playerDodge += n;
    playSfx("dodge");
    spawnRingVfx(document.getElementById("player-bar"), "#a8ecff");
    floatPop("💨 闪避 +" + n, "#c8f5ff", "player");
  }

  function gainPlayerMana(n) {
    if (!combat || n <= 0) return;
    combat.mana += n;
    playSfx("mana");
    spawnRingVfx(document.getElementById("combat-mana") || document.getElementById("player-bar"), "#6cc9ff");
    floatPop("💧 灵气 +" + n, "#8cd8ff", "player");
    if (combat.equips && combat.equips.length > 0 && combat.enemyHp > 0) {
      combat.equips.forEach(eq => {
        if (combat.enemyHp <= 0) return;
        const ed = CARD_MAP[eq.id];
        if (ed && ed.effectKey === "equip_mana_gain_dmg") {
          const sv = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
          let reps = 1;
          if (hasBlessing("bl_fs_cheese_trap") && !combat.cheeseTrapUsed[eq.uid]) {
            combat.cheeseTrapUsed[eq.uid] = true;
            reps = 2;
          }
          for (let r = 0; r < reps && combat.enemyHp > 0; r++) {
            dealDamageToEnemy(sv, true, ed.name);
          }
        }
      });
    }
  }

  function triggerHealEquipProc() {
    if (!combat || !combat.equips || combat.enemyHp <= 0) return;
    combat.equips.forEach(eq => {
      if (combat.enemyHp <= 0) return;
      const ed = CARD_MAP[eq.id];
      if (ed && ed.effectKey === "equip_heal_pierce_dmg") {
        const sv = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
        dealDamageToEnemy(sv, true, ed.name);
      }
    });
  }

  function healPlayerInCombat(n) {
    if (!combat || n <= 0) return;
    const r = store.run;
    const before = r.hp;
    r.hp = Math.min(r.maxHp, r.hp + n);
    const healed = r.hp - before;
    playSfx("heal");
    floatPop("💚 +" + (healed > 0 ? healed : n), "#93f0ca", "player");
    triggerHealEquipProc();
  }

  function gainBattleMaxHp(n, alsoHeal) {
    if (!combat || n <= 0) return;
    const r = store.run;
    r.maxHp += n;
    combat.battleMaxHpGained += n;
    combat.battleMaxHpDelta += n;
    if (alsoHeal) r.hp = Math.min(r.maxHp, r.hp + n);
    floatPop("❤️ 上限 +" + n, "#93f0ca", "player");
    triggerHealEquipProc();
  }

  function onPlayerHpLostInCombat() {
    if (!combat || !combat.equips) return;
    combat.equips.forEach(eq => {
      const ed = CARD_MAP[eq.id];
      if (ed && ed.effectKey === "equip_potion_maxhp") {
        const sv = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
        gainBattleMaxHp(sv, false);
      }
    });
  }

  function triggerEquipTurnStart() {
    if (!combat || combat.equips.length === 0) return;
    combat.equips.forEach(eq => {
      if (!combat || combat.enemyHp <= 0) return;
      const def = CARD_MAP[eq.id];
      const sIdx = Math.max(0, Math.min(2, (eq.star || 1) - 1));
      const v = def.values[sIdx];
      const s = def.secondary ? def.secondary[sIdx] : 0;
      let reps = 1;
      if (hasBlessing("bl_fs_cheese_trap") && !combat.cheeseTrapUsed[eq.uid]) {
        combat.cheeseTrapUsed[eq.uid] = true;
        reps = 2;
      }
      for (let rep = 0; rep < reps; rep++) {
        if (!combat || combat.enemyHp <= 0) break;
        if (def.effectKey === "equip_turn_dmg") {
          const extra = s > 0 ? Math.max(0, combat.equips.length - 1) * s : 0;
          dealDamageToEnemy(v + extra, false, def.name);
        } else if (def.effectKey === "equip_turn_armor") {
          gainPlayerArmor(v);
        } else if (def.effectKey === "equip_turn_per_equip") {
          dealDamageToEnemy(v * combat.equips.length, false, def.name);
        } else if (def.effectKey === "equip_turn_vuln") {
          applyEnemyVuln(v);
          if (s > 0) gainPlayerArmor(s);
        } else if (def.effectKey === "equip_retain_armor" && s > 0) {
          gainPlayerArmor(s);
        } else if (def.effectKey === "equip_turn_draw_ap") {
          drawCards(v);
          if (s > 0) combat.ap += s;
        } else if (def.effectKey === "equip_gen_dart") {
          for (let i = 0; i < v; i++) {
            const dart = { uid: nextUid(), id: "js_temp_dart", star: 1, temp: true, tempCostZero: true };
            combat.hand.push(dart);
            combat.freshDrawUids[dart.uid] = true;
          }
          floatPop("🎯 暗镖 +" + v, "#ffd480", "player");
        } else if (def.effectKey === "equip_turn_dodge") {
          gainPlayerDodge(v);
          if (s > 0) gainPlayerArmor(s);
        } else if (def.effectKey === "equip_turn_chill") {
          applyEnemyChill(v);
        } else if (def.effectKey === "equip_turn_draw_mana") {
          drawCards(v);
          if (s > 0) gainPlayerMana(s);
        } else if (def.effectKey === "equip_turn_gen_potion") {
          for (let i = 0; i < v; i++) {
            const pot = randomTempPotionCard();
            if (pot) {
              combat.hand.push(pot);
              combat.freshDrawUids[pot.uid] = true;
            }
          }
          floatPop("⚗️ 临时药剂 +" + v, "#8ef0c9", "player");
        }
      }
    });
  }

  async function maybeRunBossPhase2() {
    if (!combat || !combat.pendingBossTransform) return;
    const cid = combat.id;
    combat.pendingBossTransform = false;
    combat.busy = true;
    combat.enemyPhase = 2;
    const isRuyan = combat.enemy && combat.enemy.id === "c2_ruyan";
    combat.enemyArmor += isRuyan ? 25 : 10;
    if (isRuyan) {
      combat.enemyVuln = 0;
      combat.enemyPoison = 0;
      combat.enemyBurn = 0;
      combat.enemyBleed = 0;
      combat.enemyChill = 0;
      playSfx("sfx_c2_thread_snap");
    }
    combat.intentIndex = 0;
    syncChargeForCurrentIntent();
    renderCombat();
    await showBossPhase2Cutscene(combat.enemy);
    if (!combat || combat.id !== cid) return;
    combat.busy = false;
    renderCombat();
    floatPop(isRuyan ? "🩸 百衲拼魂 +25甲" : "🛡️ 枯槐护甲 +10", "#a7ddf5", "enemy");
  }

  async function startPlayerTurn() {
    if (!combat) return;
    const cid = combat.id;
    const r = store.run;
    combat.turn++;
    combat.substitute = false;
    combat.operaDoll = false;
    combat.cleansed = false;
    syncChargeForCurrentIntent();

    if (combat.turn > 1) {
      const cap = getArmorRetentionCap();
      combat.armor = Math.min(combat.armor, cap);
      if (combat.armor > 0) floatPop("🛡️ 留存 " + combat.armor, "#9be1ff", "player");
      if (combat.playerDodge > 2) combat.playerDodge = 2;
    }

    let baseAp = r.maxAp
      + (combat.turn === 1 && (getRunClassId() === "rusheng" || getRunClassId() === "jiansheng") ? 1 : 0)
      + (hasBlessing("canpo_liandeng") ? 1 : 0)
      + (hasBlessing("xie_shen_qi") ? 1 : 0)
      + (hasBlessing("bl_js_blood_oath") ? 1 : 0)
      + (combat.turn === 1 && hasBlessing("bl_js_cat_grace") ? 2 : 0)
      + (combat.nextTurnBonusAp || 0);
    combat.nextTurnBonusAp = 0;
    if (combat.enemy.passiveId === "bell_drain" && combat.equips.length === 0) {
      baseAp = Math.max(1, baseAp - 1);
      showToast("赶尸铃客「摄魂铃音」：未装备器物，本回合行动力 -1！");
    }
    combat.ap = baseAp;
    if (combat.turn === 1) {
      if (hasBlessing("bl_c2_alchemy_gourd")) {
        r.hp = Math.max(1, r.hp - 3);
        floatPop("🏺 丹炉反噬 -3血", "#ff8d7a", "player");
      }
      if (hasBlessing("bl_c2_blood_veil")) {
        combat.discardPile.push({ uid: nextUid(), id: "c2_curse_redthread", star: 1, temp: true });
        floatPop("🩸 百衲红盖头 +红线缠指", "#ff7a99", "player");
      }
      if (hasBlessing("bl_c2_fox_pouch")) {
        drawCards(2);
        floatPop("🦊 赤狐香囊 抽2", "#ffad75", "player");
      }
    }
    if (combat.enemy && combat.enemy.passiveId === "c2_xuanchen_alchemy") {
      combat.enemyArmor += 8;
      floatPop("🏺 偷天丹炉 +8甲", "#a7ddf5", "enemy");
    } else if (combat.enemy && combat.enemy.passiveId === "c2_matriarch_passive") {
      combat.enemyArmor += 10;
      floatPop("🕸️ 万丝牵傀 +10甲", "#a7ddf5", "enemy");
    }
    combat.fanCounterUsed = false;
    combat.operaSleeveUsed = false;

    if (r.usesMana) {
      const cidMana = getRunClassId();
      const capM = r.maxMana || 0;
      if (combat.turn === 1) {
        const startM = cidMana === "fusheng" ? 6 : 4;
        combat.mana = Math.min(capM, startM);
      } else {
        const regenM = cidMana === "fusheng" ? 4 : 3;
        if ((combat.mana || 0) < capM) {
          combat.mana = Math.min(capM, (combat.mana || 0) + regenM);
        }
      }
      if (combat.turn === 1 && hasBlessing("bl_fs_mana_cross")) {
        combat.mana += Math.ceil(capM * 0.5);
      }
      if (hasBlessing("bl_fs_mana_crystal")) combat.mana += 2;
      if (hasBlessing("bl_ds_blood_sacrifice")) combat.mana += 2;
      if (combat.permManaRegen > 0) combat.mana += combat.permManaRegen;
    }

    if (combat.battleSkillCd > 0) combat.battleSkillCd--;

    combat.attacksPlayedThisTurn = 0;
    combat.actionsPlayedThisTurn = 0;
    combat.spellsPlayedThisTurn = 0;
    combat.potionsPlayedThisTurn = 0;
    combat.armorGainsThisTurn = 0;
    combat.nextAtkDouble = false;
    combat.doubleNextCards = 0;
    combat.doubleNextSpells = 0;
    combat.doubleNextPotions = 0;
    combat.brewTriggeredThisTurn = false;
    combat.dodgeArmorDrawCount = 0;
    combat.vampireHealThisTurn = 0;
    combat.cheeseTrapUsed = {};
    combat.cardsPlayedThisTurn = 0;
    combat.comboDrawUsedThisTurn = false;
    combat.firstArmorUsedThisTurn = false;
    combat.mistDodgeUsed = false;
    combat.operaSleeveUsed = false;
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

    let drawN = r.drawCount + (hasBlessing("bl_js_blood_oath") ? 1 : 0) + (combat.nextTurnBonusDraw || 0);
    drawN -= combat.nextTurnDrawPenalty || 0;
    combat.nextTurnDrawPenalty = 0;
    combat.nextTurnBonusDraw = 0;
    if (combat.turn === 1) {
      if (hasTalent("t_draw")) drawN += 1;
      if (hasBlessing("shuji_zhuiyi")) drawN += 2;
      if (hasBlessing("bl_fs_deer_light")) drawN += 2;
    }
    drawCards(drawN);
    if (combat.turn === 1 && hasBlessing("bl_ds_mana_gourd")) {
      const pot = randomTempPotionCard();
      if (pot) {
        combat.hand.push(pot);
        combat.freshDrawUids[pot.uid] = true;
        floatPop("⚗️ 聚气药葫芦 +1药剂", "#8ef0c9", "player");
      }
    }

    // Hidden Boss 九尾赤魅 passive: turn start adds 1 temp 妄念 to hand
    if (combat.enemy.passiveId === "jiuwei_flame") {
      const curseCard = { uid: nextUid(), id: "wangnian", star: 1, temp: true };
      combat.hand.push(curseCard);
      combat.freshDrawUids[curseCard.uid] = true;
      triggerInkCharm();
      floatPop("🔥 赤魅塞入妄念", "#ff8ab5", "player");
    }

    if (checkEnemyDefeated()) return;
    playSfx("card");
    renderCombat();
  }

  function veilDamage(amount) {
    return hasBlessing("bl_c2_blood_veil") ? Math.ceil(amount * 1.3) : amount;
  }

  function dealDamageToEnemy(amount, pierce, label, opts) {
    if (!combat || amount <= 0) return;
    let dmg = amount;
    if (opts && opts.isAttack && hasBlessing("bl_js_sword_train")) {
      dmg += 1;
    }
    dmg = veilDamage(dmg);
    if (combat.currentCardType && combat.cardsPlayedThisTurn === 1 && hasBlessing("bl_c2_silver_hairpin")) {
      pierce = true;
    }

    if (combat.enemyVuln > 0 && !(opts && (opts.isPoison || opts.isBurn || opts.isBleed))) {
      dmg = Math.ceil(dmg * 1.5);
    }

    const pid = combat.enemy.passiveId;
    if (pid === "c2_paper_fragile" && ((opts && opts.isBurn) || combat.currentCardType === "spell")) {
      dmg = Math.ceil(dmg * 1.5);
    }
    if (pid === "c2_opera_sleeve" && !combat.operaSleeveUsed) {
      combat.operaSleeveUsed = true;
      dmg = Math.max(1, dmg - 4);
      floatPop("🎭 水袖卸力 -4", "#cfd8db", "enemy");
    }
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
    let blocked = 0;
    if (!pierce && combat.enemyArmor > 0) {
      blocked = Math.min(combat.enemyArmor, rem);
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

    const fullBlocked = (blocked > 0 && rem === 0);
    playSfx(fullBlocked ? "shield" : ((opts && opts.isPoison) ? "poison" : (opts && opts.isBleed) ? "bleed" : (opts && opts.isBurn) ? "fire" : (pierce ? "pierce" : "hit")));
    spawnSlashVfx(pierce || (opts && opts.isPoison));

    if (rem > 0) triggerEnemyHurtFx();
    const wrap = document.getElementById("enemy-card-wrap");
    const flash = document.getElementById("enemy-flash");
    if (wrap) { wrap.classList.remove("hit"); void wrap.offsetWidth; wrap.classList.add("hit"); }
    if (flash) { flash.classList.remove("on"); void flash.offsetWidth; flash.classList.add("on"); }
    if (fullBlocked) {
      floatPop("🛡️ 护甲抵挡 " + blocked, "#9ce0ff", "enemy");
    } else {
      const icon = (opts && opts.isPoison) ? "☠️ " : ((opts && opts.isBleed) ? "🩸 " : (pierce ? "🔥 " : "⚔️ "));
      const col = (opts && opts.isPoison) ? "#8ff2b2" : ((opts && opts.isBleed) ? "#ff8da0" : (pierce ? "#ffad66" : "#ff8573"));
      const popTxt = blocked > 0 ? (icon + "-" + rem + "（挡" + blocked + "）") : (icon + "-" + rem);
      floatPop(popTxt, col, "enemy");
    }

    if (opts && (opts.isPoison || opts.isBurn) && rem > 0 && hasBlessing("bl_ds_vampire_tome") && combat.vampireHealThisTurn < 3) {
      combat.vampireHealThisTurn++;
      store.run.hp = Math.min(store.run.maxHp, store.run.hp + 1);
      floatPop("🩸 噬魂 +1血", "#93f0ca", "player");
    }
    if (opts && opts.isAttack && !opts.fromBleed && combat.enemyBleed > 0 && combat.enemyHp > 0) {
      dealDamageToEnemy(combat.enemyBleed, true, "流血", { isBleed: true, fromBleed: true });
    }

    // Charge / Break damage tick
    if (combat.chargeRemain > 0 && !combat.chargeStunned && dmg > 0 && combat.enemyHp > 0) {
      combat.chargeRemain = Math.max(0, combat.chargeRemain - dmg);
      if (combat.chargeRemain === 0) {
        triggerChargeBreak();
      }
    }

    if (pid === "c2_fan_counter" && opts && opts.isAttack && !combat.fanCounterUsed && combat.enemyHp > 0) {
      combat.fanCounterUsed = true;
      combat.enemyArmor += 6;
      combat.fanNextAtkBonus = (combat.fanNextAtkBonus || 0) + 2;
      floatPop("🪭 落第妒心 +6甲 下击+2", "#a7ddf5", "enemy");
    }
    if (pid === "c2_mirror_reflect" && hadArmor && opts && opts.isAttack && combat.enemyHp > 0 && !blockLethal(3)) {
      store.run.hp = Math.max(0, store.run.hp - 3);
      triggerPlayerHitVfx();
      floatPop("🪞 铜镜反伤 -3血", "#ff8d7a", "player");
      if (store.run.hp <= 0) { onPlayerDefeated(); return; }
    }
    if (pid === "c2_matriarch_passive" && (pierce || (opts && opts.isBurn)) && combat.enemyArmor > 0) {
      combat.enemyArmor = Math.max(0, combat.enemyArmor - 6);
      floatPop("🔥 烧断红线 -6甲", "#ffad66", "enemy");
    }
    const p2Threshold = (combat.enemy.id === "c2_ruyan")
      ? 90
      : Math.floor(combat.enemyMaxHp / 2);
    if (combat.enemy.isBoss && combat.enemy.artPhase2 && combat.enemyPhase === 1 && combat.enemyHp > 0 && combat.enemyHp <= p2Threshold) {
      combat.pendingBossTransform = true;
    }
  }

  function checkEnemyDefeated() {
    if (!combat || combat.enemyHp > 0) return false;
    combat.busy = true;
    const finished = combat;
    if (finished.battleMaxHpDelta > 0 && store.run) {
      store.run.maxHp = Math.max(10, store.run.maxHp - finished.battleMaxHpDelta);
      store.run.hp = Math.min(store.run.maxHp, store.run.hp);
    }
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
    const cls = getRunClass();
    const cid = getRunClassId();
    let cd = cls.battleSkillCd || 3;
    if (cid === "jiansheng" && hasBlessing("bl_js_clock_barrel")) cd = Math.max(2, cd - 1);
    combat.battleSkillCd = cd;
    combat.freshDrawUids = {};
    playSfx("counter");
    if (cid === "jiansheng") {
      drawCards(2);
      combat.ap += 1;
      floatPop("⚡ 迅捷身法！抽2 +1行", "#ffe7b3", "player");
    } else if (cid === "fusheng") {
      gainPlayerMana(4);
      combat.doubleNextSpells += 1;
      floatPop("✨ 借法重施！下张符咒×2", "#a6ecff", "player");
    } else if (cid === "dansheng") {
      let triggered = false;
      if (combat.enemyPoison > 0 && combat.enemyHp > 0) {
        dealDamageToEnemy(combat.enemyPoison, true, "药性催化·墨毒", { isPoison: true });
        triggered = true;
      }
      if (combat.enemyBurn > 0 && combat.enemyHp > 0) {
        dealDamageToEnemy(combat.enemyBurn + getEquipFireBonus(), true, "药性催化·灼烧", { isBurn: true });
        triggered = true;
      }
      if (!triggered) {
        healPlayerInCombat(4);
        floatPop("⚗️ 药性催化！+4血", "#93f0ca", "player");
      } else {
        floatPop("⚗️ 药性催化！", "#93f0ca", "player");
      }
    } else {
      applyEnemyVuln(2);
      gainPlayerArmor(4);
      drawCards(1);
      floatPop("🏮 挑灯识破！+4甲 抽1", "#a6fff0", "player");
    }
    const skillLine = (cls.voiceLines && cls.voiceLines.skillLine) || "「青灯照幽，妖祟破绽尽显！」";
    showVoiceLine(cls.name + " · 沈青崖", getVoiceSpeakerId(cid), "skill", skillLine, "player", 2200);
    if (checkEnemyDefeated()) return;
    renderCombat();
  }

  function executePotionEffect(pDef, pStarIdx, pBonus) {
    if (!combat || combat.enemyHp <= 0) return;
    const pv = pDef.values[pStarIdx] + pBonus;
    const psRaw = pDef.secondary ? pDef.secondary[pStarIdx] : 0;
    const ps = psRaw > 0 ? psRaw + pBonus : 0;
    const ek = pDef.effectKey;
    if (ek === "potion_dmg_poison") {
      dealDamageToEnemy(calcSpellDmg(pv), false, pDef.name);
      if (combat.enemyHp > 0) applyEnemyPoison(ps);
    } else if (ek === "potion_dmg_burn") {
      dealDamageToEnemy(calcSpellDmg(pv), false, pDef.name);
      if (combat.enemyHp > 0) applyEnemyBurn(ps);
    } else if (ek === "potion_heal_armor") {
      healPlayerInCombat(pv);
      gainPlayerArmor(ps);
    } else if (ek === "potion_poison_chill") {
      applyEnemyPoison(pv);
      applyEnemyChill(ps);
    } else if (ek === "potion_vuln_poison") {
      applyEnemyVuln(pv);
      applyEnemyPoison(ps);
    } else if (ek === "potion_ap_draw") {
      combat.ap += pDef.values[pStarIdx];
      drawCards(psRaw);
      floatPop("⚗️ +" + pDef.values[pStarIdx] + "行 抽" + psRaw, "#ffe7b3", "player");
    } else if (ek === "potion_maxhp_heal") {
      gainBattleMaxHp(pv, false);
      healPlayerInCombat(ps);
    } else if (ek === "potion_shadow_maxhp") {
      dealDamageToEnemy(calcSpellDmg(pv), true, pDef.name);
      gainBattleMaxHp(ps, true);
    } else if (ek === "potion_poison_proc") {
      applyEnemyPoison(pv);
      const procs = pDef.secondary ? pDef.secondary[pStarIdx] : 1;
      for (let t = 0; t < procs && combat.enemyHp > 0; t++) {
        if (combat.enemyPoison > 0) dealDamageToEnemy(combat.enemyPoison, true, "墨毒", { isPoison: true });
      }
    }
  }

  async function playHandCard(handIdx, fromRect) {
    if (!combat || combat.busy) return;
    const cid = combat.id;
    const inst = combat.hand[handIdx];
    if (!inst) return;
    const def = CARD_MAP[inst.id];
    if (def.effectKey === "c2_curse_redthread") {
      showToast("「红线缠指」无法主动打出！");
      return;
    }
    const starIdx = Math.max(0, Math.min(2, (inst.star || 1) - 1));
    const ct = def.costType || "ap";
    const isExhaustMana = !!(def.tags && def.tags.includes("exhaust_mana"));
    const cost = getEffectiveCardCost(inst);
    if (!canAffordCard(inst)) {
      showToast((ct === "mana" || isExhaustMana) ? "灵气不足" : "行动力不足");
      return;
    }

    combat.busy = true;
    combat.currentCardType = def.type;
    const apBefore = combat.ap;
    let spentMana = 0;
    if (isExhaustMana) {
      spentMana = combat.mana;
      combat.mana = 0;
    } else if (ct === "mana") {
      if (combat.turn === 1 && !combat.firstSpellFreeUsed && def.type === "spell" && hasBlessing("bl_fs_deer_light")) {
        combat.firstSpellFreeUsed = true;
        spentMana = 0;
      } else {
        combat.mana -= cost;
        spentMana = cost;
      }
    } else if (ct !== "free") {
      combat.ap -= cost;
    }

    combat.hand.splice(handIdx, 1);
    combat.cardsPlayedThisTurn++;
    if ((store.run.tier || 0) >= 2 && combat.cardsPlayedThisTurn >= 4 && combat.enemyHp > 0) {
      gainEnemyArmor(2, "🛡️ 妖煞反噬");
    }
    if (def.type === "action") combat.actionsPlayedThisTurn++;
    if (def.type === "spell") combat.spellsPlayedThisTurn++;
    const isPot = isPotionCard(def);
    if (isPot) combat.potionsPlayedThisTurn++;
    combat.freshDrawUids = {};
    if (def.type === "attack") playSfx("card_attack");
    else if (def.type === "mana") playSfx("mana");
    else if (isPot) playSfx("potion");
    else if (def.id === "fs_hufeng_huanlei" || def.id === "fs_leiyun_fu") playSfx("thunder");
    else if (def.type === "special" || def.type === "spell") playSfx("card_spell");
    else if (def.type === "curse") playSfx("curse");
    else if (def.type !== "equip") playSfx("card_action");

    const targetEl = def.type === "equip"
      ? document.getElementById("mid-strip")
      : (def.type === "attack" || def.type === "special" || def.type === "spell")
        ? document.getElementById("enemy-card-wrap")
        : document.getElementById("player-bar");
    if (fromRect && targetEl) spawnCardFly(fromRect, targetEl, def.type);

    // Redthread recoil on attack played
    if (def.type === "attack") {
      const rtCount = combat.hand.filter(c => c.id === "c2_curse_redthread").length;
      const rtDmg = rtCount * (combat.enemy.passiveId === "c2_matriarch_passive" ? 4 : 2);
      if (!combat.cleansed && rtDmg > 0 && !blockLethal(rtDmg)) {
        store.run.hp = Math.max(0, store.run.hp - rtDmg);
        triggerPlayerHitVfx();
        floatPop("🩸 红线缠指 -" + rtDmg, "#ff7a99", "player");
        if (store.run.hp <= 0) { onPlayerDefeated(); return; }
      }
    }
    if (combat.cardsPlayedThisTurn === 1 && hasBlessing("bl_c2_silver_hairpin") && combat.enemyHp > 0) {
      applyEnemyVuln(2);
      floatPop("🧷 照骨银簪 +2破绽", "#ffe7a3", "enemy");
    }
    if (combat.cardsPlayedThisTurn === 3 && hasBlessing("bl_c2_plum_tassel") && combat.enemyHp > 0) {
      dealDamageToEnemy(7, true, "梅园剑穗");
    }
    if (def.effectKey === "c2_curse_wine" && !combat.cleansed) {
      combat.nextTurnDrawPenalty = (combat.nextTurnDrawPenalty || 0) + 1;
      floatPop("🍶 饮下迷酒（下回合抽-1）", "#deb8ff", "player");
    } else if (def.effectKey === "c2_curse_failed_scroll") {
      floatPop("🔥 焚毁落榜朱卷", "#ffad66", "player");
    } else if (def.effectKey === "c2_puzzle_draw") {
      drawCards(1);
      floatPop("📜 残缺婚书 抽1", "#ffe7a3", "player");
    } else if (def.effectKey === "c2_puzzle_armor_draw") {
      gainPlayerArmor(4);
      drawCards(1);
      floatPop("📜 重纸婚书 +4甲 抽1", "#ffe7a3", "player");
    } else if (def.effectKey === "c2_puzzle_hit_draw") {
      dealDamageToEnemy(6, true, "沾墨银簪");
      drawCards(1);
    }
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
    let atkMult = (def.type === "attack" && combat.attacksPlayedThisTurn === 2 && hasBlessing("zhusha_fengbi")) ? 2 : 1;
    if (def.type === "attack" && combat.nextAtkDouble) {
      atkMult *= 2;
      combat.nextAtkDouble = false;
    }
    if (def.type === "attack" && combat.equips) {
      combat.equips.forEach(eq => {
        const ed = CARD_MAP[eq.id];
        if (ed && ed.effectKey === "equip_double_first_atk") {
          const lim = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
          if (combat.attacksPlayedThisTurn < lim) atkMult *= 2;
        }
      });
    }
    const calcAtk = base => (base > 0 ? Math.max(1, base + inkBonus - cursePenalty) : 0) * atkMult;

    if (def.type === "equip") {
      if (combat.equips.length >= store.run.equipSlots) {
        const replaced = combat.equips.shift();
        combat.discardPile.push(replaced);
        showToast("装备槽已满，替换了「" + CARD_MAP[replaced.id].name + "」");
      }
      inst.tempCostZero = false;
      inst.tempDiscount = 0;
      combat.equips.push(inst);
      playSfx("equip");
      spawnRingVfx(document.getElementById("mid-strip"), "#e0be7c");
      floatPop("🪶 装备 " + def.name, "#f3d598", "equip");
      combat.busy = false;
      renderCombat();
      return;
    }

    let execTimes = 1;
    if ((def.type === "attack" || def.type === "action") && combat.doubleNextCards > 0) {
      combat.doubleNextCards--;
      execTimes++;
    }
    if (def.type === "spell" && combat.doubleNextSpells > 0) {
      combat.doubleNextSpells--;
      execTimes++;
    }
    if (def.type === "spell" && combat.spellsPlayedThisTurn === 3 && hasBlessing("bl_fs_twin_cast")) {
      execTimes++;
    }
    if (isPot && combat.doubleNextPotions > 0) {
      combat.doubleNextPotions--;
      execTimes++;
    }
    if (isPot && combat.turn <= 2 && combat.potionsPlayedThisTurn === 1 && hasBlessing("bl_ds_strong_brew")) {
      execTimes++;
    }

    for (let rep = 0; rep < execTimes; rep++) {
      if (!combat || combat.enemyHp <= 0) break;
      if (rep > 0) {
        floatPop("✨ 双重触发！", "#ffe28a", "player");
        await wait(160);
        if (!combat || combat.id !== cid) return;
      }

    if (def.effectKey === "dmg") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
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
      dealDamageToEnemy(calcAtk(Math.round(combat.armor * v)), false);
    } else if (def.effectKey === "atk_vuln_ap") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false);
      if (combat.enemyVuln > 0) {
        combat.ap += 1;
        if (s > 0) drawCards(s);
        floatPop(s > 0 ? "🏮 破绽返1行抽" + s : "🏮 破绽返1行", "#ffe7b3", "player");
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
      const equipPool = DATA.cards.filter(c => c.type === "equip" && (c.unlockable || c.starter));
      const pick = equipPool[Math.floor(Math.random() * equipPool.length)];
      if (pick) {
        const tc = { uid: nextUid(), id: pick.id, star: s > 0 ? 2 : 1, temp: true, tempCostZero: s > 0 };
        combat.hand.push(tc);
        combat.freshDrawUids[tc.uid] = true;
        showToast("临时生成「" + pick.name + "」" + (s > 0 ? "（2★ 0费）" : ""));
      }
    } else if (def.effectKey === "fetch_equip_trigger") {
      let fetched = null;
      let fIdx = combat.drawPile.findIndex(c => CARD_MAP[c.id].type === "equip");
      if (fIdx >= 0) fetched = combat.drawPile.splice(fIdx, 1)[0];
      else {
        fIdx = combat.discardPile.findIndex(c => CARD_MAP[c.id].type === "equip");
        if (fIdx >= 0) fetched = combat.discardPile.splice(fIdx, 1)[0];
      }
      if (fetched) {
        fetched.tempDiscount = (fetched.tempDiscount || 0) + 1;
        combat.hand.push(fetched);
        combat.freshDrawUids[fetched.uid] = true;
        floatPop("📜 检索「" + CARD_MAP[fetched.id].name + "」-1费", "#f3d598", "player");
      } else {
        showToast("牌堆与弃牌堆中暂无可检索的器物牌");
      }
      if (combat.equips.length >= 3 && combat.enemyHp > 0) {
        spawnRingVfx(document.getElementById("mid-strip"), "#e0be7c");
        triggerEquipTurnStart();
        floatPop("🪶 器物齐鸣！", "#ffe28a", "equip");
      }
    } else if (def.effectKey === "atk_equip_pierce_armor") {
      combat.attacksPlayedThisTurn++;
      const eqCnt = combat.equips.length;
      if (eqCnt > 0) {
        dealDamageToEnemy(calcAtk(eqCnt * v), true);
        gainPlayerArmor(eqCnt * s);
      } else {
        showToast("当前未装备器物");
      }
    } else if (def.effectKey === "armor_scale_turn") {
      const bonus = (combat.armorGainsThisTurn || 0) * s;
      gainPlayerArmor(v + bonus);
    } else if (def.effectKey === "ap_double_next_atk") {
      combat.ap += v;
      combat.nextAtkDouble = true;
      spawnRingVfx(document.getElementById("player-bar"), "#ffe28a");
      floatPop("⚡ +" + v + "行 下击×2", "#ffe28a", "player");
    } else if (def.effectKey === "atk_apply_vuln") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), (inst.star || 1) >= 3);
      applyEnemyVuln(s || 2);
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
    // --- Jiansheng (剑生) effectKeys ---
    } else if (def.effectKey === "atk_bleed") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
      if (combat.enemyHp > 0) applyEnemyBleed(s);
    } else if (def.effectKey === "atk_bleed_draw") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
      if (combat.enemyHp > 0) applyEnemyBleed(s);
      drawCards(1);
    } else if (def.effectKey === "atk_bonus_if_dodge") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
      if (combat.playerDodge > 0 && combat.enemyHp > 0) {
        dealDamageToEnemy(s, true, "借势穿刺", { isAttack: true });
      }
    } else if (def.effectKey === "atk_gain_dodge") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
      gainPlayerDodge(s);
    } else if (def.effectKey === "atk_multi") {
      combat.attacksPlayedThisTurn++;
      for (let h = 0; h < (s || 2) && combat.enemyHp > 0; h++) {
        dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
        if (h < (s || 2) - 1 && combat.enemyHp > 0) { await wait(120); if (!combat || combat.id !== cid) return; }
      }
    } else if (def.effectKey === "atk_multi_bleed") {
      combat.attacksPlayedThisTurn++;
      for (let h = 0; h < (s || 2) && combat.enemyHp > 0; h++) {
        dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
        if (combat.enemyHp > 0) applyEnemyBleed(1);
        if (h < (s || 2) - 1 && combat.enemyHp > 0) { await wait(120); if (!combat || combat.id !== cid) return; }
      }
    } else if (def.effectKey === "atk_multi_trigger_bleed") {
      combat.attacksPlayedThisTurn++;
      for (let h = 0; h < (s || 3) && combat.enemyHp > 0; h++) {
        dealDamageToEnemy(calcAtk(v), true, def.name, { isAttack: true });
        if (h < (s || 3) - 1 && combat.enemyHp > 0) { await wait(120); if (!combat || combat.id !== cid) return; }
      }
    } else if (def.effectKey === "atk_per_action_played") {
      combat.attacksPlayedThisTurn++;
      const hits = 1 + (combat.actionsPlayedThisTurn || 0);
      for (let h = 0; h < hits && combat.enemyHp > 0; h++) {
        dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
        if (h < hits - 1 && combat.enemyHp > 0) { await wait(100); if (!combat || combat.id !== cid) return; }
      }
    } else if (def.effectKey === "atk_poison") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), false, def.name, { isAttack: true });
      if (combat.enemyHp > 0) applyEnemyPoison(s);
    } else if (def.effectKey === "atk_scale_coins") {
      combat.attacksPlayedThisTurn++;
      const bonus = Math.floor((combat.coinsGainedInBattle || 0) / 10) * s;
      dealDamageToEnemy(calcAtk(v + bonus), false, def.name, { isAttack: true });
    } else if (def.effectKey === "atk_pierce_lifesteal") {
      combat.attacksPlayedThisTurn++;
      dealDamageToEnemy(calcAtk(v), true, def.name, { isAttack: true });
      healPlayerInCombat(s);
    } else if (def.effectKey === "apply_vuln_draw") {
      applyEnemyVuln(v);
      drawCards(s || 1);
    } else if (def.effectKey === "gain_dodge_armor") {
      gainPlayerDodge(v);
      gainPlayerArmor(s);
    } else if (def.effectKey === "gain_dodge_draw") {
      gainPlayerDodge(v);
      drawCards(s || 1);
    } else if (def.effectKey === "dodge_armor_next_ap") {
      gainPlayerDodge(v);
      gainPlayerArmor(s);
      combat.nextTurnBonusAp = (combat.nextTurnBonusAp || 0) + 1;
      floatPop("⏳ 下回 +1行", "#ffe7b3", "player");
    } else if (def.effectKey === "draw_gain_ap") {
      drawCards(v);
      combat.ap += s;
      floatPop("⚡ 抽" + v + " +" + s + "行", "#ffe7b3", "player");
    } else if (def.effectKey === "gain_ap_draw") {
      combat.ap += v;
      drawCards(s || 1);
      floatPop("⚡ +" + v + "行 抽" + (s || 1), "#ffe7b3", "player");
    } else if (def.effectKey === "gain_coins_draw") {
      store.run.coins += v;
      combat.coinsGainedInBattle = (combat.coinsGainedInBattle || 0) + v;
      playSfx("coin");
      drawCards(s || 1);
      floatPop("💰 +" + v + " 抽" + (s || 1), "#ffe28a", "player");
    } else if (def.effectKey === "double_next_n_cards") {
      combat.doubleNextCards += v;
      floatPop("✨ 下" + v + "张×2", "#ffe28a", "player");
    } else if (def.effectKey === "double_bleed_proc") {
      if (combat.enemyBleed > 0) {
        combat.enemyBleed = combat.enemyBleed * (v || 2);
        floatPop("🩸 流血×" + (v || 2), "#ff8da0", "enemy");
        for (let t = 0; t < (s || 2) && combat.enemyHp > 0; t++) {
          dealDamageToEnemy(combat.enemyBleed, true, "流血爆发", { isBleed: true, fromBleed: true });
          if (t < (s || 2) - 1 && combat.enemyHp > 0) { await wait(130); if (!combat || combat.id !== cid) return; }
        }
      }
    } else if (def.effectKey === "proc_bleed_heal") {
      let totalHeal = 0;
      for (let t = 0; t < v && combat.enemyHp > 0 && combat.enemyBleed > 0; t++) {
        totalHeal += combat.enemyBleed;
        dealDamageToEnemy(combat.enemyBleed, true, "饮血剑气", { isBleed: true, fromBleed: true });
        if (t < v - 1 && combat.enemyHp > 0) { await wait(130); if (!combat || combat.id !== cid) return; }
      }
      const capped = Math.min(s || 5, totalHeal);
      if (capped > 0) healPlayerInCombat(capped);
    } else if (def.effectKey === "counter_dodge_draw") {
      combat.activeCounter = { kind: "dodge_draw", val: v, draw: s || 1 };
      playSfx("counter");
      spawnRingVfx(document.getElementById("player-bar"), "#6ee0b2");
      floatPop("🗡️ 埋伏以巧破力", "#8ef0c9", "player");
    } else if (def.effectKey === "counter_dodge_strike") {
      combat.activeCounter = { kind: "dodge_strike", val: v };
      playSfx("counter");
      spawnRingVfx(document.getElementById("player-bar"), "#6ee0b2");
      floatPop("🗡️ 埋伏回风拂柳", "#8ef0c9", "player");
    // --- Fusheng (符生) effectKeys ---
    } else if (def.effectKey === "gain_mana_draw") {
      gainPlayerMana(v);
      if (s > 0) drawCards(s);
    } else if (def.effectKey === "gain_mana_armor") {
      gainPlayerMana(v);
      gainPlayerArmor(s);
    } else if (def.effectKey === "gain_mana_burst") {
      gainPlayerMana(v);
    } else if (def.effectKey === "double_mana") {
      const add = combat.mana + (s || 0);
      if (add > 0) gainPlayerMana(add);
    } else if (def.effectKey === "gain_mana_perm_regen") {
      gainPlayerMana(v);
      combat.permManaRegen = (combat.permManaRegen || 0) + s;
      drawCards(1);
      floatPop("💧 每回+" + s + "灵气", "#8cd8ff", "player");
    } else if (def.effectKey === "draw_gain_mana") {
      drawCards(v);
      gainPlayerMana(s);
    } else if (def.effectKey === "double_next_spell_mana") {
      combat.doubleNextSpells += v;
      if (s > 0) gainPlayerMana(s);
      floatPop("✨ 下" + v + "符咒×2", "#a6ecff", "player");
    } else if (def.effectKey === "buff_spell_add_burn") {
      combat.permSpellBurnBonus = (combat.permSpellBurnBonus || 0) + v;
      floatPop("🔥 符咒附灼+" + v, "#ffb973", "player");
    } else if (def.effectKey === "buff_spell_gain_armor") {
      combat.permSpellArmorBonus = (combat.permSpellArmorBonus || 0) + v;
      floatPop("🛡️ 符咒塑甲+" + v, "#9be1ff", "player");
    } else if (def.effectKey === "spell_dmg_burn") {
      dealDamageToEnemy(calcSpellDmg(v), false, def.name);
      if (combat.enemyHp > 0) applyEnemyBurn(s);
    } else if (def.effectKey === "spell_dmg_burn_draw") {
      dealDamageToEnemy(calcSpellDmg(v), false, def.name);
      if (combat.enemyHp > 0) applyEnemyBurn(s);
      drawCards(1);
    } else if (def.effectKey === "spell_dmg_chill") {
      dealDamageToEnemy(calcSpellDmg(v), false, def.name);
      if (combat.enemyHp > 0) applyEnemyChill(s);
    } else if (def.effectKey === "spell_armor_burn") {
      gainPlayerArmor(v);
      applyEnemyBurn(s);
    } else if (def.effectKey === "spell_armor_chill") {
      gainPlayerArmor(v);
      applyEnemyChill(s);
    } else if (def.effectKey === "spell_multi_dmg") {
      for (let h = 0; h < (s || 3) && combat.enemyHp > 0; h++) {
        dealDamageToEnemy(calcSpellDmg(v), false, def.name);
        if (h < (s || 3) - 1 && combat.enemyHp > 0) { await wait(130); if (!combat || combat.id !== cid) return; }
      }
    } else if (def.effectKey === "spell_exhaust_mana_dmg") {
      const dmg = calcSpellDmg(Math.ceil(spentMana * v));
      if (dmg > 0) dealDamageToEnemy(dmg, false, def.name);
    } else if (def.effectKey === "double_burn_proc") {
      if (combat.enemyBurn > 0) {
        combat.enemyBurn = combat.enemyBurn * 2;
        floatPop("🔥 灼烧翻倍！", "#ffb973", "enemy");
        for (let t = 0; t < v && combat.enemyHp > 0; t++) {
          dealDamageToEnemy(combat.enemyBurn + getEquipFireBonus(), true, "引火催焚", { isBurn: true });
          if (t < v - 1 && combat.enemyHp > 0) { await wait(140); if (!combat || combat.id !== cid) return; }
        }
      }
    } else if (def.effectKey === "spell_burn_detonate") {
      applyEnemyBurn(s);
      if (combat.enemyBurn > 0 && combat.enemyHp > 0) {
        dealDamageToEnemy(calcSpellDmg(combat.enemyBurn * v), true, def.name);
      }
    } else if (def.effectKey === "spell_double_chill_dmg") {
      combat.enemyChill = combat.enemyChill * 2;
      if (combat.enemyChill > 0) floatPop("❄️ 寒冷翻倍(" + combat.enemyChill + ")", "#a6ecff", "enemy");
      const dmg = calcSpellDmg(Math.max(s || 0, combat.enemyChill * v));
      dealDamageToEnemy(dmg, true, def.name);
    } else if (def.effectKey === "spell_draw_copy_spell") {
      drawCards(v);
      const spellsInHand = combat.hand.filter(c => CARD_MAP[c.id] && CARD_MAP[c.id].type === "spell");
      if (spellsInHand.length > 0) {
        const picked = spellsInHand[Math.floor(Math.random() * spellsInHand.length)];
        const copy = { uid: nextUid(), id: picked.id, star: picked.star || 1, temp: true, tempCostZero: true };
        combat.hand.push(copy);
        combat.freshDrawUids[copy.uid] = true;
        floatPop("🔮 复制「" + CARD_MAP[picked.id].name + "」", "#a6ecff", "player");
      }
    } else if (def.effectKey === "spell_cleanse_burn") {
      dealDamageToEnemy(calcSpellDmg(v), true, def.name);
      const cIdx = combat.hand.findIndex(c => CARD_MAP[c.id] && CARD_MAP[c.id].type === "curse");
      if (cIdx >= 0) {
        const remC = combat.hand.splice(cIdx, 1)[0];
        combat.removedPile.push(remC);
        applyEnemyBurn(s);
        floatPop("🔥 净化诅咒 +" + s + "灼烧", "#ffb973", "enemy");
      }
    } else if (def.effectKey === "counter_spell_chill") {
      combat.activeCounter = { kind: "spell_chill", val: v, chill: s || 2 };
      playSfx("counter");
      spawnRingVfx(document.getElementById("player-bar"), "#74d8ff");
      floatPop("❄️ 埋伏奇门移咒", "#a6ecff", "player");
    // --- Dansheng (丹生) effectKeys ---
    } else if (def.effectKey.startsWith("potion_")) {
      executePotionEffect(def, starIdx, getPotionBonus(inst));
    } else if (def.effectKey === "draw_discount_potion") {
      const beforeLen = combat.hand.length;
      drawCards(v);
      for (let i = beforeLen; i < combat.hand.length; i++) {
        const c = combat.hand[i];
        if (isPotionCard(CARD_MAP[c.id])) {
          c.tempDiscount = (c.tempDiscount || 0) + 1;
        }
      }
      floatPop("⚗️ 抽" + v + "（药剂-1灵）", "#8ef0c9", "player");
    } else if (def.effectKey === "fetch_potions") {
      let fetched = 0;
      for (let k = 0; k < v; k++) {
        let idx = combat.drawPile.findIndex(c => isPotionCard(CARD_MAP[c.id]));
        if (idx >= 0) {
          const card = combat.drawPile.splice(idx, 1)[0];
          combat.hand.push(card);
          combat.freshDrawUids[card.uid] = true;
          fetched++;
        } else {
          idx = combat.discardPile.findIndex(c => isPotionCard(CARD_MAP[c.id]));
          if (idx >= 0) {
            const card = combat.discardPile.splice(idx, 1)[0];
            combat.hand.push(card);
            combat.freshDrawUids[card.uid] = true;
            fetched++;
          }
        }
      }
      floatPop("⚗️ 检索药剂 +" + fetched, "#8ef0c9", "player");
    } else if (def.effectKey === "buff_hand_potions") {
      let cnt = 0;
      combat.hand.forEach(c => {
        if (isPotionCard(CARD_MAP[c.id])) {
          c.potionBonus = (c.potionBonus || 0) + v;
          cnt++;
        }
      });
      playSfx("brew");
      floatPop("🔥 文火增幅 " + cnt + " 张药剂 +" + v, "#ffb973", "player");
    } else if (def.effectKey === "double_next_potions") {
      combat.doubleNextPotions += v;
      floatPop("⚗️ 下" + v + "张药剂×2", "#8ef0c9", "player");
    } else if (def.effectKey === "trigger_hand_potions") {
      playSfx("brew");
      const pots = combat.hand.filter(c => isPotionCard(CARD_MAP[c.id]));
      for (let r = 0; r < v && combat.enemyHp > 0; r++) {
        for (let i = 0; i < pots.length && combat.enemyHp > 0; i++) {
          const pc = pots[i];
          const pDef = CARD_MAP[pc.id];
          const pStar = Math.max(0, Math.min(2, (pc.star || 1) - 1));
          executePotionEffect(pDef, pStar, getPotionBonus(pc));
          renderCombat();
          await wait(120);
          if (!combat || combat.id !== cid) return;
        }
      }
      drawCards(s || 1);
    } else if (def.effectKey === "proc_poison_no_decay") {
      for (let t = 0; t < v && combat.enemyHp > 0 && combat.enemyPoison > 0; t++) {
        dealDamageToEnemy(combat.enemyPoison, true, "毒发攻心", { isPoison: true });
        if (t < v - 1 && combat.enemyHp > 0) { await wait(140); if (!combat || combat.id !== cid) return; }
      }
    } else if (def.effectKey === "multiply_all_debuffs") {
      if (combat.enemyPoison > 0) combat.enemyPoison *= v;
      if (combat.enemyBurn > 0) combat.enemyBurn *= v;
      if (combat.enemyVuln > 0) combat.enemyVuln *= v;
      floatPop("☠️ 负面状态 ×" + v, "#8ff2b2", "enemy");
      drawCards(s || 1);
    } else if (def.effectKey === "cleanse_poison_draw") {
      let cleaned = 0;
      for (let k = 0; k < 2; k++) {
        const idx = combat.hand.findIndex(c => CARD_MAP[c.id] && CARD_MAP[c.id].type === "curse");
        if (idx >= 0) {
          combat.removedPile.push(combat.hand.splice(idx, 1)[0]);
          cleaned++;
        }
      }
      applyEnemyPoison(v);
      drawCards(s || 1);
      if (cleaned > 0) floatPop("✨ 净化 " + cleaned + " 张诅咒", "#93f0ca", "player");
    } else if (def.effectKey === "blood_to_mana_draw") {
      store.run.hp = Math.max(1, store.run.hp - v);
      triggerPlayerHitVfx();
      floatPop("🩸 自损 -" + v, "#ff7a8a", "player");
      onPlayerHpLostInCombat();
      gainPlayerMana(s);
      drawCards(2);
    } else if (def.effectKey === "spell_missing_hp_pierce") {
      const miss = Math.max(0, store.run.maxHp - store.run.hp);
      const dmg = Math.max(s || 6, Math.ceil(miss * v));
      dealDamageToEnemy(dmg, true, def.name);
    } else if (def.effectKey === "spell_maxhp_gain_pierce") {
      const stacks = Math.max(3, Math.floor((combat.battleMaxHpGained || 0) / 2));
      dealDamageToEnemy(stacks * v, true, def.name);
    } else if (def.effectKey === "counter_armor_poison") {
      combat.activeCounter = { kind: "armor_poison", val: v, armor: s || 6 };
      playSfx("counter");
      spawnRingVfx(document.getElementById("player-bar"), "#73e69d");
      floatPop("☠️ 埋伏毒雾护身", "#8ff2b2", "player");
    }

    } // end execTimes loop

    // --- Post-play class & equip synergies ---
    if (combat && combat.enemyHp > 0) {
      if (def.type === "attack" && combat.equips) {
        combat.equips.forEach(eq => {
          if (combat.enemyHp <= 0) return;
          const ed = CARD_MAP[eq.id];
          if (ed && ed.effectKey === "equip_atk_bleed_proc") {
            const sv = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
            applyEnemyBleed(sv);
            if (combat.enemyBleed > 0 && combat.enemyHp > 0) {
              dealDamageToEnemy(combat.enemyBleed, true, ed.name, { isBleed: true, fromBleed: true });
            }
          }
        });
      }
      if (def.type === "spell") {
        if (combat.permSpellBurnBonus > 0) applyEnemyBurn(combat.permSpellBurnBonus);
        if (combat.permSpellArmorBonus > 0) gainPlayerArmor(combat.permSpellArmorBonus);
        if (combat.equips) {
          combat.equips.forEach(eq => {
            const ed = CARD_MAP[eq.id];
            if (ed && ed.effectKey === "equip_spell_refund_mana") {
              const sv = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
              gainPlayerMana(sv);
            }
          });
        }
      }
      if (isPot) {
        combat.lastPotionCardId = def.id;
        if (hasBlessing("bl_ds_strong_throw") && combat.enemyHp > 0) {
          dealDamageToEnemy(3, true, "飞丹破煞");
        }
        if (combat.potionsPlayedThisTurn === 1 && hasBlessing("bl_ds_butterfly")) {
          gainPlayerMana(2);
          drawCards(1);
        }
        if (combat.equips) {
          combat.equips.forEach(eq => {
            const ed = CARD_MAP[eq.id];
            if (!ed) return;
            const sv = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
            if (ed.effectKey === "equip_potion_maxhp") {
              gainBattleMaxHp(sv, false);
            } else if (ed.effectKey === "equip_brew_beaker" && combat.potionsPlayedThisTurn >= 2 && !combat.brewTriggeredThisTurn) {
              combat.brewTriggeredThisTurn = true;
              for (let k = 0; k < sv; k++) {
                const brewed = { uid: nextUid(), id: def.id, star: inst.star || 1, temp: true, tempCostZero: true };
                combat.hand.push(brewed);
                combat.freshDrawUids[brewed.uid] = true;
              }
              playSfx("brew");
              floatPop("⚗️ 调合奇丹 +" + sv, "#8ef0c9", "player");
            }
          });
        }
      }
    }

    inst.tempCostZero = false;
    inst.tempDiscount = 0;
    const shouldRemove = (def.removeOnPlay && !(def.keepAtStar3 && (inst.star || 1) >= 3)) || inst.temp;
    if (shouldRemove) combat.removedPile.push(inst);
    else combat.discardPile.push(inst);

    if (combat && combat.enemyHp > 0) {
      const pid = combat.enemy.passiveId;
      if (pid === "weasel_armor" && combat.cardsPlayedThisTurn % 4 === 0) {
        combat.enemyArmor += 4;
        floatPop("讨封 +4甲", "#a7ddf5", "enemy");
      } else if (pid === "ink_leech" && def.type === "action") {
        combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + 2);
        floatPop("噬墨 +2血", "#8ef0c9", "enemy");
      } else if (pid === "fox_charm" && combat.cardsPlayedThisTurn >= 4 && (combat.armor > 0 || !blockLethal(1))) {
        if (combat.armor > 0) combat.armor--;
        else {
          store.run.hp = Math.max(0, store.run.hp - 1);
          triggerPlayerHitVfx();
        }
        floatPop("魅香 -1", "#ff9cd6", "player");
        if (store.run.hp <= 0) { onPlayerDefeated(); return; }
      } else if (pid === "c2_lantern_smoke" && combat.cardsPlayedThisTurn > 4 && !blockLethal(3)) {
        store.run.hp = Math.max(0, store.run.hp - 3);
        triggerPlayerHitVfx();
        floatPop("🏮 胭脂灯烟 -3血", "#ff8d7a", "player");
        if (store.run.hp <= 0) { onPlayerDefeated(); return; }
      } else if (pid === "c2_blind_pluck" && (def.type === "action" || def.type === "spell")) {
        combat.enemyArmor += 2;
        floatPop("🎻 人筋琴弦 +2甲", "#a7ddf5", "enemy");
      } else if (pid === "c2_xuanchen_alchemy" && def.type === "spell") {
        combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + 6);
        floatPop("🏺 丹炉吸灵 +6血", "#8ef0c9", "enemy");
      } else if (pid === "c2_fox_vengeance" && def.type === "attack") {
        combat.enemyStr++;
        floatPop("🦊 血债难偿 +1力", "#ff9e7d", "enemy");
      }
    }

    combat.currentCardType = null;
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

    const intent = getCurrentIntent();
    const strength = passiveStrengthGain();
    let curseDmg = 0;
    let failedScrolls = 0;
    let totalHandCurses = 0;
    combat.hand.forEach(c => {
      if (CARD_MAP[c.id] && CARD_MAP[c.id].type === "curse") totalHandCurses++;
      if (combat.cleansed) return;
      if (c.id === "wangnian" || c.id === "c2_curse_wine") curseDmg += 3;
      if (c.id === "c2_curse_failed_scroll") failedScrolls++;
    });
    if (hasBlessing("bl_c2_begonia_lamp")) curseDmg = 0;
    if (combat.enemy && combat.enemy.passiveId === "c2_matriarch_passive") curseDmg *= 2;
    if (curseDmg > 0 && !blockLethal(curseDmg)) {
      r.hp = Math.max(0, r.hp - curseDmg);
      playSfx("curse");
      triggerPlayerHitVfx();
      floatPop("邪咒噬心 -" + curseDmg, "#d79eff", "player");
      if (r.hp <= 0) { onPlayerDefeated(); return; }
    }
    if (failedScrolls > 0 && combat.enemyHp > 0) {
      gainEnemyArmor(failedScrolls * 5, "📜 落榜朱卷");
    }
    if (combat.enemy && combat.enemyHp > 0) {
      const pidE = combat.enemy.passiveId;
      combat.enemyStr += strength;
      if (pidE === "c2_paper_fragile" && combat.enemyArmor === 0) {
        combat.enemyArmor += 5;
        floatPop("🏮 重糊浆纸 +5甲", "#a7ddf5", "enemy");
      } else if (pidE === "c2_troupe_rhythm" && strength) {
        combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + 10);
        floatPop("🥁 紧锣密鼓 +10血 +2力", "#ffad66", "enemy");
      } else if (pidE === "c2_xie_passive" && totalHandCurses > 0) {
        combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + 8);
        floatPop("⚰️ 百家拼骨 +8血", "#8ef0c9", "enemy");
      }
    }

    while (combat.hand.length > 0) {
      const c = combat.hand.pop();
      c.tempCostZero = false;
      c.tempDiscount = 0;
      if (c.temp) combat.removedPile.push(c);
      else combat.discardPile.push(c);
    }

    renderCombat();
    await wait(260);
    if (!combat || combat.id !== cid) return;
    await executeEnemyTurn(intent, strength);
  }

  function triggerInkCharm(count = 1) {
    if (!count || !hasBlessing("bl_c2_ink_charm")) return;
    gainPlayerArmor(5 * count);
    if (combat.enemyHp > 0) dealDamageToEnemy(5 * count, true, "避墨符反噬");
  }

  async function executeEnemyTurn(intent, strength) {
    if (!combat) return;
    const cid = combat.id;
    const r = store.run;

    if (combat.enemy.passiveId === "boss_bell" && combat.enemyPhase === 2) {
      combat.enemyArmor += 4;
      combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + 2);
      floatPop("枯槐 +4甲 +2血", "#a7ddf5", "enemy");
      renderCombat();
      await wait(240);
      if (!combat || combat.id !== cid) return;
    }

    if (combat.enemy.passiveId === "bride_curse" && combat.turn % 2 === 0) {
      combat.drawPile.push({ uid: nextUid(), id: "zhaohun_zhiqian", star: 1, temp: true });
      triggerInkCharm();
      floatPop("冥婚 +1纸钱", "#deb8ff", "player");
    }
    if (combat.enemy.passiveId === "c2_accountant_tax" && strength) {
      combat.discardPile.push({ uid: nextUid(), id: "c2_curse_failed_scroll", star: 1, temp: true });
      triggerInkCharm();
      floatPop("🧮 利滚利 +1力 +落榜朱卷", "#deb8ff", "enemy");
    }
    if (combat.enemy.id === "c2_ruyan" && combat.enemyPhase === 1 && combat.turn % 2 === 0) {
      if (hasBlessing("bl_c2_fox_pouch") && Math.random() < 0.5) {
        floatPop("🦊 狐火焚咒！", "#ffad75", "player");
      } else {
        combat.discardPile.push({ uid: nextUid(), id: "c2_curse_wine", star: 1, temp: true });
        floatPop("🍷 合卺迷酒 +1", "#deb8ff", "player");
        triggerInkCharm();
      }
    }

    if (checkEnemyDefeated()) return;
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

      const isAnyAtk = (intent.type === "attack" || intent.type === "multi_attack" || intent.type === "charge");

      if ((isAnyAtk && combat.substitute) || (intent.type === "charge" && combat.operaDoll)) {
        if (combat.substitute) combat.substitute = false;
        else combat.operaDoll = false;
        playSfx("counter");
        spawnRingVfx(document.getElementById("player-bar"), "#ffe8b6");
        floatPop("🎎 替身代劫！完全抵挡", "#ffe8b6", "player");
        renderCombat();
      } else if (!isAnyAtk && combat.activeCounter && combat.activeCounter.kind === "non_attack") {
        const vulnAmt = combat.activeCounter.val;
        combat.activeCounter = null;
        playSfx("counter");
        spawnCounterBeam();
        floatPop("🪞 照妖破法！", "#a6f0ff", "player");
        applyEnemyVuln(vulnAmt);
        drawCards(1);
        renderCombat();
      } else if ((intent.type === "curse" || intent.type === "curse_paper") && combat.activeCounter && combat.activeCounter.kind === "spell_chill") {
        const refVal = combat.activeCounter.val;
        const chVal = combat.activeCounter.chill || 2;
        combat.activeCounter = null;
        playSfx("counter");
        spawnCounterBeam();
        floatPop("❄️ 奇门移咒破厄！", "#a6ecff", "player");
        dealDamageToEnemy(calcSpellDmg(refVal), false, "奇门移咒");
        if (combat.enemyHp > 0) applyEnemyChill(chVal);
        renderCombat();
      } else {
        const triggerEnemyLunge = () => {
          const wrap = document.getElementById("enemy-card-wrap");
          if (wrap) { wrap.classList.remove("lunge"); void wrap.offsetWidth; wrap.classList.add("lunge"); }
        };

        const applyHit = async (rawDmg, isCharge) => {
          triggerEnemyLunge();
          await wait(140);
          if (!combat || combat.id !== cid) return;

          let dmg = rawDmg;
          if (combat.fanNextAtkBonus && dmg > 0) {
            dmg += combat.fanNextAtkBonus;
            combat.fanNextAtkBonus = 0;
          }
          if (combat.enemyChill > 0 && dmg > 0) {
            dmg = Math.max(1, dmg - combat.enemyChill);
          }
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
          } else if (combat.activeCounter && (combat.activeCounter.kind === "dodge_draw" || combat.activeCounter.kind === "dodge_strike" || combat.activeCounter.kind === "spell_chill")) {
            const ac = combat.activeCounter;
            combat.activeCounter = null;
            const mitigated = ac.kind === "spell_chill" ? Math.min(dmg, 12) : Math.min(dmg, 10);
            dmg = Math.max(0, dmg - mitigated);
            playSfx("counter");
            spawnRingVfx(document.getElementById("player-bar"), "#6ee0b2");
            spawnCounterBeam();
            floatPop(ac.kind === "spell_chill" ? (dmg === 0 ? "❄️ 奇门移咒！" : "❄️ 移咒抵挡 " + mitigated) : (dmg === 0 ? "🗡️ 巧劲反制！" : "🗡️ 巧劲抵挡 " + mitigated), "#a6ecff", "player");
            renderCombat();
            await wait(150);
            if (!combat || combat.id !== cid) return;
            if (ac.kind === "dodge_draw") {
              dealDamageToEnemy(ac.val, false, "以巧破力");
              drawCards(ac.draw || 1);
            } else if (ac.kind === "dodge_strike") {
              dealDamageToEnemy(ac.val, false, "回风拂柳");
            } else if (ac.kind === "spell_chill") {
              dealDamageToEnemy(calcSpellDmg(ac.val), false, "奇门移咒");
              if (combat.enemyHp > 0) applyEnemyChill(ac.chill || 2);
            }
            renderCombat();
            if (dmg === 0 || combat.enemyHp <= 0) return;
          } else if (combat.activeCounter && combat.activeCounter.kind === "armor_poison") {
            const ac = combat.activeCounter;
            combat.activeCounter = null;
            dmg = Math.floor(dmg / 2);
            playSfx("counter");
            gainPlayerArmor(ac.armor || 6);
            applyEnemyPoison(ac.val);
            floatPop("☠️ 毒雾减半！", "#8ff2b2", "player");
            renderCombat();
          }

          if (!isCharge && combat.playerDodge > 0 && dmg > 0) {
            combat.playerDodge--;
            const dodged = Math.min(8, dmg);
            dmg -= dodged;
            playSfx("dodge");
            spawnRingVfx(document.getElementById("player-bar"), "#a8ecff");
            floatPop(dmg === 0 ? "💨 闪避成功！" : ("💨 闪避抵挡 " + dodged), "#c8f5ff", "player");
            if (hasBlessing("bl_js_phantom_step")) {
              combat.nextTurnBonusDraw = (combat.nextTurnBonusDraw || 0) + 1;
            }
            if (combat.equips) {
              combat.equips.forEach(eq => {
                if (combat.enemyHp <= 0) return;
                const ed = CARD_MAP[eq.id];
                if (!ed) return;
                const sv = ed.values[Math.max(0, Math.min(2, (eq.star || 1) - 1))];
                if (ed.effectKey === "equip_dodge_counter") {
                  dealDamageToEnemy(sv, true, ed.name);
                } else if (ed.effectKey === "equip_dodge_armor_draw" && (combat.dodgeArmorDrawCount || 0) < 2) {
                  combat.dodgeArmorDrawCount = (combat.dodgeArmorDrawCount || 0) + 1;
                  gainPlayerArmor(sv);
                  drawCards(1);
                }
              });
            }
            renderCombat();
            if (dmg <= 0) return;
          }

          if (!firstHitUsed && hasBlessing("qingtong_ling")) {
            dmg = Math.floor(dmg / 2);
            firstHitUsed = true;
          }
          let rem = dmg;
          if (combat.armor > 0) {
            const maxBlk = (isCharge && (r.tier || 0) >= 2) ? Math.floor(rem / 2) : rem;
            const blk = Math.min(combat.armor, maxBlk);
            combat.armor -= blk;
            rem -= blk;
            if (isCharge && (r.tier || 0) >= 2 && rem > 0) {
              floatPop("💥 蓄力破甲！", "#ff9e7d", "player");
            }
          }
          if (rem > 0) {
            if (blockLethal(rem)) { renderCombat(); return; }
            r.hp = Math.max(0, r.hp - rem);
            playSfx("player_hit");
            triggerPlayerHitVfx();
            floatPop("受到 -" + rem, "#ff6b57", "player");
            if (r.hp > 0) onPlayerHpLostInCombat();
          } else {
            playSfx("shield");
            spawnRingVfx(document.getElementById("combat-armor"), "#9ce0ff");
            floatPop("浩然气格挡！", "#9ce0ff", "player");
          }
          const tailorHit = combat.enemy.passiveId === "c2_tailor_stitch" && rem > 0;
          const brideHit = combat.enemy.id === "c2_ruyan" && combat.enemyPhase === 2;
          if (r.hp > 0 && (tailorHit || brideHit)) {
            if (hasBlessing("bl_c2_fox_pouch") && Math.random() < 0.5) {
              floatPop("🦊 狐火焚咒！", "#ffad75", "player");
            } else {
              const curseCard = { uid: nextUid(), id: "c2_curse_redthread", star: 1, temp: true };
              if (tailorHit && combat.hand.length < r.maxHand) {
                combat.hand.push(curseCard);
              } else {
                combat.discardPile.push(curseCard);
              }
              floatPop(tailorHit ? "🩸 密针锁肉 +红线缠指" : "🩸 百衲拼魂 +红线缠指", "#ff7a99", "player");
              triggerInkCharm();
            }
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
          await applyHit(intent.value, intent.type === "charge");
        } else if (intent.type === "multi_attack") {
          const hits = intent.hits || 2;
          for (let i = 0; i < hits; i++) {
            await applyHit(intent.value, false);
            if (!combat || combat.id !== cid) return;
            if (r.hp <= 0 || combat.enemyHp <= 0) break;
            if (i < hits - 1) { await wait(280); if (!combat || combat.id !== cid) return; }
          }
        } else if (intent.type === "buff") {
          combat.enemyStr += intent.value;
          floatPop("力量 +" + intent.value, "#ffad66", "enemy");
          renderCombat();
        } else if (intent.type === "armor") {
          gainEnemyArmor(intent.value, intent.label);
          playSfx("shield");
          spawnRingVfx(document.getElementById("enemy-card-wrap"), "#a7ddf5");
          renderCombat();
        } else if (intent.type === "curse" || intent.type === "curse_paper") {
          const cidCard = intent.curseId;
          let added = 0;
          for (let i = 0; i < intent.value; i++) {
            if (hasBlessing("bl_c2_fox_pouch") && (cidCard === "c2_curse_wine" || cidCard === "c2_curse_redthread") && Math.random() < 0.5) {
              floatPop("🦊 狐火焚咒！", "#ffad75", "player");
              continue;
            }
            combat.drawPile.push({ uid: nextUid(), id: cidCard, star: 1, temp: true });
            added++;
          }
          triggerInkCharm(added);
          playSfx("curse");
          spawnRingVfx(document.getElementById("enemy-card-wrap"), "#b884eb");
          if (added > 0 && CARD_MAP[cidCard]) floatPop("🌀 " + CARD_MAP[cidCard].name + " +" + added, "#deb8ff", "player");
          renderCombat();
        } else if (intent.type === "heal") {
          combat.enemyHp = Math.min(combat.enemyMaxHp, combat.enemyHp + intent.value);
          playSfx("heal");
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

    if (combat.enemyBurn > 0 && combat.enemyHp > 0) {
      await wait(180);
      if (!combat || combat.id !== cid) return;
      dealDamageToEnemy(combat.enemyBurn + getEquipFireBonus(), true, "灼烧", { isBurn: true });
      combat.enemyBurn = Math.max(0, combat.enemyBurn - 1);
      renderCombat();
    }

    if (combat.enemyBleed > 0) {
      combat.enemyBleed = hasBlessing("bl_js_keen_edge")
        ? Math.max(0, combat.enemyBleed - 1)
        : Math.floor(combat.enemyBleed / 2);
    }

    if (combat.enemyChill > 0) {
      combat.enemyChill = 0;
    }

    if (combat.enemyVuln > 0 && !hasBlessing("pozhan_dongcha")) {
      combat.enemyVuln = Math.max(0, combat.enemyVuln - 1);
    }

    if (checkEnemyDefeated()) return;
    if (r.hp <= 0) { onPlayerDefeated(); return; }
    combat.intentIndex++;
    if (combat.pendingBossTransform) {
      await maybeRunBossPhase2();
      if (!combat || combat.id !== cid) return;
    }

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
        const canPlay = def && canAffordCard(inst);

        const rot = Math.max(-12, Math.min(12, dx * 0.05));
        cardEl.style.transform = "translate(" + dx + "px, " + (dy - 24) + "px) scale(1.1) rotate(" + rot + "deg)";

        if (dy < -60 && canPlay) {
          cardEl.classList.add("drag-ready");
          hintPill.textContent = def.type === "equip" ? "↑ 松手装备器物" : (def.type === "attack" || def.type === "special" || def.type === "spell" ? "↑ 松手施法攻击" : "↑ 松手施展");
          hintPill.style.top = Math.max(88, cy - 135) + "px";
          hintPill.classList.add("show");
          if (def.type === "attack" || def.type === "special" || def.type === "spell") {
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
        const canPlay = canAffordCard(inst);

        if ((dragging && lastDy < -60) || (!dragging && moved < 14 && elapsed < 340)) {
          if (!canPlay) {
            cardEl.classList.remove("shake-no");
            void cardEl.offsetWidth;
            cardEl.classList.add("shake-no");
            const ct = def.costType || "ap";
            showToast((ct === "mana" || (def.tags && def.tags.includes("exhaust_mana"))) ? "灵气不足" : "行动力不足");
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
    document.getElementById("enemy-img").src = getEnemyPortraitSrc();
    document.getElementById("enemy-name").textContent = isP2 && e.namePhase2 ? e.namePhase2 : e.name;
    const enemyWrapEl = document.getElementById("enemy-card-wrap");
    enemyWrapEl.classList.toggle("hidden-boss", !!e.isHiddenBoss);
    enemyWrapEl.classList.toggle("boss", !e.isHiddenBoss && !!e.isBoss);

    const hpPct = Math.max(0, Math.min(100, Math.round((combat.enemyHp / combat.enemyMaxHp) * 100)));
    const eGhost = document.getElementById("enemy-hp-ghost");
    if (eGhost) {
      const prevEGhost = parseFloat(eGhost.style.width) || 100;
      if (hpPct > prevEGhost) {
        eGhost.style.transition = "none";
        eGhost.style.width = hpPct + "%";
        void eGhost.offsetWidth;
        eGhost.style.transition = "";
      } else {
        eGhost.style.width = hpPct + "%";
      }
    }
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
    if (combat.enemyBleed > 0) stHtml += '<span class="status-chip bleed" id="btn-enemy-bleed">🩸 流血 ' + combat.enemyBleed + '</span>';
    if (combat.enemyBurn > 0) stHtml += '<span class="status-chip burn" id="btn-enemy-burn">🔥 灼烧 ' + combat.enemyBurn + '</span>';
    if (combat.enemyChill > 0) stHtml += '<span class="status-chip chill" id="btn-enemy-chill">❄️ 寒冷 ' + combat.enemyChill + '</span>';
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
    const blChip = document.getElementById("btn-enemy-bleed");
    if (blChip) {
      blChip.onclick = () => openInfoInspect({
        icon: "🩸", title: "流血（当前 " + combat.enemyBleed + " 层）",
        badges: ["受攻击额外 -" + combat.enemyBleed + " 穿刺", hasBlessing("bl_js_keen_edge") ? "见血封喉：每回合仅 -1" : "敌回合末减半"],
        body: GLOSSARY["流血"], keywords: ["穿刺"]
      });
    }
    const buChip = document.getElementById("btn-enemy-burn");
    if (buChip) {
      buChip.onclick = () => openInfoInspect({
        icon: "🔥", title: "灼烧（当前 " + combat.enemyBurn + " 层）",
        badges: ["敌回合末 -" + (combat.enemyBurn + getEquipFireBonus()) + " 穿刺", "结算后 -1 层"],
        body: GLOSSARY["灼烧"], keywords: ["穿刺"]
      });
    }
    const chStatusChip = document.getElementById("btn-enemy-chill");
    if (chStatusChip) {
      chStatusChip.onclick = () => openInfoInspect({
        icon: "❄️", title: "寒冷（当前 " + combat.enemyChill + " 层）",
        badges: ["敌方每次攻击 -" + combat.enemyChill + " 伤", "敌回合末清空"],
        body: GLOSSARY["寒冷"]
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
      const prefix = intent.type === "buff" ? "🔥 " : intent.type === "armor" ? "🛡️ " : (isCurse ? "🌀 " : (intent.type === "heal" ? "💚 " : "⚔️ "));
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
      } else if (intent.type === "buff") {
        icon = "🔥";
        detail = "本场战斗中，敌方每次攻击伤害增加 " + intent.value + " 点。可用「照妖古镜」反制。";
        kws = ["反制"];
      } else if (intent.type === "armor") {
        icon = "🛡️";
        detail = "敌方下回合将获得 <strong>" + intent.value + " 点护甲</strong>。可用穿刺伤害绕过，或埋伏「照妖古镜」破法。";
        kws = ["护甲", "穿刺", "反制"];
      } else if (isCurse) {
        icon = "🌀";
        const cname = CARD_MAP[intent.curseId].name;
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
          e.isHiddenBoss ? "地宫秘首" : (e.isBoss ? (isP2 ? "二阶段" : "一阶段") : (e.isElite ? "精英妖邪" : "妖邪"))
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
    if (combat.substitute || combat.operaDoll) {
      const doll = CONSUMABLE_MAP.item_c2_opera_doll;
      subPill.style.display = "inline-block";
      subPill.onclick = () => openInfoInspect({
        icon: "🎎", title: (combat.substitute ? "替身纸偶" : doll.name) + " · 护佑中",
        art: combat.substitute ? "item_paper_substitute" : doll.art, squareArt: true,
        badges: ["本回合有效"],
        body: [combat.substitute && GLOSSARY["替身"], combat.operaDoll && doll.desc].filter(Boolean).join(" ")
      });
    } else {
      subPill.style.display = "none";
      subPill.onclick = null;
    }

    const cPill = document.getElementById("counter-pill");
    if (combat.activeCounter) {
      cPill.style.display = "inline-block";
      const ck = combat.activeCounter.kind;
      cPill.textContent = ck === "non_attack"
        ? "🪞 照妖 " + combat.activeCounter.val
        : (ck === "dodge_draw" ? "🗡️ 破力 反" + combat.activeCounter.val
          : (ck === "dodge_strike" ? "🗡️ 拂柳 反" + combat.activeCounter.val
            : (ck === "spell_chill" ? "❄️ 移咒 反" + combat.activeCounter.val
              : (ck === "armor_poison" ? "☠️ 毒雾 +" + combat.activeCounter.val
                : "🛡️ 反制 免" + (combat.activeCounter.cap || 8) + "/反" + combat.activeCounter.val))));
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

    const maxAp = store.run.maxAp + (hasBlessing("canpo_liandeng") ? 1 : 0) + (hasBlessing("xie_shen_qi") ? 1 : 0) + (hasBlessing("bl_js_blood_oath") ? 1 : 0);
    const apEl = document.getElementById("combat-ap");
    apEl.textContent = "🏮 " + combat.ap + "/" + maxAp;

    const manaEl = document.getElementById("combat-mana");
    if (manaEl) {
      if (store.run.usesMana) {
        manaEl.style.display = "inline-block";
        manaEl.textContent = "💧 " + combat.mana + "/" + (store.run.maxMana || 0);
        manaEl.onclick = () => openInfoInspect({
          icon: "💧", title: "灵气（" + combat.mana + " / " + (store.run.maxMana || 0) + "）",
          badges: ["回合开始自动回满"],
          body: GLOSSARY["灵气"]
        });
      } else {
        manaEl.style.display = "none";
      }
    }

    const dodgeEl = document.getElementById("combat-dodge");
    if (dodgeEl) {
      if (combat.playerDodge > 0) {
        dodgeEl.style.display = "inline-block";
        dodgeEl.textContent = "💨 " + combat.playerDodge;
        dodgeEl.onclick = () => openInfoInspect({
          icon: "💨", title: "闪避（当前 " + combat.playerDodge + " 层）",
          badges: ["非蓄力单次最多抵挡 8 伤", "不可躲避蓄力重击", "回合初最多留存 2 层"],
          body: GLOSSARY["闪避"]
        });
      } else {
        dodgeEl.style.display = "none";
      }
    }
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
    const runCid = getRunClassId();
    const bsIcon = runCid === "jiansheng" ? "⚡" : (runCid === "fusheng" ? "✨" : (runCid === "dansheng" ? "⚗️" : "🏮"));
    const bsShort = runCid === "jiansheng" ? "身法" : (runCid === "fusheng" ? "重施" : (runCid === "dansheng" ? "催化" : "挑灯"));
    if (combat.battleSkillCd <= 0) {
      bsBtn.disabled = combat.busy;
      bsBtn.classList.add("ready");
      bsBtn.textContent = bsIcon + " " + bsShort;
    } else {
      bsBtn.disabled = true;
      bsBtn.classList.remove("ready");
      bsBtn.textContent = bsIcon + " " + combat.battleSkillCd + "回";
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
      const offset = idx - mid;
      const rot = count <= 1 ? 0 : (offset * (count >= 5 ? 2.1 : 1.6)).toFixed(1);
      const liftY = count <= 2 ? 0 : Math.round(Math.abs(offset) * (count >= 5 ? 3.2 : 2.2));
      const isFresh = !!combat.freshDrawUids[inst.uid];
      return renderCardHtml(inst, {
        liveCombat: true,
        unplayable: !canAffordCard(inst) || combat.busy,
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
    if (hasBlessing("bl_js_treasure_bag")) {
      r.coins += 10;
    }
    for (const id of ["bl_ds_shadow_heart", "bl_c2_begonia_lamp"]) {
      if (hasBlessing(id)) r.hp = Math.min(r.maxHp, r.hp + 6);
    }
    if (hasBlessing("bl_c2_abacus")) {
      r.coins += 12;
    }
    // Elites drop a random consumable into the pouch
    if (enemy.isElite) {
      const drop = randomConsumableDef();
      if (drop) addConsumableToPouch(drop.id);
    }
    playSfx("gong");
    const vCls = getRunClass();
    const vCid = getRunClassId();
    const vLine = vCls.voiceLines && vCls.voiceLines.victoryLine;
    if (vLine) {
      const playVictoryVoice = () => {
        if (!combat && store.run && store.run.active) {
          showVoiceLine(vCls.name + " · 沈青崖", getVoiceSpeakerId(vCid), "victory", vLine, "player", 2600);
        }
      };
      const prevAudio = activeVoiceAudio;
      if (prevAudio && !prevAudio.paused && !prevAudio.ended) {
        let fired = false;
        const nextLine = () => {
          if (fired) return;
          fired = true;
          setTimeout(playVictoryVoice, 350);
        };
        prevAudio.addEventListener("ended", nextLine, { once: true });
        prevAudio.addEventListener("error", nextLine, { once: true });
      } else {
        setTimeout(playVictoryVoice, enemy.defeatLine ? 1650 : 320);
      }
    }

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
          enemy.defeatLine + " 从下列" + getRunClass().name + "牌中择一收入牌库：",
          false,
          () => enterExplore()
        );
      }
    };

    const afterLevel = () => {
      // Chapter 2 Boss 柳如烟 -> Hidden Realm A (镜湖喜棺) / B (柳氏血祠) / Dawn Choice
      if (enemy.id === "c2_ruyan") {
        if (r.renxin >= 6 || hasBlessing("bl_c2_silver_hairpin")) {
          openStoryEvent("evt_c2_hidden_a_intro");
        } else if (r.zhinian >= 6) {
          openStoryEvent("evt_c2_hidden_b_intro");
        } else {
          openStoryEvent("evt_c2_dawn_choice");
        }
        return;
      }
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
    r.levelPicks = r.levelPicks || {};
    playSfx("levelup");
    const onceIds = { max_ap: true, draw_plus: true, max_mana: true };
    const pool = DATA.levelUpChoices.filter(c =>
      !(c.id === "equip_slot" && r.equipSlots >= 4) &&
      !(c.id === "max_mana" && !r.usesMana) &&
      !(onceIds[c.id] && (r.levelPicks[c.id] || 0) >= 1)
    );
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
        r.levelPicks[ch.id] = (r.levelPicks[ch.id] || 0) + 1;
        if (ch.id === "equip_slot") r.equipSlots = Math.min(4, r.equipSlots + 1);
        else if (ch.id === "max_ap") r.maxAp += 1;
        else if (ch.id === "draw_plus") r.drawCount += 1;
        else if (ch.id === "max_hp") { r.maxHp += 6; r.hp = Math.min(r.maxHp, r.hp + 6); }
        else if (ch.id === "max_mana") { r.maxMana = (r.maxMana || 0) + 3; }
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
    let chFilter = "all";
    const enemyList = Object.keys(DATA.enemies).map(k => DATA.enemies[k]);
    const sceneList = (DATA.codex && DATA.codex.scenes) || [];
    const nodeList = (DATA.codex && DATA.codex.nodes) || [];
    const endingList = (DATA.codex && DATA.codex.endings) || [];
    const itemList = DATA.consumables || [];
    const tileImgOrPh = (ok, key, alt) => ok
      ? '<img loading="lazy" decoding="async" src="' + (ASSETS[key] || "") + '" alt="' + alt + '" />'
      : '<div class="codex-locked-ph">🔒</div>';
    const isCh2Enemy = e => String(e.id || "").startsWith("c2_");
    const isCh2Scene = sc => String(sc.id || "").startsWith("bg_c2_");
    const chPillsHtml = () =>
      '<div class="codex-ch-pills">' +
        '<button class="codex-ch-pill' + (chFilter === "all" ? " active" : "") + '" data-cx-ch="all">全部</button>' +
        '<button class="codex-ch-pill' + (chFilter === "ch1" ? " active" : "") + '" data-cx-ch="ch1">第一章·兰若</button>' +
        '<button class="codex-ch-pill' + (chFilter === "ch2" ? " active" : "") + '" data-cx-ch="ch2">第二章·纸郎</button>' +
      '</div>';

    const renderCodex = () => {
      const artProg = countUnlockedArtworks();
      let bodyHtml = "";

      if (tab === "enemies") {
        const unlE = enemyList.filter(e => !!(store.meta.unlockedEnemies && store.meta.unlockedEnemies[e.id])).length;
        const filtered = enemyList.map((e, i) => ({ e, i })).filter(({ e }) => chFilter === "all" || (chFilter === "ch2" ? isCh2Enemy(e) : !isCh2Enemy(e)));
        bodyHtml =
          '<p class="modal-sub">已遭遇妖邪 ' + unlE + ' / ' + enemyList.length + '（点击已解锁立绘可全屏鉴赏志异传记）</p>' +
          chPillsHtml() +
          '<div class="codex-grid-3">' +
            filtered.map(({ e, i }) => {
              const ok = !!(store.meta.unlockedEnemies && store.meta.unlockedEnemies[e.id]);
              return (
                '<div class="codex-tile' + (ok ? '' : ' locked') + '" data-cx-enemy="' + i + '">' +
                  tileImgOrPh(ok, e.art, ok ? e.name : "未知妖邪") +
                  '<div class="codex-tile-cap">' +
                    '<div class="codex-tile-name">' + (ok ? e.name : "？？？") + '</div>' +
                    '<div class="codex-tile-sub">' + (ok ? e.title : "尚未遭遇") + '</div>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>';
      } else if (tab === "scenes") {
        const unlS = sceneList.filter(s => !!(store.meta.unlockedScenes && store.meta.unlockedScenes[s.id])).length;
        const filtered = sceneList.map((sc, i) => ({ sc, i })).filter(({ sc }) => chFilter === "all" || (chFilter === "ch2" ? isCh2Scene(sc) : !isCh2Scene(sc)));
        bodyHtml =
          '<p class="modal-sub">已踏足山川绘卷 ' + unlS + ' / ' + sceneList.length + '（点击可全屏赏画）</p>' +
          chPillsHtml() +
          '<div class="codex-grid-2">' +
            filtered.map(({ sc, i }) => {
              const ok = !!(store.meta.unlockedScenes && store.meta.unlockedScenes[sc.id]);
              return (
                '<div class="codex-tile scene' + (ok ? '' : ' locked') + '" data-cx-scene="' + i + '">' +
                  tileImgOrPh(ok, sc.id, ok ? sc.name : "未知场景") +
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
                  tileImgOrPh(ok, it.art, ok ? it.name : "未知符物") +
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
                  tileImgOrPh(ok, nd.id, ok ? nd.name : "未知节点") +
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
                  tileImgOrPh(ok, c.art, ok ? c.name : "未知卡牌") +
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
                (ok ? '<img loading="lazy" decoding="async" src="' + (ASSETS[ed.art] || "") + '" alt="' + ed.name + '" />' : '<div class="codex-locked-ph" style="width:68px;height:68px;border-radius:8px;flex-shrink:0;">🔒</div>') +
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

      document.querySelectorAll("[data-cx-ch]").forEach(btn => {
        btn.onclick = () => {
          chFilter = btn.getAttribute("data-cx-ch");
          playSfx("card");
          renderCodex();
        };
      });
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
            showToast(e && e.isHiddenBoss ? "击败无相老僧后，仁心或执念深重者方能叩开地宫" : "尚未遭遇该妖邪");
            return;
          }
          openLightbox({
            art: e.art,
            altArt: e.artPhase2 || null,
            title: e.name,
            altTitle: e.namePhase2 || null,
            sub: e.title + " · 基础生命 " + e.hp + (e.passiveName ? " · 【" + e.passiveName + "】" : ""),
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
    const selChapter = store.meta.selectedChapter || 1;
    setBg(selChapter === 2 ? "bg_c2_02_liu_gate" : "bg_01_temple_gate");
    const subEl = document.getElementById("title-chapter-sub");
    if (subEl) subEl.textContent = selChapter === 2 ? "第二章 · 纸郎归家" : "第一章 · 暮雨兰若";
    const chPills = document.getElementById("chapter-pills");
    if (chPills) {
      chPills.innerHTML =
        '<div class="tier-pill' + (selChapter === 1 ? ' active' : '') + '" data-ch="1">第一章 · 暮雨兰若</div>' +
        '<div class="tier-pill' + (selChapter === 2 ? ' active' : '') + '" data-ch="2">第二章 · 纸郎归家</div>';
      chPills.querySelectorAll("[data-ch]").forEach(el => {
        el.onclick = () => {
          store.meta.selectedChapter = Number(el.getAttribute("data-ch"));
          persistState();
          playSfx("ui_click");
          renderTitle();
        };
      });
    }
    syncSoundButtons();
    playBgm("bgm_explore_late");
    const selCid = getSelectedClassId();
    const selCls = DATA.classes[selCid] || DATA.classes.rusheng;
    document.getElementById("title-hero-img").src = ASSETS[selCls.art] || ASSETS.char_scholar;
    document.getElementById("title-hero-name").textContent = selCls.title;
    document.getElementById("title-hero-tag").textContent = selCls.archetypeLine;
    document.getElementById("title-hero-desc").textContent = selCls.desc + "（血" + selCls.initHp + " · 行" + selCls.initAp + (selCls.initMana > 0 ? " · 灵" + selCls.initMana : "") + "）";
    const classStrip = document.getElementById("class-strip");
    if (classStrip) {
      const order = ["rusheng", "jiansheng", "fusheng", "dansheng"];
      classStrip.innerHTML = order.map(k => {
        const c = DATA.classes[k];
        return '<div class="class-pill' + (k === selCid ? ' active' : '') + '" data-class-id="' + k + '">' +
          '<img src="' + (ASSETS[c.badgeArt] || ASSETS.card_brush) + '" alt="' + c.name + '" />' +
          '<span>' + c.name + '</span>' +
        '</div>';
      }).join("");
      classStrip.querySelectorAll("[data-class-id]").forEach(el => {
        el.onclick = () => {
          store.meta.selectedClassId = el.getAttribute("data-class-id");
          persistState();
          playSfx("ui_click");
          renderTitle();
        };
      });
    }
    const contBtn = document.getElementById("btn-continue");
    contBtn.style.display = (store.run && store.run.active) ? "block" : "none";
    document.getElementById("btn-talents").textContent = "✦ 天赋 (" + availSparks() + "星火)";
    const artProg = countUnlockedArtworks();
    document.getElementById("btn-codex").textContent = "📖 志异录 (" + artProg.count + "/" + artProg.total + ")";

    const clearedForCh = selChapter === 2 ? (store.meta.maxClearedTierCh2 ?? -1) : (store.meta.maxClearedTier ?? -1);
    const maxUnlocked = Math.min(3, clearedForCh + 1);
    if ((store.meta.selectedTier || 0) > maxUnlocked) store.meta.selectedTier = 0;

    const pillsEl = document.getElementById("tier-pills");
    pillsEl.innerHTML = DATA.nightmares.map(n => {
      const locked = n.tier > maxUnlocked;
      const active = (store.meta.selectedTier || 0) === n.tier;
      return '<div class="tier-pill' + (active ? ' active' : '') + (locked ? ' locked' : '') + '" data-tier="' + n.tier + '">' +
        (locked ? '🔒 ' : '') + (n.tier === 0 ? '常世' : '劫数' + n.tier) +
      '</div>';
    }).join("");
    document.getElementById("tier-desc").textContent = difficulty(selChapter, store.meta.selectedTier || 0).desc;

    pillsEl.querySelectorAll("[data-tier]").forEach(el => {
      el.onclick = () => {
        const t = Number(el.getAttribute("data-tier"));
        if (t > maxUnlocked) { showToast("通关本章上一劫数即可解锁"); return; }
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
  bindLongPress(document.getElementById("btn-battle-skill"), () => {
    const cls = getRunClass();
    openInfoInspect({
      icon: "🏮", title: "战斗主动技 · " + cls.battleSkillName,
      badges: [combat && combat.battleSkillCd > 0 ? "冷却剩余 " + combat.battleSkillCd + " 回合" : "已就绪", "冷却 " + (cls.battleSkillCd || 3) + " 回合"],
      body: cls.battleSkillDesc
    });
  });
  bindLongPress(document.getElementById("btn-skill"), () => {
    const cls = getRunClass();
    openInfoInspect({
      icon: "📖", title: "探索技能 · " + cls.skillName,
      badges: [store.run && store.run.skillCd > 0 ? "还需 " + store.run.skillCd + " 场战斗" : "已就绪", "每 " + (cls.skillCooldown || 3) + " 战充能"],
      body: cls.skillDesc
    });
  });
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
    const cls = getRunClass();
    const cid = getRunClassId();
    r.skillCd = cls.skillCooldown || 3;
    if (cid === "jiansheng") {
      r.coins += 10;
      playSfx("coin");
      persistState();
      showToast("江湖觅宝：获得 10 盘缠！");
      openCardPickModal(cls.skillName, "你于江湖暗巷觅得 10 盘缠与奇招，择一加入牌库：", false, () => enterExplore());
    } else if (cid === "fusheng") {
      r.maxMana = (r.maxMana || 10) + 3;
      r.hp = Math.min(r.maxHp, r.hp + 6);
      persistState();
      playSfx("mana");
      showToast("灵泉聚气：灵气上限 +3，回复 6 点生命！");
      renderExplore();
    } else if (cid === "dansheng") {
      playSfx("brew");
      if ((r.pouch || []).length < POUCH_MAX) {
        addConsumableToPouch("cinnabar_pill");
        showToast("采药炼丹：顺手炼成 1 枚朱砂丹放入符囊！");
      }
      persistState();
      openCardPickModal(cls.skillName, "你采摘灵草炼制丹方，从下列丹生牌中择一收入牌库：", false, () => enterExplore());
    } else {
      persistState();
      openCardPickModal(cls.skillName, "你翻阅随身书卷，顿悟新法，择一加入牌库：", false, () => enterExplore());
    }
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
