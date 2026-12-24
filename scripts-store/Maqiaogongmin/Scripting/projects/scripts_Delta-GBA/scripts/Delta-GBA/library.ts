export const LIBRARY_SORTS = [
  { id: "recent", label: "最近游玩" },
  { id: "imported", label: "最近导入" },
  { id: "name", label: "名称" },
] as const

export type LibrarySort = typeof LIBRARY_SORTS[number]["id"]

export function sortLibrary<T extends { fileName: string; displayName: string; importedAt: number }>(
  games: T[], sort: LibrarySort, pinnedRoms: string[], recentRoms: string[],
): T[] {
  const pinned = new Set(pinnedRoms)
  const recent = new Map(recentRoms.map((name, index) => [name, index]))
  const nameOrder = new Intl.Collator("zh-CN", { numeric: true })
  return [...games].sort((a, b) => {
    const pinOrder = Number(pinned.has(b.fileName)) - Number(pinned.has(a.fileName))
    if (pinOrder) return pinOrder
    if (sort === "recent") {
      const playOrder = (recent.get(a.fileName) ?? recent.size) - (recent.get(b.fileName) ?? recent.size)
      if (playOrder) return playOrder
    }
    if (sort !== "name" && a.importedAt !== b.importedAt) return b.importedAt - a.importedAt
    return nameOrder.compare(a.displayName, b.displayName)
  })
}
