// ============================================================
// ExternalSourceView — 已添加源入口
// 有 .aix 下载地址时：下载/解压并启动 WASM 宿主，直接进入源漫画列表
// 启动失败时展示错误与源信息
// ============================================================

import {
  HStack,
  List,
  Section,
  Spacer,
  Text,
  VStack,
  useEffect,
  useState,
} from "scripting"
import { CommunitySourceItem } from "../types/index"
import { getOrCreateWasmSource, WasmSource } from "../sources/wasmSource"
import { installedSourceIconPath } from "../sources/sourcePackage"
import { RemoteImage } from "../utils/RemoteImage"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { ErrorState, GlassCard, IconBadge, LoadingState } from "../components/UI"
import { SourceBrowseView } from "./SourceBrowseView"

function sourceIconUrl(item: CommunitySourceItem): string {
  const icon = (item.iconURL || "").trim()
  if (icon && /^(https?:|file:|\/)/i.test(icon)) return icon
  try {
    const p = installedSourceIconPath(item.id)
    if (p && FileManager.existsSync(p)) return p
  } catch {
    // ignore
  }
  return ""
}

function ratingText(rating: number): string {
  if (rating === 0) return "安全"
  if (rating === 1) return "擦边"
  return "NSFW"
}

export function ExternalSourceView({
  item,
  toolbar,
}: {
  item: CommunitySourceItem
  toolbar?: any
}) {
  const [source, setSource] = useState<WasmSource | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError("")
    getOrCreateWasmSource(item)
      .then((src) => {
        if (!alive) return
        setSource(src)
        setLoading(false)
      })
      .catch((e: any) => {
        if (!alive) return
        setError(String(e?.message || e || "源启动失败"))
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [item.id, item.version, reloadTick])

  if (source && !loading && !error) {
    return <SourceBrowseView source={source} toolbar={toolbar} />
  }

  const langs = item.languages.length > 0 ? item.languages.join(" / ").toUpperCase() : "未知"

  return (
    <List
      navigationTitle={item.name}
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      toolbar={toolbar}
    >
      <Section>
        <GlassCard padding={16} spacing={12}>
          <HStack spacing={12} alignment="center">
            <RemoteImage
              url={sourceIconUrl(item)}
              width={56}
              height={56}
              cornerRadius={14}
              placeholderIcon="puzzlepiece.extension.fill"
            />
            <VStack alignment="leading" spacing={3}>
              <Text font="title3" fontWeight="semibold" lineLimit={2}>{item.name}</Text>
              <Text font="caption" foregroundStyle="secondaryLabel">
                {langs} · v{item.version} · {ratingText(item.contentRating)}
              </Text>
            </VStack>
            <Spacer />
          </HStack>
        </GlassCard>
      </Section>

      {loading ? (
        <Section>
          <LoadingState text={item.downloadURL ? "正在安装并启动源…" : "正在启动源…"} />
        </Section>
      ) : error ? (
        <Section>
          <ErrorState
            message={`源启动失败：${error}`}
            onRetry={() => setReloadTick((t) => t + 1)}
          />
        </Section>
      ) : undefined}

      <Section title="源信息">
        <HStack spacing={12} padding={{ vertical: 4 }}>
          <IconBadge systemName="puzzlepiece.extension.fill" color={ACCENT} size={36} />
          <VStack alignment="leading" spacing={2}>
            <Text font="caption" foregroundStyle="secondaryLabel">源 ID</Text>
            <Text font="subheadline" textSelection>{item.id}</Text>
          </VStack>
          <Spacer />
        </HStack>
        {item.baseURL ? (
          <VStack alignment="leading" spacing={2} padding={{ vertical: 4 }}>
            <Text font="caption" foregroundStyle="secondaryLabel">基础网址</Text>
            <Text font="subheadline" textSelection>{item.baseURL}</Text>
          </VStack>
        ) : undefined}
      </Section>
    </List>
  )
}
