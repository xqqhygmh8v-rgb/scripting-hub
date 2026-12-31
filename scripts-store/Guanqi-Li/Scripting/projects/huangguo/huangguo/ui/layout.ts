import { PAGE_PADDING } from "../design"
import { portraitWidth } from "../platform/runtime"

export const cardWidth = (): number =>
  Math.floor((portraitWidth() - PAGE_PADDING * 2 - 20) / 3)

export const topicWidth = (): number =>
  Math.floor((portraitWidth() - PAGE_PADDING * 2 - 10) / 2)

export const tabLabelWidth = (title: string): number => title.length * 15 + 8

export function tabIndicatorX(
  labels: string[], index: number, spacing: number, startX: number,
): number {
  let x = startX
  for (let i = 0; i < index; i++) x += tabLabelWidth(labels[i]) + spacing
  return x + tabLabelWidth(labels[index]) / 2 - 12
}
