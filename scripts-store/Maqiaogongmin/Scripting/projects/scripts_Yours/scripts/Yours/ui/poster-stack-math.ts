// Flutter poster geometry with bounded single-step drag:
// - StackSlot.at(k) piecewise linear Travel-Log fan geometry
// - computePosterBaseScale(areaW, areaH) & kPosterZoomScale = 1.06
// - Continuous horizontal drag position & end-snap velocity logic
// - 2D PosterLayout.clampAnchor (left x & bottom dy within 10pt minGap)

export const POSTER_WIDTH = 340
export const POSTER_HEIGHT = 544
export const POSTER_RADIUS = 18
export const POSTER_INSET = 14
export const POSTER_EXPORT_WIDTH = 1080
export const POSTER_ZOOM_SCALE = 1.06
export const POSTER_CARD_MIN_GAP = 10

// Preview and export use the same centered aspect fill.
export function photoPlacement(image: { width: number; height: number }) {
  const scale = Math.max(POSTER_WIDTH / image.width, POSTER_HEIGHT / image.height)
  return {
    width: Math.max(POSTER_WIDTH, image.width * scale),
    height: Math.max(POSTER_HEIGHT, image.height * scale),
  }
}

export interface PosterStackSlot {
  dx: number
  dy: number
  rotDeg: number
  opacity: number
}

const SLOT_K = [-2.0, -1.0, 0.0, 1.0, 2.0] as const
const SLOT_DX = [-112.0, -56.0, 0.0, 56.0, 112.0] as const
const SLOT_DY = [16.0, 12.0, 0.0, 12.0, 16.0] as const
const SLOT_ROT = [-10.0, -6.0, 0.0, 6.0, 10.0] as const
const SLOT_OPACITY = [0.0, 1.0, 1.0, 1.0, 0.0] as const

/**
 * Exact StackSlot.at(k) from yours_share_models.dart:118-138.
 * `k = posterIndex - continuousPos`.
 */
export function posterStackSlotAt(k: number): PosterStackSlot {
  const clamped = Math.max(-2.0, Math.min(2.0, k))
  const i = clamped >= 1.0 ? 3 : clamped >= 0.0 ? 2 : clamped >= -1.0 ? 1 : 0
  const t = clamped - SLOT_K[i]
  const lerp = (arr: readonly number[]) => arr[i] + (arr[i + 1] - arr[i]) * t
  return {
    dx: lerp(SLOT_DX),
    dy: lerp(SLOT_DY),
    rotDeg: lerp(SLOT_ROT),
    opacity: lerp(SLOT_OPACITY),
  }
}

/**
 * Exact computePosterBaseScale from yours_share_models.dart:16-19.
 */
export function computePosterBaseScale(areaWidth: number, areaHeight: number): number {
  const fitW = (areaWidth - 50) / POSTER_WIDTH
  const fitH = (areaHeight - 24) / POSTER_HEIGHT
  return Math.max(0.45, Math.min(1.0, Math.min(fitW, fitH)))
}

/**
 * Follow Flutter drag damping, with bounded overscroll for single-step release.
 */
export function computePosterDragPos(
  startPos: number,
  dragDx: number,
  frontIndex: number,
  count: number,
): number {
  if (count <= 1) return 0
  const atEnd = (frontIndex === 0 && dragDx > 0) || (frontIndex === count - 1 && dragDx < 0)
  const damp = atEnd ? 0.18 : 0.55
  const raw = startPos - (dragDx * damp) / 56
  const min = Math.max(0, frontIndex - 1) - 0.45
  const max = Math.min(count - 1, frontIndex + 1) + 0.45
  return Math.max(min, Math.min(max, raw))
}

/**
 * Exact drag release target from yours_workout_share_poster_stack.dart:221-238.
 */
export function resolvePosterDragTarget(
  frontIndex: number,
  dragDx: number,
  velocityX: number,
  count: number,
): number {
  if (count <= 1) return 0
  const moved = dragDx * 0.55
  let target = frontIndex
  if (moved < -28 || velocityX < -300) {
    target = Math.min(count - 1, frontIndex + 1)
  } else if (moved > 28 || velocityX > 300) {
    target = Math.max(0, frontIndex - 1)
  }
  return target
}

/**
 * Exact PosterLayout.clampAnchor from yours_share_models.dart:72-80.
 * `x`: offset from left edge; `bottom`: offset from bottom edge.
 */
export function movePosterCard(anchor: { x: number; bottom: number }, dx: number, dy: number,
  width: number, height: number) {
  // Restoring a hidden metric can move the displayed card away from its saved anchor.
  const start = clampPosterCardAnchor(anchor.x, anchor.bottom, width, height)
  return clampPosterCardAnchor(start.x + dx, start.bottom - dy, width, height)
}

export function clampPosterCardAnchor(
  rawX: number,
  rawBottom: number,
  cardWidth: number,
  cardHeight: number,
  gap = POSTER_CARD_MIN_GAP,
): { x: number; bottom: number } {
  const maxX = Math.max(gap, POSTER_WIDTH - cardWidth - gap)
  const maxBottom = Math.max(gap, POSTER_HEIGHT - cardHeight - gap)
  return {
    x: Math.max(gap, Math.min(maxX, rawX)),
    bottom: Math.max(gap, Math.min(maxBottom, rawBottom)),
  }
}
