// ============================================================
// SourceListDetailView — 源列表详情
// 展示某个源列表中的全部图源，可进入/安装单个图源
// ============================================================

import {
  Button,
  HStack,
  List,
  NavigationLink,
  Section,
  Spacer,
  Text,
  VStack,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import { CommunitySourceItem } from "../types/index"
import { fetchSourceList, SourceListInfo } from "../sources/sourceLists"
import { installSourceItem, installedSourceIconPath } from "../sources/sourcePackage"
import { releaseWasmSource } from "../sources/wasmSource"
import { useExternalSources } from "../utils/storeHooks"
import { RemoteImage } from "../utils/RemoteImage"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { EmptyState, ErrorState, LoadingState } from "../components/UI"
import { ExternalSourceView } from "./ExternalSourceView"

function listSourceIconUrl(item: CommunitySourceItem, stored?: CommunitySourceItem): string {
  const icon = (item.iconURL || stored?.iconURL || "").trim()
  if (icon && /^(https?:|file:|\/)/i.test(icon)) return icon
  try {
    const p = installedSourceIconPath(item.id)
    if (p && FileManager.existsSync(p)) return p
  } catch {
    // ignore
  }
  return ""
}

function metaOf(item: CommunitySourceItem): string {
  const langs = item.languages.length > 0 ? item.languages.join(" / ").toUpperCase() : "未知"
  return `${langs} · v${item.version}`
}

function ListSourceRow({
  item,
  stored,
  installing,
  onInstall,
}: {
  item: CommunitySourceItem
  stored?: CommunitySourceItem
  installing: boolean
  onInstall: () => void
}) {
  const target = stored || item
  return (
    <HStack spacing={12} padding={{ vertical: 4 }}>
      <NavigationLink destination={<ExternalSourceView item={target} />}>
        <HStack
          spacing={12}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          contentShape="rect"
        >
          <RemoteImage
            url={listSourceIconUrl(item, stored)}
            width={44}
            height={44}
            cornerRadius={10}
            placeholderIcon="puzzlepiece.extension.fill"
          />
          <VStack alignment="leading" spacing={2}>
            <Text font="subheadline" fontWeight="semibold" lineLimit={1}>{item.name}</Text>
            <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>
              {metaOf(item)}
            </Text>
          </VStack>
        </HStack>
      </NavigationLink>
      <Spacer />
      {stored ? (
        <Text font="caption" foregroundStyle="secondaryLabel">已添加</Text>
      ) : (
        <Button
          title={installing ? "安装中…" : "添加"}
          action={onInstall}
          disabled={installing}
          buttonStyle="bordered"
        />
      )}
    </HStack>
  )
}

export function SourceListDetailView({ url }: { url: string }) {
  const [info, setInfo] = useState<SourceListInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)
  const [installingIds, setInstallingIds] = useState<Record<string, boolean>>({})
  const [status, setStatus] = useState("")
  const [actionError, setActionError] = useState("")
  const addedSources = useExternalSources()

  const addedMap = useMemo(() => {
    const map = new Map<string, CommunitySourceItem>()
    for (const item of addedSources) map.set(item.id, item)
    return map
  }, [addedSources])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError("")
    fetchSourceList(url, reloadTick > 0)
      .then((data) => {
        if (!alive) return
        setInfo(data)
        setLoading(false)
      })
      .catch((e: any) => {
        if (!alive) return
        setError(String(e?.message || e || "源列表加载失败"))
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [url, reloadTick])

  async function installItem(item: CommunitySourceItem) {
    if (installingIds[item.id]) return
    setActionError("")
    setInstallingIds((prev) => ({ ...prev, [item.id]: true }))
    try {
      const installed = await installSourceItem(item)
      releaseWasmSource(installed.id)
      setStatus(`已添加「${installed.name}」`)
    } catch (e: any) {
      setActionError(`「${item.name}」安装失败：${String(e?.message || e || "未知错误")}`)
    } finally {
      setInstallingIds((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
    }
  }

  return (
    <List
      navigationTitle={info?.name || "源列表"}
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      {status ? (
        <Section>
          <Text font="subheadline" foregroundStyle="secondaryLabel">{status}</Text>
        </Section>
      ) : undefined}
      {actionError ? (
        <Section>
          <Text font="subheadline" foregroundStyle="systemRed">{actionError}</Text>
        </Section>
      ) : undefined}

      {loading ? (
        <Section>
          <LoadingState text="正在加载源列表…" />
        </Section>
      ) : error ? (
        <Section>
          <ErrorState message={error} onRetry={() => setReloadTick((t) => t + 1)} />
        </Section>
      ) : !info || info.sources.length === 0 ? (
        <Section>
          <EmptyState systemImage="list.bullet" title="暂无图源" subtitle="该源列表中没有可安装的图源" />
        </Section>
      ) : (
        <Section title={`图源 (${info.sources.length})`}>
          {info.sources.map((item) => (
            <ListSourceRow
              key={`${item.id}-${item.version}`}
              item={item}
              stored={addedMap.get(item.id)}
              installing={!!installingIds[item.id]}
              onInstall={() => installItem(item)}
            />
          ))}
        </Section>
      )}

      <Section title="源列表地址">
        <Text font="caption" foregroundStyle="secondaryLabel" textSelection>{url}</Text>
      </Section>
    </List>
  )
}
