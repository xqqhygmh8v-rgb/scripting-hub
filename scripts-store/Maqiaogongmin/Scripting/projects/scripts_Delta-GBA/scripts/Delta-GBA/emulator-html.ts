import { audioInputStep, buildGbaColorTable, createTempoStretcher } from "./playback"
import { EMU_JS_SOURCE, EMU_WASM_BASE64 } from "./emu-core"
import { LIBRARY_SORTS, sortLibrary } from "./library"
import { BATTERY_BYTES, DEFAULT_PREFS, readRomGameId, type EmulatorPrefs } from "./storage-bridge"

const SPEEDS = [1, 2, 3]

export function buildEmulatorHtml(initialPrefs: EmulatorPrefs): string {
  const safePrefsJson = JSON.stringify(initialPrefs).replace(/</g, "\\u003c")

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>Delta GBA</title>
<style>
  :root {
    --deck-bg: linear-gradient(180deg, #8624F5 0%, #6A11D8 52%, #5206B2 100%);
    --deck-rim: rgba(255, 255, 255, 0.22);
    --shoulder-bg: linear-gradient(180deg, #E4DFF2 0%, #C6BEDF 100%);
    --shoulder-pressed: linear-gradient(180deg, #BDB4D8 0%, #A398C6 100%);
    --shoulder-text: #7A7296;
    --well-bg: rgba(31, 4, 68, 0.52);
    --btn-bg: radial-gradient(circle at 35% 28%, #FFFFFF 0%, #E7E7EE 62%, #CFCFD9 100%);
    --btn-pressed: radial-gradient(circle at 50% 50%, #D5D5DF 0%, #BDBDCA 100%);
    --btn-text: #9494A3;
    --dpad-bg: linear-gradient(180deg, #F2F2F6 0%, #DCDCE4 100%);
    --dpad-tri: #C2C2CC;
    --label-color: #16052B;
    --accent: #8B2CF5;
  }

  body[data-skin="silver"] {
    --deck-bg: linear-gradient(180deg, #D8DCE3 0%, #B9C0CC 55%, #9DA6B5 100%);
    --deck-rim: rgba(255, 255, 255, 0.65);
    --shoulder-bg: linear-gradient(180deg, #8E96A4 0%, #6E7685 100%);
    --shoulder-pressed: linear-gradient(180deg, #636B78 0%, #4E5562 100%);
    --shoulder-text: #E9EDF2;
    --well-bg: rgba(35, 40, 50, 0.42);
    --btn-bg: radial-gradient(circle at 35% 28%, #4C525E 0%, #343943 65%, #232730 100%);
    --btn-pressed: radial-gradient(circle at 50% 50%, #262A33 0%, #1A1D24 100%);
    --btn-text: #C8CFD9;
    --dpad-bg: linear-gradient(180deg, #434954 0%, #2B303A 100%);
    --dpad-tri: #6E7685;
    --label-color: #2B303A;
    --accent: #5C677D;
  }

  body[data-skin="midnight"] {
    --deck-bg: linear-gradient(180deg, #1E1E28 0%, #13131B 58%, #0B0B10 100%);
    --deck-rim: rgba(155, 110, 255, 0.25);
    --shoulder-bg: linear-gradient(180deg, #353548 0%, #232332 100%);
    --shoulder-pressed: linear-gradient(180deg, #252536 0%, #191926 100%);
    --shoulder-text: #A59AC4;
    --well-bg: rgba(0, 0, 0, 0.68);
    --btn-bg: radial-gradient(circle at 35% 28%, #3B3B4E 0%, #262635 65%, #1A1A26 100%);
    --btn-pressed: radial-gradient(circle at 50% 50%, #20202E 0%, #14141E 100%);
    --btn-text: #C4B8E8;
    --dpad-bg: linear-gradient(180deg, #363648 0%, #232332 100%);
    --dpad-tri: #6A6388;
    --label-color: #9A92B5;
    --accent: #9B6EFF;
  }

  body[data-skin="atomic"] {
    --deck-bg: linear-gradient(180deg, rgba(108, 62, 198, 0.94) 0%, rgba(74, 34, 158, 0.96) 55%, rgba(48, 18, 116, 0.98) 100%);
    --deck-rim: rgba(210, 185, 255, 0.35);
    --shoulder-bg: linear-gradient(180deg, #C7B4F2 0%, #9E83DB 100%);
    --shoulder-pressed: linear-gradient(180deg, #967AD4 0%, #7C60BC 100%);
    --shoulder-text: #472B82;
    --well-bg: rgba(20, 6, 52, 0.56);
    --btn-bg: radial-gradient(circle at 35% 28%, #E6DCFA 0%, #C6B2EE 62%, #A68BD8 100%);
    --btn-pressed: radial-gradient(circle at 50% 50%, #B49CE0 0%, #9174C7 100%);
    --btn-text: #4F328B;
    --dpad-bg: linear-gradient(180deg, #DFD3F6 0%, #BA9FE6 100%);
    --dpad-tri: #7C5DB8;
    --label-color: #EAE0FF;
    --accent: #A57BFF;
  }

  * {
    box-sizing: border-box;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    -webkit-user-drag: none;
    user-select: none;
  }

  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #000000;
    color: #FFFFFF;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif;
  }

  #console {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: #000000;
  }

  /* ===== Top Screen Area ===== */
  #screen-stage {
    position: relative;
    flex: 1 1 56%;
    min-height: 0;
    background: #000000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding-top: env(safe-area-inset-top, 0px);
    overflow: hidden;
    container-type: size;
  }

  #screen-frame {
    position: relative;
    width: min(100cqw, 150cqh);
    aspect-ratio: 3 / 2;
    background: #000000;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  #gba-canvas {
    width: 100%;
    height: 100%;
    display: block;
    background: #000000;
    image-rendering: -webkit-optimize-contrast;
    image-rendering: crisp-edges;
    image-rendering: pixelated;
  }

  #screen-placeholder {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    background: radial-gradient(circle at 50% 45%, #1A0B2E 0%, #05020A 75%);
    cursor: pointer;
  }

  #screen-placeholder.hidden {
    display: none;
  }

  .placeholder-logo {
    width: 54px;
    height: 54px;
    opacity: 0.9;
  }

  .placeholder-title {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.88);
  }

  .placeholder-sub {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.52);
  }

  #hud-badges {
    position: absolute;
    top: calc(env(safe-area-inset-top, 0px) + 6px);
    right: 10px;
    display: flex;
    gap: 6px;
    pointer-events: none;
    z-index: 5;
  }

  .hud-pill {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    padding: 3px 8px;
    border-radius: 999px;
    background: rgba(20, 12, 34, 0.78);
    border: 1px solid rgba(255, 255, 255, 0.18);
    color: #E7DBFF;
    display: none;
  }

  .hud-pill.visible {
    display: inline-block;
  }

  /* ===== Bottom Delta Controller Deck ===== */
  #controller-deck {
    position: relative;
    flex: 0 0 44%;
    min-height: 292px;
    max-height: 410px;
    background: var(--deck-bg);
    box-shadow: inset 0 1px 0 var(--deck-rim);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding-bottom: max(env(safe-area-inset-bottom, 0px), 12px);
    overflow: hidden;
    touch-action: none;
  }

  /* Shoulder Bar with Center DELTA Cutout */
  #shoulder-bar {
    position: relative;
    height: 38px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-shrink: 0;
  }

  .speed-control {
    position: absolute;
    top: 0;
    left: 50%;
    transform: translateX(-50%);
    width: min(32%, 118px);
    height: 44px;
    background: #221035;
    color: #f4f2f9;
    border-radius: 0 0 12px 12px;
    box-shadow: inset 0 0 0 1px #ffffff35, 0 2px 5px #10071c70;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    pointer-events: auto;
    cursor: pointer;
    border: 0;
    font-family: inherit;
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
    z-index: 2;
  }

  .speed-control.active { background: #6333a2; }
  .speed-control:active { filter: brightness(1.24); }
  .speed-control .speed-cycle { color: #ddc5ff; font-size: 17px; }

  .btn-shoulder {
    width: 34%;
    height: 36px;
    background: var(--shoulder-bg);
    color: var(--shoulder-text);
    font-size: 18px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow:
      0 3px 6px rgba(10, 2, 24, 0.45),
      inset 0 2px 1px rgba(255, 255, 255, 0.55),
      inset 0 -2px 2px rgba(40, 25, 70, 0.22);
    transition: transform 0.04s ease, filter 0.04s ease;
    position: relative;
    z-index: 3;
  }

  .btn-shoulder.left {
    border-radius: 0 0 24px 0;
  }

  .btn-shoulder.right {
    border-radius: 0 0 0 24px;
  }

  .btn-shoulder.pressed {
    background: var(--shoulder-pressed);
    transform: translateY(1px);
    box-shadow: 0 1px 2px rgba(10, 2, 24, 0.5), inset 0 2px 4px rgba(0, 0, 0, 0.28);
  }

  /* Main Controls Area (D-Pad + B/A) */
  #main-controls {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 18px 4px 18px;
  }

  /* D-Pad */
  #dpad-zone {
    position: relative;
    width: 158px;
    height: 158px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .dpad-well {
    position: relative;
    width: 146px;
    height: 146px;
  }

  .dpad-well::before,
  .dpad-well::after {
    content: "";
    position: absolute;
    background: var(--well-bg);
    border-radius: 13px;
    box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.55);
  }

  .dpad-well::before {
    left: 44px;
    top: 0;
    width: 58px;
    height: 146px;
  }

  .dpad-well::after {
    top: 44px;
    left: 0;
    width: 146px;
    height: 58px;
  }

  .dpad-cross {
    position: absolute;
    inset: 6px;
    pointer-events: none;
  }

  .dpad-arm-v,
  .dpad-arm-h {
    position: absolute;
    background: var(--dpad-bg);
    border-radius: 9px;
    box-shadow:
      0 4px 8px rgba(14, 3, 34, 0.45),
      inset 0 2px 1px rgba(255, 255, 255, 0.85),
      inset 0 -2px 2px rgba(0, 0, 0, 0.14);
  }

  .dpad-arm-v {
    left: 43px;
    top: 0;
    width: 48px;
    height: 134px;
  }

  .dpad-arm-h {
    top: 43px;
    left: 0;
    width: 134px;
    height: 48px;
  }

  /* Cover inner shadow seam */
  .dpad-center-patch {
    position: absolute;
    left: 44px;
    top: 44px;
    width: 46px;
    height: 46px;
    background: var(--dpad-bg);
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .dpad-dimple {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: radial-gradient(circle at 60% 60%, rgba(255,255,255,0.45) 0%, rgba(160,160,175,0.28) 70%, rgba(110,110,128,0.38) 100%);
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.14);
  }

  .dpad-arrow {
    position: absolute;
    width: 0;
    height: 0;
    z-index: 3;
    transition: opacity 0.05s ease, transform 0.05s ease;
  }

  .dpad-arrow.up {
    top: 10px;
    left: 50%;
    transform: translateX(-50%);
    border-left: 10px solid transparent;
    border-right: 10px solid transparent;
    border-bottom: 16px solid var(--dpad-tri);
  }

  .dpad-arrow.down {
    bottom: 10px;
    left: 50%;
    transform: translateX(-50%);
    border-left: 10px solid transparent;
    border-right: 10px solid transparent;
    border-top: 16px solid var(--dpad-tri);
  }

  .dpad-arrow.left {
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    border-top: 10px solid transparent;
    border-bottom: 10px solid transparent;
    border-right: 16px solid var(--dpad-tri);
  }

  .dpad-arrow.right {
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    border-top: 10px solid transparent;
    border-bottom: 10px solid transparent;
    border-left: 16px solid var(--dpad-tri);
  }

  .dpad-arrow.active {
    filter: brightness(0.65);
    transform: translateX(-50%) scale(0.92);
  }
  .dpad-arrow.left.active,
  .dpad-arrow.right.active {
    transform: translateY(-50%) scale(0.92);
  }

  /* A / B Cluster */
  #ab-zone {
    position: relative;
    width: 164px;
    height: 152px;
    flex-shrink: 0;
  }

  .btn-round-well {
    position: absolute;
    width: 76px;
    height: 76px;
    border-radius: 50%;
    background: var(--well-bg);
    box-shadow: inset 0 2px 7px rgba(0, 0, 0, 0.58);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .btn-round-well.btn-b-pos {
    left: 4px;
    bottom: 10px;
  }

  .btn-round-well.btn-a-pos {
    right: 2px;
    top: 10px;
  }

  .btn-round {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: var(--btn-bg);
    color: var(--btn-text);
    font-size: 27px;
    font-weight: 500;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow:
      0 5px 10px rgba(10, 2, 26, 0.5),
      inset 0 2px 2px rgba(255, 255, 255, 0.9),
      inset 0 -3px 4px rgba(0, 0, 0, 0.16);
    transition: transform 0.04s ease;
  }

  .btn-round-well.pressed .btn-round {
    background: var(--btn-pressed);
    transform: scale(0.94) translateY(1px);
    box-shadow: 0 2px 4px rgba(10, 2, 26, 0.55), inset 0 2px 5px rgba(0, 0, 0, 0.28);
  }

  /* Bottom Utility Row (MENU, SELECT, START, Watermark) */
  #bottom-controls {
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding: 0 22px 4px 22px;
    flex-shrink: 0;
  }

  .small-btn-group {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    min-width: 44px;
    min-height: 44px;
    justify-content: center;
  }

  .center-pills {
    display: flex;
    align-items: center;
    gap: 34px;
  }

  .btn-dot-well {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: rgba(18, 4, 38, 0.72);
    box-shadow: inset 0 1px 4px rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 3px;
  }

  .btn-dot {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--btn-bg);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.9);
    transition: transform 0.04s ease;
  }

  .btn-dot.menu-green {
    background: radial-gradient(circle at 35% 28%, #85FF66 0%, #24D935 55%, #0D8C1C 100%);
    box-shadow: 0 0 8px rgba(56, 232, 72, 0.45), inset 0 1px 2px rgba(255, 255, 255, 0.75);
  }

  .small-btn-group.pressed .btn-dot {
    transform: scale(0.88);
    filter: brightness(0.84);
  }

  .small-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--label-color);
  }

  .speaker-grille {
    width: 44px;
    height: 18px;
    align-self: center;
    border-radius: 5px;
    background: repeating-linear-gradient(90deg, var(--well-bg) 0 3px, transparent 3px 7px);
    margin-bottom: 6px;
  }

  /* ===== Landscape Layout ===== */
  @media (orientation: portrait) and (max-width: 380px) {
    #main-controls { padding-inline: 0; }
    #dpad-zone, #ab-zone { transform: scale(0.88); }
    #ab-zone { margin-left: -12px; }
  }

  @media (orientation: landscape) {
    #console {
      flex-direction: row;
    }

    #screen-stage {
      flex: 1;
      height: 100%;
      padding: max(6px, env(safe-area-inset-top)) 0 max(6px, env(safe-area-inset-bottom));
    }

    #screen-frame {
      width: min(calc(100cqw - 320px), 150cqh);
    }

    #hud-badges {
      right: auto;
      left: 50%;
      transform: translateX(-50%);
    }

    #controller-deck {
      position: fixed;
      inset: 0;
      min-height: 0;
      max-height: none;
      background: transparent;
      box-shadow: none;
      pointer-events: none;
      padding: 0;
    }

    #shoulder-bar {
      position: fixed;
      top: max(env(safe-area-inset-top, 0px), 10px);
      left: max(env(safe-area-inset-left, 0px), 12px);
      right: max(env(safe-area-inset-right, 0px), 12px);
      height: 36px;
      pointer-events: none;
    }

    .speed-control {
      border-radius: 9px;
    }

    .btn-shoulder {
      width: 92px;
      height: 34px;
      border-radius: 14px !important;
      opacity: 0.78;
      pointer-events: auto;
    }

    #main-controls {
      position: fixed;
      left: max(env(safe-area-inset-left, 0px), 10px);
      right: max(env(safe-area-inset-right, 0px), 10px);
      top: 50%;
      transform: translateY(-48%);
      padding: 0;
      pointer-events: none;
    }

    #dpad-zone, #ab-zone {
      pointer-events: auto;
      opacity: 0.82;
      transform: scale(0.88);
    }

    #bottom-controls {
      position: fixed;
      left: max(env(safe-area-inset-left, 0px), 18px);
      right: max(env(safe-area-inset-right, 0px), 18px);
      bottom: max(env(safe-area-inset-bottom, 0px), 8px);
      padding: 0;
      pointer-events: none;
    }

    .small-btn-group {
      pointer-events: auto;
    }

    .small-label {
      color: rgba(255, 255, 255, 0.72);
    }

    .speaker-grille {
      visibility: hidden;
    }
  }

  /* ===== Overlays & Sheets (Library + Menu) ===== */
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(8, 4, 18, 0.84);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    z-index: 40;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 14px;
    padding-bottom: max(env(safe-area-inset-bottom, 0px), 16px);
  }

  .overlay.hidden {
    display: none;
  }

  .sheet {
    width: 100%;
    max-width: 440px;
    max-height: 86vh;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    background: #18171d;
    border: 0;
    border-radius: 20px;
    padding: 20px;
    touch-action: pan-y;
  }

  .sheet-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .sheet-title {
    font-size: 18px;
    font-weight: 700;
    color: #FFFFFF;
    margin: 0;
  }

  .sheet-sub {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.56);
    margin-top: 2px;
  }

  .icon-close {
    width: 40px;
    height: 40px;
    flex: 0 0 40px;
    border-radius: 50%;
    border: none;
    background: rgba(255, 255, 255, 0.12);
    color: #FFFFFF;
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
  }

  .primary-btn {
    width: 100%;
    padding: 13px 16px;
    border-radius: 14px;
    border: none;
    background: #7539cc;
    color: #FFFFFF;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  .primary-btn:active {
    filter: brightness(0.9);
  }

  .secondary-btn {
    min-height: 42px;
    padding: 10px 12px;
    border-radius: 12px;
    border: 0;
    background: rgba(255, 255, 255, 0.07);
    color: #F3EEFF;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    text-align: center;
  }

  .secondary-btn:active {
    background: rgba(255, 255, 255, 0.14);
  }

  .secondary-btn.active {
    background: rgba(139, 44, 245, 0.35);
    color: #FFFFFF;
  }

  .secondary-btn.danger {
    color: #FF8A8A;
  }

  #library-overlay {
    display: block;
    overflow: auto;
    background: #121117;
    padding: max(26px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right))
      max(30px, env(safe-area-inset-bottom)) max(22px, env(safe-area-inset-left));
    touch-action: pan-y;
  }

  #library-overlay.hidden { display: none; }
  .library-content { max-width: 1100px; margin: 0 auto; }
  .library-header { display: flex; justify-content: space-between; align-items: center; gap: 14px; }
  .library-heading { font-size: clamp(26px, 4vw, 36px); margin: 0; letter-spacing: -0.035em; }
  .library-tools { display: flex; align-items: center; gap: 8px; }
  .library-tools .primary-btn { width: auto; white-space: nowrap; }
  .library-filters { display: flex; gap: 8px; margin: 20px 0 0; }
  .library-filters[hidden], #core-status:empty { display: none; }
  #core-status { margin: 18px 0 0; }

  .library-filters > * {
    background: #23212a;
    border: 0;
    color: #fff;
    border-radius: 10px;
    min-height: 44px;
    padding: 8px 12px;
    font: inherit;
    font-size: 14px;
  }
  #library-search {
    min-width: 0;
    flex: 1;
    user-select: text;
    -webkit-user-select: text;
  }
  #library-sort { max-width: 48%; color-scheme: dark; cursor: pointer; }

  .rom-list {
    margin: 14px 0 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 170px), 1fr));
    gap: 20px 16px;
  }

  .rom-item {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 44px;
  }
  .rom-main {
    grid-column: 1 / -1; grid-row: 1;
    color: inherit; background: none; border: 0; border-radius: 10px; padding: 0;
    font: inherit; text-align: left; cursor: pointer;
  }
  .rom-main:hover .rom-cover { filter: brightness(1.12); }

  .rom-cover {
    aspect-ratio: 3 / 2;
    display: grid;
    place-items: center;
    position: relative;
    isolation: isolate;
    overflow: hidden;
    background: #292333;
    border-radius: 10px;
  }

  .rom-cover img, .state-preview { width: 100%; height: 100%; object-fit: cover; image-rendering: pixelated; }
  .rom-cover img { position: absolute; inset: 0; }

  .cartridge {
    width: 38%;
    height: 47%;
    border-radius: 6px 6px 11px 11px;
    background: #443853;
    display: grid;
    place-items: center;
  }
  .cartridge::after { content: ""; width: 60%; height: 42%; border-radius: 3px; background: #5e4d72; }
  .rom-caption {
    display: flex; flex-direction: column; justify-content: center; gap: 2px;
    min-height: 56px; padding: 6px 46px 6px 1px;
  }
  .rom-name {
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
    overflow: hidden; overflow-wrap: anywhere; font-size: 15px; font-weight: 650; line-height: 1.22;
  }
  .rom-pin { color: #cdc0df; font-size: 11px; }
  .rom-more { grid-column: 2; grid-row: 1; align-self: end; margin-bottom: 6px; font-size: 21px; background: none; }
  .rom-more:hover { background: #23212a; }
  .rom-list > .empty-state { grid-column: 1 / -1; }

  #game-actions {
    position: fixed; inset: auto 0 max(16px, env(safe-area-inset-bottom));
    width: min(360px, calc(100% - 28px)); margin: 0 auto; color: inherit;
  }
  #game-actions::backdrop { background: #0009; }
  #game-actions-title { overflow-wrap: anywhere; }
  .game-action-list { display: grid; gap: 8px; }

  #saves-overlay { z-index: 45; }
  #saves-overlay .sheet { max-width: 520px; }
  .save-block { margin-top: 18px; }
  .save-block h3 { font-size: 15px; margin: 0 0 7px; }
  .save-block p { font-size: 13px; color: #b9afc6; margin: 0 0 9px; }
  .save-block p:empty, .state-list:empty { display: none; }
  .save-actions { display: flex; flex-wrap: wrap; gap: 7px; }
  .state-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin: 10px 0; }
  .state-item { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; }
  .state-load {
    grid-column: 1 / -1; grid-row: 1; display: grid; gap: 6px; padding: 0;
    background: none; border: 0; color: #fff; text-align: left; cursor: pointer;
  }
  .state-thumb { display: block; aspect-ratio: 3 / 2; overflow: hidden; border-radius: 8px; background: #23212a; }
  .state-date { display: flex; align-items: center; min-height: 42px; padding-right: 52px; font-size: 12px; overflow-wrap: anywhere; }
  #resume-slot .state-date { padding: 0; }
  .state-remove { grid-column: 2; grid-row: 1; background: none; }
  #saves-overlay button:disabled { opacity: .45; cursor: default; }

  @media (max-width: 480px) {
    .rom-list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 10px; }
    #library-overlay { padding-left: max(14px, env(safe-area-inset-left)); padding-right: max(14px, env(safe-area-inset-right)); }
    .library-tools .primary-btn { padding-inline: 11px; }
  }

  .empty-state {
    padding: 24px 12px;
    text-align: center;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.56);
    line-height: 1.6;
  }

  .menu-section {
    margin-top: 14px;
  }

  .menu-label {
    font-size: 13px;
    font-weight: 600;
    color: #c6c2cf;
    margin-bottom: 8px;
  }
  .menu-details { margin-top: 14px; }
  .menu-details summary { padding: 10px 2px; color: #e6e2ec; font-size: 14px; cursor: pointer; }

  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .grid-3 {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 8px;
  }

  .grid-4 {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }

  .cheat-box {
    width: 100%;
    min-height: 68px;
    border-radius: 12px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(0, 0, 0, 0.35);
    color: #F4F0FF;
    padding: 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    resize: none;
    user-select: text;
    -webkit-user-select: text;
    touch-action: auto;
  }

  /* Loading & Toast */
  #loading-bar {
    position: fixed;
    inset: 0;
    background: rgba(6, 3, 14, 0.88);
    z-index: 60;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }

  #loading-bar.hidden {
    display: none;
  }

  .progress-track {
    width: 220px;
    height: 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    overflow: hidden;
  }

  .progress-fill {
    width: 0%;
    height: 100%;
    background: linear-gradient(90deg, #9B51E0, #C084FC);
    transition: width 0.12s linear;
  }

  #toast {
    position: fixed;
    top: calc(env(safe-area-inset-top, 0px) + 14px);
    left: 50%;
    transform: translateX(-50%) translateY(-16px);
    padding: 8px 16px;
    border-radius: 999px;
    background: rgba(24, 16, 40, 0.92);
    border: 1px solid rgba(168, 120, 255, 0.36);
    color: #F6F0FF;
    font-size: 13px;
    font-weight: 600;
    opacity: 0;
    pointer-events: none;
    z-index: 80;
    transition: opacity 0.2s ease, transform 0.2s ease;
    white-space: nowrap;
  }

  #toast.show {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }

  #dpad-zone::before { content: ""; position: absolute; inset: -10px; }
  .ab-roll { position: absolute; z-index: 1; left: 38%; top: 37%; width: 24%; height: 26%; transform: rotate(-35deg); }
  [data-btn].held .btn-round { outline: 3px solid #b88bff; outline-offset: 2px; }
  #btn-pad-menu { display: none; }
  body.gamepad-active #controller-deck { display: none; }
  body.gamepad-active #screen-frame { width: min(100cqw, 150cqh); }
  body.gamepad-active #btn-pad-menu {
    display: block; position: fixed; z-index: 8;
    right: max(12px, env(safe-area-inset-right)); bottom: max(12px, env(safe-area-inset-bottom));
    background: #221a32c7;
  }
  #screen-frame.lcd-grid::after {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background-image: linear-gradient(to right, transparent 75%, #07100836 75%),
      linear-gradient(to bottom, transparent 75%, #07100836 75%);
    background-size: calc(100% / 240) calc(100% / 160);
  }
  @media (orientation: landscape) {
    #hud-badges { top: calc(max(10px, env(safe-area-inset-top, 0px)) + 49px); }
    body.gamepad-active #hud-badges { top: max(10px, env(safe-area-inset-top)); }
  }

