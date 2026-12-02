import { Button, fetch, HStack, ProgressView, ScrollView, Text, VStack, useEffect, useRef, useState } from "scripting"
import { readCache, saveCache, type Snapshot } from "./runtime/cache"
import { beijingDate, beijingTime, type Json } from "./runtime/hupu"
import { matchPlayer, parseNews, type NewsArticle } from "./runtime/news"
import type { PlayerBio } from "./runtime/player"
import { teamAbbreviation } from "./runtime/standings"
import { colors, ImagePreview, Surface } from "./ui"

type Target = { kind: "league" } | { kind: "team"; id: string } | { kind: "player"; id: string; bio: PlayerBio }
const site = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba"
const web = "https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba"

async function get(url: string): Promise<Json> {
  const response = await fetch(url, { timeout: 12 })
  if (!response.ok) throw new Error("资讯请求失败")
  return response.json()
}

async function loadArticles(target: Target): Promise<NewsArticle[]> {
  if (target.kind !== "player") {
    const team = target.kind === "team" ? `&team=${encodeURIComponent(target.id)}` : ""
    return parseNews((await get(`${site}/news?limit=50${team}`)).articles)
  }
  const team = teamAbbreviation(target.bio.team)
  if (!team || !target.bio.englishName || !target.bio.birthday) throw new Error("无法对应球员")
  const roster = await get(`${site}/teams/${encodeURIComponent(team)}/roster`)
  const playerId = matchPlayer(roster.athletes, target.bio.englishName, target.bio.birthday)
  if (!playerId) throw new Error("无法对应球员")
  return parseNews((await get(`${web}/athletes/${encodeURIComponent(playerId)}/overview`)).news, playerId)
}

export function NewsCard({ article }: { article: NewsArticle }) {
  const c = colors()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const timestamp = Date.parse(article.published)
  const date = Number.isFinite(timestamp) ? `${beijingDate(timestamp)} ${beijingTime(timestamp)}` : ""
  async function read() {
    if (!article.apiUrl) { setError("正文暂不可用，请刷新资讯") ; return }
    setBusy(true); setError("")
    let controller: WebViewController | undefined
    try {
      const response = await get(article.apiUrl)
      const story = response.headlines?.find((item: Json) => String(item.id) === article.id)?.story
      if (typeof story !== "string" || !story.trim()) throw new Error("正文暂不可用")
      const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;")
      const cover = article.image ? `<img src="${escape(article.image)}" alt="">` : ""
      controller = new WebViewController()
      const loaded = await controller.loadHTML(`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
        :root { color-scheme: light dark; } body { font: 17px/1.65 -apple-system, sans-serif; max-width: 720px; margin: auto; padding: 20px; }
        h1 { font-size: 1.55em; line-height: 1.25; } .credit { color: gray; font-size: .85em; } img { max-width: 100%; height: auto; } a { color: #397ac0; }
        </style></head><body><h1>${escape(article.title)}</h1><p class="credit">${escape([article.credit, date].filter(Boolean).join(" · "))}</p>${cover}${story}</body></html>`)
      if (!loaded) throw new Error("正文加载失败")
      setBusy(false)
      await controller.present({ navigationTitle: "资讯" })
    } catch { setError("正文加载失败，请重试") }
    finally { controller?.dispose(); setBusy(false) }
  }
  return <Surface><VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
    <Button action={read} buttonStyle="plain" disabled={busy}><VStack alignment="leading" spacing={7} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font="headline" foregroundStyle={c.primary} fixedSize={{ horizontal: false, vertical: true }}>{article.title}</Text>
      {article.description ? <Text font="subheadline" foregroundStyle={c.secondary} fixedSize={{ horizontal: false, vertical: true }}>{article.description}</Text> : null}
      <Text font="caption" foregroundStyle={c.secondary}>{[article.credit, date].filter(Boolean).join(" · ")}</Text>
    </VStack></Button>
    {busy ? <ProgressView /> : null}
    {error ? <Text font="caption" foregroundStyle={c.secondary}>{error}</Text> : null}
    {article.image ? <ImagePreview url={article.image} width={150} height={100} /> : null}
  </VStack></Surface>
}

export function NewsPanel({ target, active = true, heading = "资讯" }: { target: Target; active?: boolean; heading?: string }) {
  const c = colors()
  const cacheKey = target.kind === "league" ? "news-league" : `news-${target.kind}-${target.id}`
  const [snapshot, setSnapshot] = useState<Snapshot<NewsArticle[]> | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const loading = useRef(false)
  async function load(initial = false) {
    if (loading.current) return
    loading.current = true; setBusy(true); setError("")
    try {
      if (initial) {
        const prior = await readCache<NewsArticle[]>(cacheKey)
        if (prior) setSnapshot(prior)
      }
      const articles = await loadArticles(target)
      const next = { value: articles, fetchedAt: Date.now() }
      setSnapshot(next)
      await saveCache(cacheKey, next.value, next.fetchedAt)
    } catch (e) { setError(e instanceof Error && e.message === "无法对应球员" ? "暂时无法获取该球员的相关新闻" : "资讯更新失败") }
    finally { loading.current = false; setBusy(false) }
  }
  useEffect(() => { if (active) void load(true) }, [active, cacheKey, target.kind === "player" ? target.bio.team : "", target.kind === "player" ? target.bio.englishName : "", target.kind === "player" ? target.bio.birthday : ""])
  return <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
    <HStack><Text font="headline" foregroundStyle={c.primary} frame={{ maxWidth: "infinity", alignment: "leading" }}>{heading}</Text><Button title="刷新" action={() => load()} disabled={busy} buttonStyle="bordered" /></HStack>
    {busy && !snapshot ? <ProgressView /> : null}
    {error ? <HStack><Text font="caption" foregroundStyle={c.secondary}>{snapshot ? `${error}，显示上次资讯` : error}</Text><Button title="重试" action={() => load()} disabled={busy} /></HStack> : null}
    {snapshot?.value.map(article => <NewsCard key={article.id} article={article} />)}
    {snapshot && !snapshot.value.length && !busy && !error ? <Text foregroundStyle={c.secondary}>暂无相关新闻</Text> : null}
  </VStack>
}

export function NewsPage({ target, title, active = true, close }: { target: Target; title: string; active?: boolean; close?: () => void }) {
  const c = colors()
  return <ScrollView navigationTitle={title} navigationBarTitleDisplayMode="inline" navigationContainerBackground={c.background}
    toolbar={close ? { cancellationAction: <Button title="关闭" action={close} /> } : undefined}>
    <VStack spacing={12} padding={{ horizontal: 16, top: 12, bottom: 24 }}><NewsPanel target={target} active={active} /></VStack>
  </ScrollView>
}
