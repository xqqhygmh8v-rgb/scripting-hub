// ============================================================
// SearchView — 全局跨源搜索（防抖 + 过期请求丢弃）
// ============================================================

import {
  List,
  Navigation,
  Section,
  Text,
  Toolbar,
  ToolbarItem,
  useEffect,
  useRef,
  useState,
} from "scripting"
import { Manga } from "../types/index"
import { SourceManager } from "../sources/SourceManager"
import { StorageManager } from "../storage/StorageManager"
import { getOrCreateWasmSource } from "../sources/wasmSource"
import { CloseToolbarButton, EmptyState, LoadingState, MinimizeToolbarButton } from "../components/UI"
import { HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { MangaListRow } from "../components/MangaListRow"

export function SearchView({ showClose = false }: { showClose?: boolean }) {
  const dismiss = Navigation.useDismiss()
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<Manga[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState("")
  const seqRef = useRef(0)

  useEffect(() => {
    const q = query.trim()
    const seq = ++seqRef.current
    if (!q) {
      setResults([])
      setSearched(false)
      setLoading(false)
      setError("")
      return
    }
    setLoading(true)
    setError("")
    const timer = setTimeout(() => {
      ;(async () => {
        try {
          const general = StorageManager.getGeneralSettings()
          const showNsfw = general.browseShowNsfw !== false
          const selectedLangs = Array.isArray(general.browseLanguages) ? general.browseLanguages : []
          const disabled = new Set(StorageManager.getDisabledSourceIds())
          const langAllowed = (languages: string[] | undefined, fallback?: string): boolean => {
            if (selectedLangs.length === 0) return true
            const list = Array.isArray(languages) && languages.length > 0
              ? languages
              : fallback
                ? [fallback]
                : []
            if (list.length === 0) return true
            return list.some((lang) => {
              const l = String(lang || "").toLowerCase()
              return selectedLangs.some((sel) => {
                const s = String(sel || "").toLowerCase()
                return l === s || l.startsWith(s) || s.startsWith(l)
              })
            })
          }
          const sources = SourceManager.shared.getAllSources().filter((s) => {
            if (disabled.has(s.id)) return false
            if (!showNsfw && Number(s.nsfw) >= 2) return false
            return langAllowed(undefined, s.lang)
          })
          // 按需加载已安装的外部 WASM 源（跟随搜索设置筛选）
          const installed = StorageManager.getExternalSources().filter((ext) => {
            if (disabled.has(ext.id)) return false
            if (!showNsfw && (Number(ext.contentRating) || 0) >= 2) return false
            return langAllowed(ext.languages)
          })
          const loadErrors: string[] = []
          for (const ext of installed) {
            if (sources.some((s) => s.id === ext.id)) continue
            try {
              const src = await getOrCreateWasmSource(ext)
              sources.push(src)
            } catch {
              loadErrors.push(ext.name || ext.id)
            }
          }
          if (seq !== seqRef.current) return
          const lists = await Promise.all(
            sources.map(async (source) => {
              try {
                const result = await source.searchManga(q, 1)
                return result.manga
              } catch {
                return [] as Manga[]
              }
            }),
          )
          if (seq !== seqRef.current) return
          const merged: Manga[] = []
          for (const list of lists) merged.push(...list)
          setResults(merged)
          setError(merged.length === 0 && loadErrors.length > 0 ? `部分源加载失败：${loadErrors.join("、")}` : "")
          setSearched(true)
          setLoading(false)
        } catch (e: any) {
          if (seq !== seqRef.current) return
          setError(String(e?.message || e))
          setSearched(true)
          setLoading(false)
        }
      })()
    }, 450)
    return () => {
      clearTimeout(timer)
    }
  }, [query])

  const toolbar = showClose ? (
    <Toolbar>
      <ToolbarItem placement="topBarLeading" sharedBackgroundVisibility="hidden">
        <CloseToolbarButton onClose={dismiss} />
      </ToolbarItem>
      <ToolbarItem placement="topBarLeading" sharedBackgroundVisibility="hidden">
        <MinimizeToolbarButton />
      </ToolbarItem>
    </Toolbar>
  ) : undefined

  return (
    <List
      navigationTitle=""
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      searchable={{
        value: query,
        onChanged: setQuery,
        prompt: "输入关键词，跨源搜索",
      }}
      toolbar={toolbar}
    >
      {!query.trim() ? undefined : loading ? (
        <Section>
          <LoadingState text={`正在搜索「${query.trim()}」…`} />
        </Section>
      ) : error ? (
        <Section>
          <Text font="subheadline" foregroundStyle="systemOrange">{error}</Text>
        </Section>
      ) : searched && results.length === 0 ? (
        <Section>
          <EmptyState
            systemImage="magnifyingglass"
            title="未找到结果"
            subtitle="换个关键词试试"
          />
        </Section>
      ) : results.length > 0 ? (
        <Section title={`「${query.trim()}」共 ${results.length} 个结果`}>
          {results.map((manga) => {
            const metaParts: string[] = []
            if (manga.authors && manga.authors.length > 0) metaParts.push(manga.authors.join(" · "))
            metaParts.push(manga.sourceKey)
            return (
              <MangaListRow
                key={`${manga.sourceKey}:${manga.key}`}
                sourceKey={manga.sourceKey}
                mangaKey={manga.key}
                title={manga.title}
                coverUrl={manga.cover}
                meta={metaParts.join(" · ")}
                manga={manga}
              />
            )
          })}
        </Section>
      ) : undefined}
    </List>
  )
}
