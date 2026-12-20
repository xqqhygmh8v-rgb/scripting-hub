// ============================================================
// textPaginator — 文字阅读分页（按视口估算每页字符数）
// ============================================================

export interface TextPaginateOptions {
  width: number
  height: number
  fontSize: number
  lineSpacing: number
  horizontalPadding: number
}

export function paginateText(text: string, options: TextPaginateOptions): string[] {
  const src = String(text || "").replace(/\r\n/g, "\n").trim()
  if (!src) return [""]
  const fontSize = Math.max(10, options.fontSize || 18)
  const lineSpacing = Math.max(0, options.lineSpacing ?? 6)
  const usableWidth = Math.max(160, (options.width || 390) - 2 * Math.max(0, options.horizontalPadding || 20))
  const usableHeight = Math.max(240, (options.height || 844) - 150)
  const charWidth = fontSize * 1.02
  const charsPerLine = Math.max(8, Math.floor(usableWidth / charWidth))
  const lineHeight = fontSize * 1.35 + lineSpacing
  const linesPerPage = Math.max(4, Math.floor(usableHeight / lineHeight))
  const chunkSize = Math.max(80, charsPerLine * linesPerPage)

  const pages: string[] = []
  const paragraphs = src.split(/\n+/)
  let current = ""
  const flush = () => {
    if (current.trim()) pages.push(current.trim())
    current = ""
  }
  for (const para of paragraphs) {
    if (!para.trim()) continue
    let rest = para.trim()
    while (rest.length > 0) {
      const room = chunkSize - current.length
      if (room <= 0) {
        flush()
        continue
      }
      if (rest.length <= room) {
        current += (current ? "\n\n" : "") + rest
        rest = ""
      } else {
        // 尽量在标点或空格处断页
        let cut = room
        const slice = rest.slice(0, room)
        const breakMatch = slice.match(/.*[。！？.!?\s]/s)
        if (breakMatch && breakMatch[0].length > room * 0.5) cut = breakMatch[0].length
        const piece = rest.slice(0, cut).trim()
        if (piece) current += (current ? "\n\n" : "") + piece
        rest = rest.slice(cut).trim()
        flush()
      }
    }
  }
  flush()
  return pages.length > 0 ? pages : [src]
}