</style>
</head>
<body data-skin="${initialPrefs.skin}">
  <div id="console">
    <!-- Top Screen Stage -->
    <div id="screen-stage">
      <div id="hud-badges">
        <span id="badge-fps" class="hud-pill">60 FPS</span>
      </div>
      <div id="screen-frame">
        <canvas id="gba-canvas" width="240" height="160"></canvas>
        <div id="screen-placeholder">
          <svg class="placeholder-logo" viewBox="0 0 64 64" fill="none">
            <path d="M32 7L57 53H7L32 7Z" stroke="#9B51E0" stroke-width="4.5" stroke-linejoin="round"/>
            <path d="M32 23L44 46H20L32 23Z" fill="#9B51E0" fill-opacity="0.35"/>
          </svg>
          <div class="placeholder-title">DELTA GBA</div>
          <div class="placeholder-sub">点击导入或选择 .gba 游戏</div>
        </div>
      </div>
    </div>

    <!-- Bottom Delta Controller Deck -->
    <div id="controller-deck">
      <div id="shoulder-bar">
        <div class="btn-shoulder left" data-btn="l">L</div>
        <button class="speed-control" id="btn-fast-toggle" type="button">
          <span id="speed-label">速度 1×</span><span class="speed-cycle" aria-hidden="true">↻</span>
        </button>
        <div class="btn-shoulder right" data-btn="r">R</div>
      </div>

      <div id="main-controls">
        <div id="dpad-zone">
          <div class="dpad-well">
            <div class="dpad-cross">
              <div class="dpad-arm-v"></div>
              <div class="dpad-arm-h"></div>
              <div class="dpad-center-patch"><div class="dpad-dimple"></div></div>
              <div class="dpad-arrow up" id="arr-up"></div>
              <div class="dpad-arrow down" id="arr-down"></div>
              <div class="dpad-arrow left" id="arr-left"></div>
              <div class="dpad-arrow right" id="arr-right"></div>
            </div>
          </div>
        </div>

        <div id="ab-zone">
          <div class="ab-roll" data-btn="ab" aria-hidden="true"></div>
          <div class="btn-round-well btn-b-pos" data-btn="b">
            <div class="btn-round">B</div>
          </div>
          <div class="btn-round-well btn-a-pos" data-btn="a">
            <div class="btn-round">A</div>
          </div>
        </div>
      </div>

      <div id="bottom-controls">
        <div class="small-btn-group" id="btn-menu">
          <div class="btn-dot-well">
            <div class="btn-dot menu-green"></div>
          </div>
          <span class="small-label">MENU</span>
        </div>

        <div class="center-pills">
          <div class="small-btn-group" data-btn="select">
            <div class="btn-dot-well">
              <div class="btn-dot"></div>
            </div>
            <span class="small-label">SELECT</span>
          </div>
          <div class="small-btn-group" data-btn="start">
            <div class="btn-dot-well">
              <div class="btn-dot"></div>
            </div>
            <span class="small-label">START</span>
          </div>
        </div>

        <div class="speaker-grille" aria-hidden="true"></div>
      </div>
    </div>
  </div>

  <button id="btn-pad-menu" class="secondary-btn" aria-label="模拟器菜单">MENU</button>

  <section id="library-overlay" class="overlay" aria-label="游戏库">
    <div class="library-content">
      <header class="library-header">
        <h1 class="library-heading">游戏库</h1>
        <div class="library-tools">
          <button class="primary-btn" id="btn-import-rom">导入游戏</button>
          <button class="icon-close" id="btn-close-lib" aria-label="返回正在玩的游戏" hidden>×</button>
        </div>
      </header>
      <input type="file" id="fallback-file-input" accept=".gba" hidden />
      <div id="library-filters" class="library-filters" hidden>
        <input type="search" id="library-search" placeholder="搜索游戏" aria-label="搜索游戏" />
        <select id="library-sort" aria-label="游戏排序">
          ${LIBRARY_SORTS.map(({ id, label }) => `<option value="${id}">${label}</option>`).join("")}
        </select>
      </div>
      <p class="sheet-sub" id="core-status" role="status">正在载入游戏库…</p>
      <div class="rom-list" id="rom-list"></div>
    </div>
  </section>

  <dialog id="game-actions" class="sheet" aria-labelledby="game-actions-title">
    <header class="sheet-header">
      <h2 id="game-actions-title" class="sheet-title"></h2>
      <button class="icon-close" id="btn-close-game-actions" aria-label="关闭游戏管理">×</button>
    </header>
    <div class="game-action-list">
      <button id="btn-pin-game" class="secondary-btn"></button>
      <button id="btn-delete-game" class="secondary-btn danger">删除游戏</button>
    </div>
  </dialog>

  <section id="saves-overlay" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="saves-title">
    <div class="sheet">
      <header class="sheet-header">
        <h2 id="saves-title" class="sheet-title">读取存档</h2>
        <button class="icon-close" id="btn-close-saves" aria-label="返回游戏菜单">×</button>
      </header>
      <div id="resume-block" class="save-block" hidden>
        <h3>上次离开处</h3>
        <div id="resume-slot" class="state-list"></div>
      </div>
      <div class="save-block">
        <h3>即时存档</h3>
        <p id="states-caption"></p>
        <div id="state-list" class="state-list"></div>
      </div>
      <div class="save-block">
        <h3>游戏内存档 (.sav)</h3>
        <p id="battery-caption"></p>
        <div class="save-actions">
          <button id="btn-load-battery" class="secondary-btn">从游戏内存档重启</button>
          <button id="btn-import-battery" class="secondary-btn">导入 .sav</button>
          <button id="btn-export-battery" class="secondary-btn">导出 .sav</button>
          <button id="btn-export-backup" class="secondary-btn" hidden>导出读档前备份</button>
        </div>
      </div>
    </div>
  </section>

  <!-- Pause / MENU Sheet -->
  <div id="menu-overlay" class="overlay hidden">
    <div class="sheet">
      <div class="sheet-header">
        <h2 class="sheet-title" id="menu-game-title">Delta GBA</h2>
      </div>

      <button class="primary-btn" id="btn-resume">继续游戏</button>

      <div class="menu-section grid-2">
        <button class="secondary-btn" id="btn-quick-state">保存当前画面</button>
        <button class="secondary-btn" id="btn-open-saves">读取存档</button>
      </div>

      <div class="menu-section">
        <div class="menu-label">运行速度</div>
        <div class="grid-3">
          ${SPEEDS.map((speed) => `<button class="secondary-btn" data-speed="${speed}">${speed}×</button>`).join("")}
        </div>
      </div>

      <details class="menu-details">
        <summary>模拟器设置</summary>
        <div class="menu-section">
          <div class="menu-label">掌机皮肤</div>
          <div class="grid-4">
            <button class="secondary-btn" data-skin-opt="purple">经典紫</button>
            <button class="secondary-btn" data-skin-opt="silver">银色 SP</button>
            <button class="secondary-btn" data-skin-opt="midnight">午夜黑</button>
            <button class="secondary-btn" data-skin-opt="atomic">透明紫</button>
          </div>
        </div>

        <div class="menu-section grid-3">
          <button class="secondary-btn" id="btn-toggle-sound">声音</button>
          <button class="secondary-btn" id="btn-toggle-haptics">震动</button>
          <button class="secondary-btn" id="btn-toggle-fps">帧率</button>
        </div>

        <div class="menu-section">
          <div class="menu-label">画面</div>
          <div class="grid-2">
            <button class="secondary-btn" data-pref="lcdGrid">LCD 网格</button>
            <button class="secondary-btn" data-pref="gbaColor">GBA 色彩</button>
          </div>
        </div>

        <div class="menu-section">
          <div class="menu-label">按键锁定</div>
          <div class="grid-3">
            <button class="secondary-btn" data-hold="a">锁定 A</button>
            <button class="secondary-btn" data-hold="b">锁定 B</button>
            <button class="secondary-btn" data-pref="doubleTapHold">双击锁定</button>
          </div>
        </div>
      </details>
      <button class="secondary-btn" id="btn-show-touch" hidden>显示触控按键</button>
      <details class="menu-details">
        <summary>金手指</summary>
        <textarea id="cheat-input" class="cheat-box" aria-label="金手指代码" placeholder="每行一条，例如：&#10;82025840 0044"></textarea>
        <div class="grid-2" style="margin-top:8px">
          <button class="secondary-btn" id="btn-save-cheats">保存并应用</button>
          <button class="secondary-btn" id="btn-reset-game">重启当前游戏</button>
        </div>
      </details>

      <div class="menu-section">
        <div class="grid-2">
          <button class="secondary-btn" id="btn-open-library">返回游戏库</button>
          <button class="secondary-btn danger" id="btn-exit-app">退出模拟器</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Loading Indicator -->
  <div id="loading-bar" class="hidden">
    <div id="loading-text" style="font-size:14px;font-weight:600;color:#F2EBFF;">正在加载 ROM…</div>
    <div class="progress-track"><div class="progress-fill" id="progress-fill"></div></div>
  </div>

  <div id="toast"></div>

