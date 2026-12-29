import type { Drama } from "./types"

const FULL_WIDTH = /[\uff01-\uff5e]/
const TAG_WHITESPACE = /\s+/g
const TAG_ONLY_SEPARATORS = /^[\s\u3000，。！？、：；·「」『』（）【】《》“”‘’.,!?:;\\\-_/()\[\]{}]+$/

function foldText(text: string): string {
  const value = String(text ?? "")
  if (!FULL_WIDTH.test(value)) return value.toLowerCase()
  return Array.from(value)
    .map((ch) => {
      const cp = ch.codePointAt(0) ?? 0
      return cp >= 0xff01 && cp <= 0xff5e ? String.fromCodePoint(cp - 0xfee0) : ch
    })
    .join("")
    .toLowerCase()
}

/** 标签比较：全角折叠、忽略大小写与空白；整串仅为分隔符时视为空 */
export function normalizeTagText(text: string): string {
  const value = foldText(text).replace(TAG_WHITESPACE, "")
  if (!value || TAG_ONLY_SEPARATORS.test(value)) return ""
  return value
}

function categoryOf(drama: Drama): string {
  return (
    drama.category ||
    drama.categoryName ||
    drama.category_name ||
    drama.typeName ||
    drama.type_name ||
    ""
  )
}

export function matchesDramaTag(drama: Drama, tag: string): boolean {
  const key = normalizeTagText(tag)
  if (!key) return false
  let hasTags = false
  for (const item of Array.isArray(drama.tags) ? drama.tags : []) {
    const value = normalizeTagText(item)
    if (value === key) return true
    if (value) hasTags = true
  }
  return !hasTags && normalizeTagText(categoryOf(drama)) === key
}

export function filterDramasByTag(dramas: Drama[], tag: string): Drama[] {
  const key = normalizeTagText(tag)
  if (!key) return []
  const out: Drama[] = []
  const seen = new Set<string>()
  for (const drama of dramas) {
    if (!drama || seen.has(drama.id)) continue
    if (!matchesDramaTag(drama, tag)) continue
    seen.add(drama.id)
    out.push(drama)
  }
  return out
}
