// 首页原生布局与组件SVG共用：班次条两侧各留5点，方形今日/选中底形圆角5点。
export const CALENDAR_SHIFT_INSET = 5
export const CALENDAR_TODAY_CORNER = 5

// 按整字框留白，不用不透明衬底遮掉红圈的一角。
export function holidayTextLayout(width: number, dateFont: number, top: number, off: boolean) {
  const font = off ? 7.5 : Math.min(9, Math.max(6, width / 2 - dateFont * .6 - 2))
  const x = Math.min(width / 2 + 22, width - font / 2 - .5)
  const y = Math.max(0, top) + font / 2 + .5
  // 极窄格中的两位日期向左让位，不缩小「休」。红灰底形另按实际字框避让。
  const plainInset = off ? Math.max(0, width / 2 + dateFont * .6 + .5 - (x - font / 2)) : 0
  return { font, x, y, plainInset }
}

// 仅在底形与文字角标共存时调用。圆形按字框最近点，方形按完整右边界计算。
// 先用列内左侧余量，再按需要等比收小底形和内部日期；班次条和相邻格不移动。
export function fitMarkedDate(width: number, cy: number, radius: number, shape: 'circle' | 'square',
  mark: ReturnType<typeof holidayTextLayout>) {
  const gap = 1.75, half = width / 2
  const dx = mark.x - mark.font / 2 - half
  const dy = shape === 'circle' ? Math.max(0, cy - mark.y - mark.font / 2) : 0
  const needed = Math.sqrt(Math.max(0, (radius + gap) ** 2 - dy ** 2))
  const inset = Math.min(shape === 'circle' ? 2.5 : 3.5, Math.max(0, needed - dx))
  const limit = Math.min(half - inset - 1, Math.hypot(dx + inset, dy) - gap)
  return { inset, scale: Math.min(1, Math.max(1, limit) / radius) }
}
