import type { Json } from "./hupu"

export type NewsArticle = { id: string; title: string; description: string; credit: string; published: string; url: string; apiUrl?: string; image?: string }

export function parseNews(items: Json, playerId?: string): NewsArticle[] {
  if (!Array.isArray(items)) throw new Error("资讯数据不可用")
  const articles = new Map<string, NewsArticle>()
  for (const item of items) {
    if (!["HeadlineNews", "Story"].includes(item.type)) continue
    if (playerId && !item.categories?.some((category: Json) => String(category.athleteId) === playerId)) continue
    const url = typeof item.links?.web?.href === "string" ? item.links.web.href.replace(/^http:\/\//, "https://") : ""
    if (!url || !item.headline) continue
    const id = String(item.id ?? url)
    const credit = [item.source, item.byline].filter((value): value is string => typeof value === "string" && !!value.trim())
    const image = item.images?.find((entry: Json) => typeof entry.url === "string" && entry.url)?.url
    const apiUrl = typeof item.links?.api?.self?.href === "string" ? item.links.api.self.href.replace(/^http:\/\//, "https://") : undefined
    articles.set(id, { id, title: item.headline, description: item.description || "", credit: [...new Set(credit)].join(" · ") || "来自 ESPN", published: item.published || "", url, apiUrl, image: image?.replace(/^http:\/\//, "https://") })
  }
  return [...articles.values()].sort((a, b) => (Date.parse(b.published) || 0) - (Date.parse(a.published) || 0))
}

function name(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+jr\.?$/i, "").toLowerCase().trim().replace(/\s+/g, " ")
}

function birthday(value: string): string {
  const parts = value.match(/^(\d{4})[年-](\d{1,2})[月-](\d{1,2})/)
  return parts ? `${parts[1]}-${parts[2].padStart(2, "0")}-${parts[3].padStart(2, "0")}` : ""
}

export function matchPlayer(roster: Json, englishName?: string, birthDate?: string): string | null {
  if (!Array.isArray(roster) || !englishName || !birthDate || !birthday(birthDate)) return null
  const matches = roster.filter((player: Json) => typeof player.displayName === "string" && typeof player.dateOfBirth === "string"
    && name(player.displayName) === name(englishName) && birthday(player.dateOfBirth) === birthday(birthDate))
  return matches.length === 1 && matches[0].id ? String(matches[0].id) : null
}