<script>
(function() {
  "use strict";

  const INITIAL_PREFS = ${safePrefsJson};
  const WASM_BASE64 = ${JSON.stringify(EMU_WASM_BASE64)};
  const romGameId = ${readRomGameId.toString()};
  const audioInputStep = ${audioInputStep.toString()};
  const createTempoStretcher = ${createTempoStretcher.toString()};
  const buildGbaColorTable = ${buildGbaColorTable.toString()};
  const sortLibrary = ${sortLibrary.toString()};
  const KEY_LIST = ["a", "b", "select", "start", "right", "left", "up", "down", "r", "l"];
  const WASM_SAVE_LEN = ${BATTERY_BYTES};
  const FRAME_MS = 1000 * 280896 / 16777216;
  const SPEEDS = ${JSON.stringify(SPEEDS)};
  const AUDIO_BLOCK_SIZE = 1024;
  const TEMPO_HOP = AUDIO_BLOCK_SIZE / 2;
  const AUDIO_QUEUE_LIMIT = 4900;
  const AUDIO_FIFO_MAXLEN = AUDIO_QUEUE_LIMIT * Math.max(...SPEEDS);

  const prefs = Object.assign(${JSON.stringify(DEFAULT_PREFS)}, INITIAL_PREFS);
  let isWasmReady = false;
  let isRunning = false;
  let speedMultiplier = 1;
  let currentGame = null;

  let romBufferPtr = 0;
  let wasmSaveBuf = null;
  let fbImageData = null;
  let wasmAudioBuf = null;
  let saveDirty = false;
  let pendingSave = null;
  let isLoadingRom = false;
  let appBackground = false;
  let pageDismissed = false;
  let pageHidden = false;
  let checkpointFrame = -1;
  let pendingCheckpoint = null;
  let frameCount = 0;
  let fpsFrameCounter = 0;
  let fpsLastStamp = performance.now();
  let nextFrameAt = null;

  const canvas = document.getElementById("gba-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const placeholder = document.getElementById("screen-placeholder");
  const libraryOverlay = document.getElementById("library-overlay");
  const menuOverlay = document.getElementById("menu-overlay");
  const loadingBar = document.getElementById("loading-bar");
  const loadingText = document.getElementById("loading-text");
  const progressFill = document.getElementById("progress-fill");
  const toastEl = document.getElementById("toast");
  const badgeFps = document.getElementById("badge-fps");

  // Audio ring buffer
  let audioCtx = null;
  let scriptNode = null;
  const audioFifoL = new Int16Array(AUDIO_FIFO_MAXLEN);
  const audioFifoR = new Int16Array(AUDIO_FIFO_MAXLEN);
  const tempo = createTempoStretcher(TEMPO_HOP);
  let audioHead = 0;
  let audioCnt = 0;
  let audioPhase = 0;
  let audioGain = 0;
  let audioReady = false;

  let filteredFrame = null;
  let colorTable = null;

  // Input state
  const touchButtons = Object.create(null);
  const heldButtons = new Set();
  const lastTap = new Map();
  const kbButtons = Object.create(null);
  const dpadState = { up: false, down: false, left: false, right: false };
  const activeTouches = new Map(); // pointer ID to held button

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1700);
  }

  function hasNativeBridge() {
    return !!(window.webkit && window.webkit.messageHandlers);
  }

  async function callNative(name, payload) {
    if (!hasNativeBridge() || !window.webkit.messageHandlers[name]) {
      return null;
    }
    return await window.webkit.messageHandlers[name].postMessage(payload === undefined ? {} : payload);
  }

  function haptic(style) {
    if (!prefs.hapticsEnabled) return;
    callNative("haptic", { style: style || "light" }).catch(() => {});
  }

  function base64ToUint8Array(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function uint8ArrayToBase64(u8) {
    const chunk = 0x8000;
    const parts = [];
    for (let i = 0; i < u8.length; i += chunk) {
      parts.push(String.fromCharCode.apply(null, u8.subarray(i, i + chunk)));
    }
    return btoa(parts.join(""));
  }

  // ===== Audio =====
  function resetAudio() {
    audioHead = audioCnt = audioPhase = audioGain = 0;
    audioReady = false;
    tempo.reset();
  }

  function ensureAudio() {
    if (!prefs.soundEnabled || pageHidden) return;
    if (audioCtx) {
      if (audioCtx.state !== "running") {
        audioCtx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      audioCtx = new AudioCtor({ latencyHint: "interactive", sampleRate: 48000 });
      if (currentGame) window.Module._emuSetSampleRate(audioCtx.sampleRate);
      scriptNode = audioCtx.createScriptProcessor(AUDIO_BLOCK_SIZE, 0, 2);
      scriptNode.onaudioprocess = function(ev) {
        const outL = ev.outputBuffer.getChannelData(0);
        const outR = ev.outputBuffer.getChannelData(1);
        outL.fill(0);
        outR.fill(0);
        if (!isRunning || pageHidden || !prefs.soundEnabled) return;
        const rate = speedMultiplier;
        const target = 2 * AUDIO_BLOCK_SIZE * rate;
        if (!audioReady) {
          if (audioCnt < target) return;
          audioReady = true;
        }
        const step = audioInputStep(audioCnt, target);
        if (rate > 1) {
          for (let offset = 0; offset < outL.length; offset += TEMPO_HOP) {
            const phase = audioPhase + rate * TEMPO_HOP * step;
            const used = Math.floor(phase);
            if (audioCnt < Math.max(tempo.requiredFrames, used)) {
              audioReady = false;
              audioPhase = audioGain = 0;
              tempo.reset();
              break;
            }
            tempo.render(audioFifoL, audioFifoR, audioHead, outL, outR, offset);
            for (let i = offset; i < offset + TEMPO_HOP && audioGain < 1; i++) {
              audioGain = Math.min(1, audioGain + 1 / 64);
              outL[i] *= audioGain;
              outR[i] *= audioGain;
            }
            audioPhase = phase - used;
            audioHead = (audioHead + used) % AUDIO_FIFO_MAXLEN;
            audioCnt -= used;
          }
          return;
        }
        for (let i = 0; i < outL.length; i++) {
          const phase = audioPhase + step;
          const used = Math.floor(phase);
          if (audioCnt < 2) {
            audioReady = false;
            audioPhase = audioGain = 0;
            break;
          }
          const next = (audioHead + 1) % AUDIO_FIFO_MAXLEN;
          const left = audioFifoL[audioHead] + (audioFifoL[next] - audioFifoL[audioHead]) * audioPhase;
          const right = audioFifoR[audioHead] + (audioFifoR[next] - audioFifoR[audioHead]) * audioPhase;
          audioGain = Math.min(1, audioGain + 1 / 64);
          const gain = Math.min(audioGain, (audioCnt - 1) / 64) / 32768;
          outL[i] = left * gain;
          outR[i] = right * gain;
          audioPhase = phase - used;
          audioHead = (audioHead + used) % AUDIO_FIFO_MAXLEN;
          audioCnt -= used;
        }
      };
      scriptNode.connect(audioCtx.destination);
      audioCtx.resume().catch(() => {});
    } catch (e) {
      console.warn("Audio init failed:", e);
    }
  }

  // Global callback required by 44gba.wasm
  window.writeAudio = function(ptr, frames) {
    if (!audioCtx || audioCtx.state !== "running" || pageHidden || !prefs.soundEnabled) return;
    if (!wasmAudioBuf || wasmAudioBuf.byteOffset !== ptr || wasmAudioBuf.length !== frames * 2 ||
        wasmAudioBuf.buffer !== window.Module.HEAPU8.buffer) {
      wasmAudioBuf = new Int16Array(window.Module.HEAPU8.buffer, ptr, frames * 2);
    }
    const overflow = Math.max(0, audioCnt + frames - AUDIO_QUEUE_LIMIT * speedMultiplier);
    audioHead = (audioHead + overflow) % AUDIO_FIFO_MAXLEN;
    audioCnt -= overflow;
    let tail = (audioHead + audioCnt) % AUDIO_FIFO_MAXLEN;
    for (let i = 0; i < frames; i++) {
      audioFifoL[tail] = wasmAudioBuf[i * 2];
      audioFifoR[tail] = wasmAudioBuf[i * 2 + 1];
      tail = (tail + 1) % AUDIO_FIFO_MAXLEN;
    }
    audioCnt += frames;
  };

  // Global callback required by 44gba.wasm
  window.wasmReady = function() {
    const M = window.Module;
    romBufferPtr = M._emuGetSymbol(1);
    const savePtr = M._emuGetSymbol(2);
    wasmSaveBuf = M.HEAPU8.subarray(savePtr, savePtr + WASM_SAVE_LEN);
    const fbPtr = M._emuGetSymbol(3);
    fbImageData = new ImageData(new Uint8ClampedArray(M.HEAPU8.buffer).subarray(fbPtr, fbPtr + 240 * 160 * 4), 240, 160);
    isWasmReady = true;
    refreshLibrary();
  };

  function getKeyBitmask() {
    let mask = 0;
    for (let i = 0; i < KEY_LIST.length; i++) {
      const k = KEY_LIST[i];
      const active = touchButtons[k] || kbButtons[k] || dpadState[k] || heldButtons.has(k);
      if (active) mask |= (1 << i);
    }
    return mask | padMask;
  }

  function drawFrame() {
    if (!fbImageData) return;
    if (!prefs.gbaColor) {
      ctx.putImageData(fbImageData, 0, 0);
      return;
    }
    if (!colorTable) colorTable = buildGbaColorTable();
    if (!filteredFrame) filteredFrame = ctx.createImageData(canvas.width, canvas.height);
    const raw = fbImageData.data;
    const colored = filteredFrame.data;
    for (let i = 0; i < raw.length; i += 4) {
      const index = (((raw[i] >> 3) << 10) | ((raw[i + 1] >> 3) << 5) | (raw[i + 2] >> 3)) * 3;
      colored[i] = colorTable[index];
      colored[i + 1] = colorTable[index + 1];
      colored[i + 2] = colorTable[index + 2];
      colored[i + 3] = 255;
    }
    ctx.putImageData(filteredFrame, 0, 0);
  }

  function stepFrame(draw) {
    if (!isRunning || !isWasmReady) return;
    frameCount++;
    window.Module._emuRunFrame(getKeyBitmask());
    if (frameCount % 15 === 0) checkAutoSave();
    if (draw && fbImageData) {
      drawFrame();
      fpsFrameCounter++;
      const now = performance.now();
      if (now - fpsLastStamp >= 500) {
        const fps = Math.round((fpsFrameCounter * 1000) / (now - fpsLastStamp));
        badgeFps.textContent = fps + " FPS";
        fpsFrameCounter = 0;
        fpsLastStamp = now;
      }
    }
  }

  function mainLoop(now) {
    requestAnimationFrame(mainLoop);
    if (!pageHidden && currentGame) pollGamepads();
    if (pageHidden || !isRunning || !isWasmReady) {
      nextFrameAt = null;
      return;
    }
    const interval = FRAME_MS / speedMultiplier;
    if (nextFrameAt === null || now - nextFrameAt > 2 * FRAME_MS) nextFrameAt = now;
    if (now < nextFrameAt) return;
    const count = Math.floor((now - nextFrameAt) / interval) + 1;
    nextFrameAt += count * interval;
    for (let i = 0; i < count; i++) stepFrame(i === count - 1);
  }
  requestAnimationFrame(mainLoop);

  // ===== Save Management =====
  function clearSaveState() {
    saveDirty = false;
    if (isWasmReady) {
      window.Module._emuUpdateSavChangeFlag();
    }
  }

  async function persistCurrentSave(silent) {
    if (!currentGame || !wasmSaveBuf) return false;
    while (pendingSave) await pendingSave;
    if (window.Module._emuUpdateSavChangeFlag()) saveDirty = true;
    if (!saveDirty) return true;
    saveDirty = false;
    const gameId = currentGame.gameId;
    const base64 = uint8ArrayToBase64(wasmSaveBuf);
    pendingSave = (async () => {
      try {
        if (hasNativeBridge()) {
          const res = await callNative("saveBattery", { gameId, base64 });
          if (!res || !res.ok) throw new Error((res && res.error) || "无法写入存档");
        } else {
          localStorage.setItem("delta_gba_sav_" + gameId, base64);
        }
        if (!silent) showToast("已保存存档");
        return true;
      } catch (err) {
        saveDirty = true;
        if (!silent) showToast("保存失败：" + err.message);
        return false;
      }
    })();
    try {
      return await pendingSave;
    } finally {
      pendingSave = null;
    }
  }

  function checkAutoSave() {
    if (window.Module._emuUpdateSavChangeFlag()) {
      saveDirty = true;
    } else if (saveDirty && !pendingSave) {
      void persistCurrentSave(false);
    }
  }

  async function checkpoint(silent = true) {
    if (!currentGame) return true;
    const battery = persistCurrentSave(silent);
    if (currentGame.romDigest && checkpointFrame !== frameCount && !pendingCheckpoint) {
      const frame = frameCount;
      pendingCheckpoint = saveState(true)
        .then(() => { checkpointFrame = frame; return true; })
        .catch((error) => {
          if (!silent) showToast("无法保存上次离开处：" + error.message);
          return false;
        })
        .finally(() => { pendingCheckpoint = null; });
    }
    const [batterySaved, stateSaved] = await Promise.all([battery, pendingCheckpoint ?? true]);
    return batterySaved && stateSaved;
  }

  function updateVisibility() {
    const hidden = appBackground || pageDismissed || document.hidden;
    if (pageHidden === hidden) return;
    pageHidden = hidden;
    resetAudio();
    resetTransientInput();
    if (hidden) {
      void checkpoint();
      if (audioCtx?.state === "running") audioCtx.suspend().catch(() => {});
    } else if (isRunning) {
      ensureAudio();
    }
  }

  window.__DELTA_SCENE__ = function(background) {
    appBackground = background;
    updateVisibility();
  };
  window.__DELTA_CHECKPOINT__ = checkpoint;
  document.addEventListener("visibilitychange", updateVisibility);
  window.addEventListener("pagehide", () => { pageDismissed = true; updateVisibility(); });
  window.addEventListener("pageshow", () => { pageDismissed = false; updateVisibility(); });

  function applyCheats(rawCode) {
    let applied = 0;
    let ignored = 0;
    const M = window.Module;
    const ptrGBuf = M._emuGetSymbol(4);
    const gbuf = M.HEAPU8.subarray(ptrGBuf, ptrGBuf + 0x1000);
    const enc = new TextEncoder();
    const lines = rawCode.split(/\\r?\\n/);
    for (const rawLine of lines) {
      const compact = rawLine.trim().replace(/\\s+/g, "").toUpperCase();
      if (!compact) continue;
      if (!/^(?:[0-9A-F]{12}|[0-9A-F]{16})$/.test(compact)) {
        ignored++;
        continue;
      }
      let formatted = compact;
      if (compact.length === 12) {
        formatted = compact.slice(0, 8) + " " + compact.slice(8, 12);
      }
      const bytes = enc.encode(formatted);
      gbuf.set(bytes);
      gbuf[bytes.length] = 0;
      if (M._emuAddCheat(ptrGBuf) === 0) applied++;
      else ignored++;
    }
    return { applied, ignored };
  }

  function setBattery(base64) {
    wasmSaveBuf.fill(0xff);
    if (base64) wasmSaveBuf.set(base64ToUint8Array(base64).subarray(0, WASM_SAVE_LEN));
  }

  async function readState(game, id) {
    const result = await callNative("readState", {
      fileName: game.fileName, romDigest: game.romDigest, gameId: game.gameId, id,
    });
    if (!result?.base64) throw new Error("无法读取即时存档。");
    return base64ToUint8Array(result.base64);
  }

  function applyState(bytes) {
    const M = window.Module;
    if (bytes.length !== M._emuStateSize()) throw new Error("即时存档格式与当前内核不匹配。");
    M.HEAPU8.set(bytes, M._emuGetSymbol(5));
    if (!M._emuReadState(bytes.length)) throw new Error("当前内核无法读取该即时存档。");
    resetAudio();
    nextFrameAt = null;
    checkpointFrame = -1;
    drawFrame();
  }

  function resumeGame() {
    if (!currentGame) return;
    savesOverlay.classList.add("hidden");
    placeholder.classList.add("hidden");
    libraryOverlay.classList.add("hidden");
    menuOverlay.classList.add("hidden");
    ensureAudio();
    isRunning = true;
  }

  async function bootRomBytes(u8, meta, stateId, fallback) {
    if (!isWasmReady) throw new Error("内核尚未就绪，请稍候");
    if (u8.length < 0xc0 || u8[0xb2] !== 0x96) throw new Error("不是有效的 GBA ROM 文件");

    isRunning = false;
    if (currentGame && !(await persistCurrentSave(false))) return;
    resetAudio();
    const game = {
      fileName: meta.fileName,
      displayName: meta.fileName.replace(/\\.gba$/i, ""),
      gameId: meta.gameId || romGameId(u8, meta.fileName),
      romDigest: meta.romDigest,
    };
    let savedState = null;
    if (stateId) {
      try {
        savedState = await readState(game, stateId);
      } catch (error) {
        if (!fallback) throw error;
      }
    }
    const saveRes = await callNative("loadSave", { gameId: game.gameId });
    let savedBase64 = saveRes?.base64;
    if (!hasNativeBridge()) {
      try {
        savedBase64 = localStorage.getItem("delta_gba_sav_" + game.gameId);
      } catch {
        // Browsers can deny local storage access.
      }
    }
    const cheatRes = await callNative("loadCheats", { gameId: game.gameId });

    const M = window.Module;
    M._emuClearCheats();
    M.HEAPU8.fill(0, romBufferPtr, romBufferPtr + 32 * 1024 * 1024);
    M.HEAPU8.set(u8, romBufferPtr);
    M._emuLoadROM(u8.length);
    if (audioCtx) M._emuSetSampleRate(audioCtx.sampleRate);

    setBattery(savedBase64);
    M._emuResetCpu();
    currentGame = game;
    heldButtons.clear();
    resetTransientInput();
    checkpointFrame = -1;
    clearSaveState();

    const cheatCode = cheatRes?.code || "";
    document.getElementById("cheat-input").value = cheatCode;
    if (cheatCode) applyCheats(cheatCode);
    if (savedState) {
      try {
        applyState(savedState);
      } catch (error) {
        if (!fallback) throw error;
        savedState = null;
      }
    }
    if (prefs.recentRoms[0] !== game.fileName) {
      prefs.recentRoms = [game.fileName, ...prefs.recentRoms.filter(name => name !== game.fileName)];
      callNative("setPrefs", { recentRoms: prefs.recentRoms }).catch(() => {});
    }
    resumeGame();
    showToast(savedState
      ? (fallback ? "已回到上次离开处" : "已读取即时存档")
      : stateId ? "无法恢复上次离开处，已正常启动" : "已载入 " + game.displayName);
  }

  async function loadRomByName(fileName, { stateId, reload, fallback } = {}) {
    if (isLoadingRom) return;
    if (!isWasmReady) {
      showToast("正在初始化内核，请稍候");
      return;
    }
    ensureAudio();
    isLoadingRom = true;
    try {
      if (!reload && currentGame?.fileName === fileName) {
        if (stateId) {
          if (!(await persistCurrentSave(false))) return;
          applyState(await readState(currentGame, stateId));
          showToast("已读取即时存档");
        }
        resumeGame();
        return;
      }
      loadingText.textContent = "正在读取 " + fileName.replace(/\\.gba$/i, "") + "…";
      progressFill.style.width = "4%";
      loadingBar.classList.remove("hidden");
      const meta = await callNative("getRomMeta", { fileName });
      if (!meta?.ok) throw new Error(meta?.error || "读取 ROM 失败");

      const romBytes = new Uint8Array(meta.size);
      try {
        for (let offset = 0; offset < meta.size; offset += meta.chunkSize) {
          const length = Math.min(meta.chunkSize, meta.size - offset);
          const chunk = await callNative("readRomChunk", { fileName, offset, length });
          if (!chunk?.ok || !chunk.base64) throw new Error(chunk?.error || "分块读取失败");
          const part = base64ToUint8Array(chunk.base64);
          if (part.length !== length) throw new Error("ROM 分块大小不符");
          romBytes.set(part, offset);
          progressFill.style.width = Math.round((offset + length) / meta.size * 100) + "%";
        }
      } finally {
        await callNative("releaseRomCache", {}).catch(() => {});
      }
      await bootRomBytes(romBytes, meta, stateId, fallback);
    } catch (error) {
      showToast("加载失败：" + error.message);
    } finally {
      isLoadingRom = false;
      loadingBar.classList.add("hidden");
    }
  }

  // ===== Library =====
  const librarySearch = document.getElementById("library-search");
  const librarySort = document.getElementById("library-sort");
  const gameActions = document.getElementById("game-actions");
  const pinGame = document.getElementById("btn-pin-game");
  let managedGame = null;
  let games = [];

  function coverImage(base64, className) {
    const img = document.createElement("img");
    img.src = "data:image/jpeg;base64," + base64;
    img.className = className;
    img.alt = "";
    return img;
  }

  const previewRequests = new WeakMap();
  const previewObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const frame = entry.target;
      const request = previewRequests.get(frame);
      previewObserver.unobserve(frame);
      if (!request) continue;
      callNative("statePreview", request).then((result) => {
        if (frame.isConnected && result?.base64) frame.replaceChildren(coverImage(result.base64, request.className));
      }).catch(() => {});
    }
  });

  function observePreview(frame, fileName, id, className) {
    frame.dataset.preview = "";
    previewRequests.set(frame, { fileName, id, className });
    previewObserver.observe(frame);
  }

  function releasePreviews(root) {
    root.querySelectorAll("[data-preview]").forEach(frame => previewObserver.unobserve(frame));
  }

  function button(text, action, className = "secondary-btn") {
    const el = document.createElement("button");
    el.className = className;
    el.type = "button";
    el.textContent = text;
    el.addEventListener("click", action);
    return el;
  }

  function openGameActions(game, trigger) {
    if (gameActions.open || isLoadingRom) return;
    managedGame = game;
    document.getElementById("game-actions-title").textContent = game.displayName;
    pinGame.textContent = prefs.pinnedRoms.includes(game.fileName) ? "取消置顶" : "置顶";
    trigger.focus({ preventScroll: true });
    gameActions.showModal();
    haptic("selection");
  }

  function bindCoverHold(cover, action) {
    let timer;
    let startX, startY;
    const cancel = () => clearTimeout(timer);
    cover.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.pointerType === "mouse") return;
      startX = event.clientX;
      startY = event.clientY;
      timer = setTimeout(action, 500);
    });
    cover.addEventListener("pointermove", event => {
      if (event.isPrimary && Math.hypot(event.clientX - startX, event.clientY - startY) > 10) cancel();
    });
    for (const name of ["pointerup", "pointercancel", "pointerleave"]) cover.addEventListener(name, cancel);
  }

  function renderLibrary() {
    const listEl = document.getElementById("rom-list");
    const query = librarySearch.value.trim().toLocaleLowerCase();
    const matching = games.filter(game => game.displayName.toLocaleLowerCase().includes(query));
    const visible = sortLibrary(matching, prefs.librarySort, prefs.pinnedRoms, prefs.recentRoms);
    releasePreviews(listEl);
    listEl.replaceChildren();
    document.getElementById("library-filters").hidden = games.length < 2;
    librarySort.value = prefs.librarySort;
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = query ? "找不到匹配的游戏。" : "导入 .gba 文件即可游玩。";
      listEl.append(empty);
      return;
    }

    for (const game of visible) {
      const card = document.createElement("article");
      card.className = "rom-item";
      const play = button("", () => {
        if (gameActions.open) return;
        ensureAudio();
        haptic("selection");
        const stateId = currentGame?.fileName === game.fileName ? undefined : game.resume?.id;
        void loadRomByName(game.fileName, { stateId, fallback: true });
      }, "rom-main");
      play.setAttribute("aria-label", (game.resume ? "续玩 " : "启动 ") + game.displayName);

      const cover = document.createElement("span");
      cover.className = "rom-cover";
      const cartridge = document.createElement("span");
      cartridge.className = "cartridge";
      cartridge.setAttribute("aria-hidden", "true");
      cover.append(cartridge);
      if (game.previewId) observePreview(cover, game.fileName, game.previewId, "library-preview");
      const name = document.createElement("span");
      name.className = "rom-name";
      name.textContent = game.displayName;
      const caption = document.createElement("span");
      caption.className = "rom-caption";
      caption.append(name);
      if (prefs.pinnedRoms.includes(game.fileName)) {
        const pin = document.createElement("span");
        pin.className = "rom-pin";
        pin.textContent = "已置顶";
        caption.append(pin);
      }
      play.append(cover, caption);
      const more = button("⋯", () => openGameActions(game, more), "secondary-btn rom-more");
      more.setAttribute("aria-label", "管理 " + game.displayName);
      more.setAttribute("aria-haspopup", "dialog");
      more.dataset.game = game.fileName;
      const manage = () => {
        if (cover.isConnected) openGameActions(game, more);
      };
      bindCoverHold(cover, manage);
      card.addEventListener("contextmenu", event => {
        event.preventDefault();
        manage();
      });
      card.append(play, more);
      listEl.append(card);
    }
  }

  async function refreshLibrary() {
    const status = document.getElementById("core-status");
    try {
      games = (await callNative("listRoms", {})) || [];
      if (games.length < 2) librarySearch.value = "";
      status.textContent = "";
      renderLibrary();
    } catch {
      status.textContent = "无法读取游戏库。";
    }
  }

  librarySearch.addEventListener("input", renderLibrary);
  librarySort.addEventListener("change", () => {
    prefs.librarySort = librarySort.value;
    callNative("setPrefs", { librarySort: prefs.librarySort }).catch(() => showToast("无法保存排序方式"));
    renderLibrary();
  });

  document.getElementById("btn-close-game-actions").addEventListener("click", () => gameActions.close());
  pinGame.addEventListener("click", () => {
    const { fileName } = managedGame;
    prefs.pinnedRoms = prefs.pinnedRoms.includes(fileName)
      ? prefs.pinnedRoms.filter(name => name !== fileName) : [...prefs.pinnedRoms, fileName];
    gameActions.close();
    callNative("setPrefs", { pinnedRoms: prefs.pinnedRoms }).catch(() => showToast("无法保存置顶设置"));
    renderLibrary();
    document.querySelector('[data-game="' + CSS.escape(fileName) + '"]')?.focus({ preventScroll: true });
  });

  document.getElementById("btn-delete-game").addEventListener("click", async () => {
    const { fileName } = managedGame;
    gameActions.close();
    try {
      const result = await callNative("deleteRom", { fileName });
      if (result?.error) throw new Error(result.error);
      if (!result?.ok) return;
      if (currentGame?.fileName === fileName) {
        currentGame = null;
        document.getElementById("btn-close-lib").hidden = true;
      }
      prefs.pinnedRoms = prefs.pinnedRoms.filter(name => name !== fileName);
      prefs.recentRoms = prefs.recentRoms.filter(name => name !== fileName);
      games = games.filter(game => game.fileName !== fileName);
      if (games.length < 2) librarySearch.value = "";
      renderLibrary();
      await callNative("setPrefs", { pinnedRoms: prefs.pinnedRoms, recentRoms: prefs.recentRoms });
    } catch (error) {
      showToast(error.message);
    }
  });

  const importButton = document.getElementById("btn-import-rom");
  importButton.addEventListener("click", async () => {
    if (!hasNativeBridge()) {
      document.getElementById("fallback-file-input").click();
      return;
    }
    importButton.disabled = true;
    try {
      const result = await callNative("importRom", {});
      if (result?.error) throw new Error(result.error);
      if (result?.imported) {
        librarySearch.value = "";
        await refreshLibrary();
        showToast("游戏已加入游戏库");
      }
    } catch (error) {
      showToast(error.message);
    } finally {
      importButton.disabled = false;
    }
  });

  document.getElementById("fallback-file-input").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await bootRomBytes(new Uint8Array(await file.arrayBuffer()), {
        fileName: file.name,
      });
    } catch (error) {
      showToast(error.message);
    }
  });

  document.getElementById("btn-close-lib").addEventListener("click", resumeGame);
  placeholder.addEventListener("click", showLibrary);

  async function showLibrary() {
    isRunning = false;
    menuOverlay.classList.add("hidden");
    libraryOverlay.classList.remove("hidden");
    document.getElementById("btn-close-lib").hidden = !currentGame;
    await checkpoint(false);
    await refreshLibrary();
  }

  // ===== Save picker =====
  const savesOverlay = document.getElementById("saves-overlay");
  let saveActionInProgress = false;
  const stateList = document.getElementById("state-list");
  const resumeSlot = document.getElementById("resume-slot");
  const loadBattery = document.getElementById("btn-load-battery");
  const exportBattery = document.getElementById("btn-export-battery");
  const exportBackup = document.getElementById("btn-export-backup");
  const formatDate = new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium", timeStyle: "medium",
  });

  function displayTime(timestamp) {
    return formatDate.format(new Date(timestamp < 1e12 ? timestamp * 1000 : timestamp));
  }

  async function refreshSaves(game) {
    const saves = await callNative("getSaves", { fileName: game.fileName, gameId: game.gameId });
    if (!saves) throw new Error("无法读取存档");
    const { states, battery, backup, resume } = saves;
    const caption = document.getElementById("battery-caption");
    caption.textContent = battery ? displayTime(battery.modifiedAt) : "还没有游戏内存档。";
    loadBattery.hidden = exportBattery.hidden = !battery;
    exportBackup.hidden = !backup;
    document.getElementById("states-caption").textContent = states.length ? "" : "还没有手动保存的画面。";
    releasePreviews(stateList);
    releasePreviews(resumeSlot);
    stateList.replaceChildren(...states.map(state => stateCard(game, state, false)));
    resumeSlot.replaceChildren(...(resume ? [stateCard(game, resume, true)] : []));
    document.getElementById("resume-block").hidden = !resume;
  }

  function stateCard(game, state, automatic) {
    const row = document.createElement("div");
    row.className = "state-item";
    const time = displayTime(state.savedAt);
    const restore = button("", () => runSaveAction(() => loadRomByName(game.fileName, { stateId: state.id })), "state-load");
    restore.setAttribute("aria-label", (automatic ? "读取上次离开处 " : "读取即时存档 ") + time);
    const thumb = document.createElement("span");
    thumb.className = "state-thumb";
    observePreview(thumb, game.fileName, state.id, "state-preview");
    const date = document.createElement("span");
    date.className = "state-date";
    date.textContent = time;
    restore.append(thumb, date);
    row.append(restore);
    if (!automatic) {
      const remove = button("删除", () => runSaveAction(async () => {
        const result = await callNative("removeState", { fileName: game.fileName, id: state.id });
        if (result?.ok) await refreshSaves(game);
      }), "secondary-btn danger state-remove");
      remove.setAttribute("aria-label", "删除 " + time + " 的即时存档");
      row.append(remove);
    }
    return row;
  }

  function openSaves() {
    if (!currentGame || saveActionInProgress) return;
    for (const list of [stateList, resumeSlot]) {
      releasePreviews(list);
      list.replaceChildren();
    }
    document.getElementById("resume-block").hidden = true;
    document.getElementById("states-caption").textContent = "正在读取存档…";
    document.getElementById("battery-caption").textContent = "";
    loadBattery.hidden = exportBattery.hidden = exportBackup.hidden = true;
    menuOverlay.classList.add("hidden");
    savesOverlay.classList.remove("hidden");
    document.getElementById("btn-close-saves").focus();
    void runSaveAction(async () => {
      await persistCurrentSave(false);
      await refreshSaves(currentGame);
    });
  }

  function closeSaves() {
    savesOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    document.getElementById("btn-open-saves").focus();
  }

  async function runSaveAction(action) {
    if (saveActionInProgress) return;
    saveActionInProgress = true;
    savesOverlay.setAttribute("aria-busy", "true");
    try {
      await action();
    } catch (error) {
      showToast(error.message);
    } finally {
      saveActionInProgress = false;
      savesOverlay.removeAttribute("aria-busy");
    }
  }

  async function saveState(automatic) {
    const M = window.Module;
    const size = M._emuWriteState();
    const ptr = M._emuGetSymbol(5);
    const result = await callNative("writeState", {
      fileName: currentGame.fileName,
      romDigest: currentGame.romDigest,
      base64: uint8ArrayToBase64(M.HEAPU8.subarray(ptr, ptr + size)),
      preview: canvas.toDataURL("image/jpeg", 0.74).split(",")[1],
      automatic,
    });
    if (!result?.id) throw new Error("无法保存当前画面。");
  }

  async function captureState() {
    if (!currentGame?.romDigest) return;
    await saveState(false);
    haptic("success");
    showToast("即时存档已保存");
  }

  document.getElementById("btn-close-saves").addEventListener("click", () => {
    if (!saveActionInProgress) closeSaves();
  });
  loadBattery.addEventListener("click", () => runSaveAction(() => loadRomByName(currentGame.fileName, { reload: true })));
  function exportSelectedBattery(backup) {
    return runSaveAction(async () => {
      const game = currentGame;
      const result = await callNative("exportSave", { gameId: game.gameId, displayName: game.displayName, backup });
      if (result?.error) throw new Error(result.error);
      if (result?.ok) showToast("已导出 .sav");
    });
  }
  exportBattery.addEventListener("click", () => exportSelectedBattery(false));
  exportBackup.addEventListener("click", () => exportSelectedBattery(true));
  document.getElementById("btn-import-battery").addEventListener("click", () => runSaveAction(async () => {
    const game = currentGame;
    const result = await callNative("importSave", { gameId: game.gameId });
    if (result?.error) throw new Error(result.error);
    if (!result?.ok) return;
    setBattery(result.base64);
    window.Module._emuResetCpu();
    checkpointFrame = -1;
    clearSaveState();
    resetAudio();
    await refreshSaves(game);
    showToast("已导入 .sav");
  }));

  // ===== Menu UI =====
  const fastToggle = document.getElementById("btn-fast-toggle");
  const speedLabel = document.getElementById("speed-label");
  function nextSpeed() {
    return SPEEDS[(SPEEDS.indexOf(speedMultiplier) + 1) % SPEEDS.length];
  }

  function setSpeed(value) {
    if (speedMultiplier === value) return;
    speedMultiplier = value;
    nextFrameAt = null;
    resetAudio();
    ensureAudio();
    haptic("selection");
    syncMenuUi();
  }

  fastToggle.addEventListener("click", () => setSpeed(nextSpeed()));
  document.getElementById("btn-pad-menu").addEventListener("click", openMenu);
  document.getElementById("btn-show-touch").addEventListener("click", () => showTouchControls(true));

  document.querySelectorAll("[data-pref]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.pref;
      prefs[key] = !prefs[key];
      syncMenuUi();
      drawFrame();
      callNative("setPrefs", { [key]: prefs[key] }).catch(() => {});
    });
  });
  document.querySelectorAll("[data-hold]").forEach((button) => {
    button.addEventListener("click", () => toggleHeld(button.dataset.hold));
  });

  function syncMenuUi() {
    document.body.setAttribute("data-skin", prefs.skin);
    badgeFps.classList.toggle("visible", !!prefs.showFps);
    speedLabel.textContent = "速度 " + speedMultiplier + "×";
    fastToggle.classList.toggle("active", speedMultiplier > 1);
    fastToggle.setAttribute("aria-label", speedLabel.textContent + "，点按切换到 " + nextSpeed() + "×");
    canvas.parentElement.classList.toggle("lcd-grid", prefs.lcdGrid);
    document.querySelectorAll("[data-pref]").forEach((button) => {
      const active = prefs[button.dataset.pref];
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    syncHeld();


    document.getElementById("btn-toggle-sound").textContent = "声音：" + (prefs.soundEnabled ? "开" : "关");
    document.getElementById("btn-toggle-sound").classList.toggle("active", !!prefs.soundEnabled);
    document.getElementById("btn-toggle-haptics").textContent = "震动：" + (prefs.hapticsEnabled ? "开" : "关");
    document.getElementById("btn-toggle-haptics").classList.toggle("active", !!prefs.hapticsEnabled);
    document.getElementById("btn-toggle-fps").textContent = "帧率：" + (prefs.showFps ? "开" : "关");
    document.getElementById("btn-toggle-fps").classList.toggle("active", !!prefs.showFps);

    document.querySelectorAll("[data-speed]").forEach((el) => {
      el.classList.toggle("active", Number(el.getAttribute("data-speed")) === speedMultiplier);
    });
    document.querySelectorAll("[data-skin-opt]").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-skin-opt") === prefs.skin);
    });
  }
  syncMenuUi();

  function openMenu() {
    if (!currentGame) return;
    haptic("medium");
    isRunning = false;
    resetAudio();
    void persistCurrentSave(true);
    document.getElementById("menu-game-title").textContent = currentGame.displayName || "Delta GBA";
    syncMenuUi();
    menuOverlay.classList.remove("hidden");
  }

  function closeMenu() {
    if (!saveActionInProgress) resumeGame();
  }

  document.getElementById("btn-menu").addEventListener("click", (e) => {
    e.preventDefault();
    openMenu();
  });

  document.getElementById("btn-resume").addEventListener("click", closeMenu);

  document.querySelectorAll("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setSpeed(Number(btn.dataset.speed));
    });
  });

  document.querySelectorAll("[data-skin-opt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      prefs.skin = btn.getAttribute("data-skin-opt") || "purple";
      haptic("selection");
      syncMenuUi();
      callNative("setPrefs", { skin: prefs.skin }).catch(() => {});
    });
  });

  document.getElementById("btn-toggle-sound").addEventListener("click", () => {
    prefs.soundEnabled = !prefs.soundEnabled;
    resetAudio();
    if (prefs.soundEnabled) ensureAudio();
    haptic("selection");
    syncMenuUi();
    callNative("setPrefs", { soundEnabled: prefs.soundEnabled }).catch(() => {});
  });

  document.getElementById("btn-toggle-haptics").addEventListener("click", () => {
    prefs.hapticsEnabled = !prefs.hapticsEnabled;
    if (prefs.hapticsEnabled) haptic("selection");
    syncMenuUi();
    callNative("setPrefs", { hapticsEnabled: prefs.hapticsEnabled }).catch(() => {});
  });

  document.getElementById("btn-toggle-fps").addEventListener("click", () => {
    prefs.showFps = !prefs.showFps;
    haptic("selection");
    syncMenuUi();
    callNative("setPrefs", { showFps: prefs.showFps }).catch(() => {});
  });

  document.getElementById("btn-quick-state").addEventListener("click", () => runSaveAction(captureState));
  document.getElementById("btn-open-saves").addEventListener("click", openSaves);

  document.getElementById("btn-save-cheats").addEventListener("click", async () => {
    if (!currentGame) {
      showToast("请先载入游戏");
      return;
    }
    const code = document.getElementById("cheat-input").value || "";
    window.Module._emuClearCheats();
    await callNative("saveCheats", { gameId: currentGame.gameId, code });
    const { applied, ignored } = applyCheats(code);
    haptic("success");
    showToast("已应用 " + applied + " 条，忽略 " + ignored + " 条");
  });

  document.getElementById("btn-reset-game").addEventListener("click", () => {
    if (!currentGame) return;
    window.Module._emuResetCpu();
    heldButtons.clear();
    resetTransientInput();
    checkpointFrame = -1;
    clearSaveState();
    haptic("medium");
    showToast("已重启游戏");
    closeMenu();
  });

  document.getElementById("btn-open-library").addEventListener("click", showLibrary);

  document.getElementById("btn-exit-app").addEventListener("click", async () => {
    if (!(await checkpoint(false))) return;
    callNative("closeApp", {});
  });

  // ===== Multi-Touch Controller Engine =====
  const dpadZone = document.getElementById("dpad-zone");
  const arrEls = {
    up: document.getElementById("arr-up"),
    down: document.getElementById("arr-down"),
    left: document.getElementById("arr-left"),
    right: document.getElementById("arr-right"),
  };

  function updateDpadFromPoint(clientX, clientY) {
    const rect = dpadZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const deadzone = rect.width * 0.11;

    const prev = dpadState.up + "|" + dpadState.down + "|" + dpadState.left + "|" + dpadState.right;
    dpadState.up = false;
    dpadState.down = false;
    dpadState.left = false;
    dpadState.right = false;

    if (dist >= deadzone) {
      const angle = Math.atan2(dy, dx) * (180 / Math.PI); // -180..180
      if (angle > -157.5 && angle < -22.5) dpadState.up = true;
      if (angle > 22.5 && angle < 157.5) dpadState.down = true;
      if (angle > -67.5 && angle < 67.5) dpadState.right = true;
      if (angle > 112.5 || angle < -112.5) dpadState.left = true;
    }

    const next = dpadState.up + "|" + dpadState.down + "|" + dpadState.left + "|" + dpadState.right;
    if (next !== prev && (dpadState.up || dpadState.down || dpadState.left || dpadState.right)) {
      haptic("light");
    }
    arrEls.up.classList.toggle("active", dpadState.up);
    arrEls.down.classList.toggle("active", dpadState.down);
    arrEls.left.classList.toggle("active", dpadState.left);
    arrEls.right.classList.toggle("active", dpadState.right);
  }

  function clearDpad() {
    dpadState.up = dpadState.down = dpadState.left = dpadState.right = false;
    arrEls.up.classList.remove("active");
    arrEls.down.classList.remove("active");
    arrEls.left.classList.remove("active");
    arrEls.right.classList.remove("active");
  }

  // Standard Gamepad mapping. A stick-click also opens the pause menu.
  const PAD_BUTTONS = {
    a: 0, b: 1, select: 8, start: 9,
    right: 15, left: 14, up: 12, down: 13, r: 5, l: 4,
  };
  let padMask = 0;
  let padMenuPressed = false;
  let getGamepads = navigator.getGamepads?.bind(navigator);

  function showTouchControls(visible) {
    document.body.classList.toggle("gamepad-active", !visible);
    document.getElementById("btn-show-touch").hidden = visible;
  }

  function pollGamepads() {
    let pad;
    try {
      pad = Array.from(getGamepads?.() || []).find(item => item?.connected && item.mapping === "standard");
    } catch {
      getGamepads = null;
    }
    if (!pad) {
      padMask = 0;
      padMenuPressed = false;
      if (document.body.classList.contains("gamepad-active")) showTouchControls(true);
      return;
    }
    const x = pad.axes[0] || 0;
    const y = pad.axes[1] || 0;
    const axes = { left: x < -0.45, right: x > 0.45, up: y < -0.45, down: y > 0.45 };
    padMask = 0;
    for (let i = 0; i < KEY_LIST.length; i++) {
      const key = KEY_LIST[i];
      if (pad.buttons[PAD_BUTTONS[key]]?.pressed || axes[key]) padMask |= 1 << i;
    }
    const menuPressed = !!(pad.buttons[10]?.pressed || pad.buttons[16]?.pressed);
    if (menuPressed && !padMenuPressed && !saveActionInProgress && !isLoadingRom &&
        libraryOverlay.classList.contains("hidden") && savesOverlay.classList.contains("hidden")) {
      if (isRunning) openMenu();
      else closeMenu();
    }
    padMenuPressed = menuPressed;
    if (isRunning && padMask && !document.body.classList.contains("gamepad-active")) {
      resetTransientInput();
      showTouchControls(false);
    }
  }

  function recomputeTouchButtons() {
    for (const k of KEY_LIST) touchButtons[k] = false;
    for (const button of activeTouches.values()) {
      if (button === "ab") touchButtons.a = touchButtons.b = true;
      else if (button) touchButtons[button] = true;
    }
    document.querySelectorAll("[data-btn]").forEach((el) => {
      const k = el.getAttribute("data-btn");
      el.classList.toggle("pressed", !!touchButtons[k] || heldButtons.has(k));
      el.classList.toggle("held", heldButtons.has(k));
    });
  }

  function syncHeld() {
    document.querySelectorAll("[data-hold]").forEach((button) => {
      const key = button.dataset.hold;
      const held = heldButtons.has(key);
      button.textContent = (held ? "释放 " : "锁定 ") + key.toUpperCase();
      button.classList.toggle("active", held);
      button.setAttribute("aria-pressed", String(held));
    });
    recomputeTouchButtons();
  }

  function toggleHeld(key) {
    if (!heldButtons.delete(key)) heldButtons.add(key);
    lastTap.delete(key);
    syncHeld();
    haptic("selection");
  }

  function tapFaceButton(key, now) {
    if (key !== "a" && key !== "b") return;
    if (heldButtons.has(key) || (prefs.doubleTapHold && now - (lastTap.get(key) ?? -Infinity) <= 260)) {
      toggleHeld(key);
    } else {
      lastTap.set(key, now);
    }
  }

  const btnEls = Array.from(document.querySelectorAll("[data-btn]"));
  const menuBtnEl = document.getElementById("btn-menu");
  const screenStageEl = document.getElementById("screen-stage");
  const consoleEl = document.getElementById("console");

  // Suppress iOS WKWebView long-press magnifier loupe, text selection, and callout menus during play.
  for (const evtName of ["selectstart", "contextmenu", "dragstart", "gesturestart"]) {
    consoleEl.addEventListener(evtName, (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      e.preventDefault();
    }, { passive: false });
  }

  screenStageEl.addEventListener("touchstart", (e) => {
    if (!isRunning) return;
    if (e.target && e.target.closest("button")) return;
    e.preventDefault();
  }, { passive: false });

  function isPointInRect(x, y, rect, pad = 0) {
    return x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad;
  }

  function isInsideDpad(clientX, clientY) {
    return isPointInRect(clientX, clientY, dpadZone.getBoundingClientRect(), 14);
  }

  function hitTestButton(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    if (el) {
      const btnEl = el.closest("[data-btn]");
      if (btnEl) return btnEl.getAttribute("data-btn");
    }
    // Forgiving proximity fallback for fast simultaneous multi-finger presses.
    let nearest = null;
    let bestDist = 10;
    for (const candidate of btnEls) {
      const key = candidate.getAttribute("data-btn");
      if (!key || key === "ab") continue;
      const r = candidate.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const dx = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
      const dy = clientY < r.top ? r.top - clientY : clientY > r.bottom ? clientY - r.bottom : 0;
      const dist = Math.hypot(dx, dy);
      if (dist <= bestDist) {
        bestDist = dist;
        nearest = key;
      }
    }
    return nearest;
  }

  const deckEl = document.getElementById("controller-deck");
  let dpadTouchId = null;
  let dpadPointer = null;
  const utilityTouches = new Map(); // touchIdentifier -> "menu" | "fast"

  function utilityHit(clientX, clientY) {
    if (isPointInRect(clientX, clientY, menuBtnEl.getBoundingClientRect(), 8)) return "menu";
    if (isPointInRect(clientX, clientY, fastToggle.getBoundingClientRect(), 6)) return "fast";
    return null;
  }

  // Dedicated Touch Events engine for iOS/iPadOS:
  // 1) Non-passive touchstart preventDefault() completely disables the iOS glass magnifier loupe.
  // 2) Reconciling against e.touches guarantees simultaneous multi-button presses never stick or drop.
  deckEl.addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (!isRunning) return;
    ensureAudio();
    let buttonsChanged = false;

    for (const t of e.changedTouches) {
      const id = "t:" + t.identifier;
      const util = utilityHit(t.clientX, t.clientY);
      if (util) {
        utilityTouches.set(t.identifier, util);
        continue;
      }
      const button = hitTestButton(t.clientX, t.clientY);
      if (button) {
        activeTouches.set(id, button);
        tapFaceButton(button, e.timeStamp);
        haptic("light");
        buttonsChanged = true;
      } else if (dpadTouchId === null && isInsideDpad(t.clientX, t.clientY)) {
        dpadTouchId = t.identifier;
        updateDpadFromPoint(t.clientX, t.clientY);
      }
    }
    if (buttonsChanged) recomputeTouchButtons();
  }, { passive: false });

  deckEl.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (!isRunning) return;
    let buttonsChanged = false;

    for (const t of e.changedTouches) {
      if (utilityTouches.has(t.identifier)) continue;
      if (dpadTouchId === t.identifier) {
        updateDpadFromPoint(t.clientX, t.clientY);
        continue;
      }
      const id = "t:" + t.identifier;
      if (activeTouches.has(id)) {
        const button = hitTestButton(t.clientX, t.clientY);
        if (button !== activeTouches.get(id)) {
          activeTouches.set(id, button);
          if (button) haptic("light");
          buttonsChanged = true;
        }
      }
    }
    if (buttonsChanged) recomputeTouchButtons();
  }, { passive: false });

  function handleTouchEndOrCancel(e, isCancel) {
    e.preventDefault();
    const liveIds = new Set();
    for (const t of e.touches) liveIds.add(t.identifier);

    for (const t of e.changedTouches) {
      const util = utilityTouches.get(t.identifier);
      if (util) {
        utilityTouches.delete(t.identifier);
        if (!isCancel && utilityHit(t.clientX, t.clientY) === util) {
          if (util === "menu") openMenu();
          else if (util === "fast") setSpeed(nextSpeed());
        }
      }
    }

    if (dpadTouchId !== null && !liveIds.has(dpadTouchId)) {
      dpadTouchId = null;
      clearDpad();
    }

    let buttonsChanged = false;
    for (const key of Array.from(activeTouches.keys())) {
      if (typeof key === "string" && key.startsWith("t:")) {
        const rawId = Number(key.slice(2));
        if (!liveIds.has(rawId)) {
          activeTouches.delete(key);
          buttonsChanged = true;
        }
      }
    }
    if (buttonsChanged) recomputeTouchButtons();
  }

  deckEl.addEventListener("touchend", (e) => handleTouchEndOrCancel(e, false), { passive: false });
  deckEl.addEventListener("touchcancel", (e) => handleTouchEndOrCancel(e, true), { passive: false });

  // Pointer Events fallback strictly for non-touch inputs (Mac mouse / trackpad / stylus).
  function releaseMousePointer(pointerId) {
    if (dpadPointer === pointerId) {
      dpadPointer = null;
      clearDpad();
    }
    if (activeTouches.delete("p:" + pointerId)) recomputeTouchButtons();
  }

  deckEl.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") return;
    if (e.button !== 0 || !isRunning || e.target.closest("#btn-menu, #btn-fast-toggle")) return;
    const button = hitTestButton(e.clientX, e.clientY);
    if (!button && (dpadPointer !== null || !isInsideDpad(e.clientX, e.clientY))) return;
    e.preventDefault();
    try { deckEl.setPointerCapture(e.pointerId); } catch {}
    ensureAudio();
    if (button) {
      activeTouches.set("p:" + e.pointerId, button);
      tapFaceButton(button, e.timeStamp);
      haptic("light");
      recomputeTouchButtons();
    } else {
      dpadPointer = e.pointerId;
      updateDpadFromPoint(e.clientX, e.clientY);
    }
  });

  deckEl.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    if (dpadPointer === e.pointerId) {
      updateDpadFromPoint(e.clientX, e.clientY);
      return;
    }
    const id = "p:" + e.pointerId;
    if (!activeTouches.has(id)) return;
    const button = hitTestButton(e.clientX, e.clientY);
    if (button !== activeTouches.get(id)) {
      activeTouches.set(id, button);
      if (button) haptic("light");
      recomputeTouchButtons();
    }
  });

  deckEl.addEventListener("pointerup", (e) => {
    if (e.pointerType === "touch") return;
    releaseMousePointer(e.pointerId);
  });
  deckEl.addEventListener("pointercancel", (e) => {
    if (e.pointerType === "touch") return;
    releaseMousePointer(e.pointerId);
  });
  deckEl.addEventListener("lostpointercapture", (e) => {
    if (e.pointerType === "touch") return;
    releaseMousePointer(e.pointerId);
  });

  function resetTransientInput() {
    dpadTouchId = null;
    dpadPointer = null;
    utilityTouches.clear();
    activeTouches.clear();
    lastTap.clear();
    for (const k of KEY_LIST) kbButtons[k] = false;
    clearDpad();
    recomputeTouchButtons();
  }
  window.addEventListener("blur", resetTransientInput);


  // Keyboard controls (for iPad Magic Keyboard / desktop testing)
  const KB_MAP = {
    KeyX: "a",
    KeyZ: "b",
    ShiftRight: "select",
    ShiftLeft: "select",
    Enter: "start",
    ArrowRight: "right",
    ArrowLeft: "left",
    ArrowUp: "up",
    ArrowDown: "down",
    KeyW: "r",
    KeyQ: "l",
  };
  window.addEventListener("keydown", (e) => {
    if (document.activeElement && document.activeElement.tagName === "TEXTAREA") return;
    if (e.code === "Escape") {
      if (gameActions.open || saveActionInProgress || isLoadingRom) return;
      if (!savesOverlay.classList.contains("hidden")) closeSaves();
      else if (!libraryOverlay.classList.contains("hidden")) resumeGame();
      else if (menuOverlay.classList.contains("hidden")) openMenu();
      else closeMenu();
      return;
    }
    if (!isRunning) return;
    const k = KB_MAP[e.code];
    if (k) {
      e.preventDefault();
      ensureAudio();
      kbButtons[k] = true;
    }
  });
  window.addEventListener("keyup", (e) => {
    const k = KB_MAP[e.code];
    if (k) {
      e.preventDefault();
      kbButtons[k] = false;
    }
  });

  // ===== Boot Embedded Offline 44VBA WASM Core =====
  window.Module = {
    wasmBinary: base64ToUint8Array(WASM_BASE64),
    print: function() {},
    printErr: function(txt) { console.warn("[GBA]", txt); },
  };
})();
</script>
<script>
${EMU_JS_SOURCE}
</script>
</body>
</html>`
}
