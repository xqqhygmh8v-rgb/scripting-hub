// ============================================================
// BrowseView — 发现
// 直接预览默认源；右上角进入源管理
// ============================================================

import {
  HStack,
  Image,
  List,
  Navigation,
  NavigationLink,
  Section,
  Spacer,
  Text,
  Toolbar,
  ToolbarItem,
  ZStack,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import { StorageManager } from "../storage/StorageManager"
import { getOrCreateWasmSource, WasmSource } from "../sources/wasmSource"
import { useExternalSources } from "../utils/storeHooks"
import { CloseToolbarButton, EmptyState, ErrorState, LoadingState, MinimizeToolbarButton } from "../components/UI"
import { ACCENT, HAS_LIQUID_GLASS, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { SourceBrowseView } from "./SourceBrowseView"
import { SourceManagementView } from "./SourceManagementView"

function ToolbarGlassIcon({ systemName }: { systemName: string }) {
  const shape = { type: "rect", cornerRadius: 17, style: "continuous" } as const
  return (
    <HStack
      alignment="center"
      frame={{ width: 34, height: 34 }}
      glassEffect={
        HAS_LIQUID_GLASS
          ? { glass: UIGlass.clear().interactive(true), shape }
          : undefined
      }
      background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.16)"}
      clipShape={HAS_LIQUID_GLASS ? undefined : shape}
      contentShape="rect"
    >
      <Image systemName={systemName} font={16} fontWeight="semibold" foregroundStyle={ACCENT} />
    </HStack>
  )
}

export function BrowseView({ showClose = false }: { showClose?: boolean }) {
  const dismiss = Navigation.useDismiss()
  const addedSources = useExternalSources()
  const [defaultSourceId, setDefaultSourceId] = useState(() => StorageManager.getDefaultSourceId())
  const [sourceRev, setSourceRev] = useState(0)
  const [externalSource, setExternalSource] = useState<WasmSource | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    const update = () => {
      setDefaultSourceId(StorageManager.getDefaultSourceId())
      setSourceRev((r) => r + 1)
    }
    return StorageManager.subscribe(update)
  }, [])

  const externalItem = useMemo(() => {
    const general = StorageManager.getGeneralSettings()
    const showNsfw = general.browseShowNsfw !== false
    const selectedLangs = Array.isArray(general.browseLanguages) ? general.browseLanguages : []
    const disabled = new Set(StorageManager.getDisabledSourceIds())
    const allowed = (s: (typeof addedSources)[number]): boolean => {
      if (disabled.has(s.id)) return false
      if (!showNsfw && (Number(s.contentRating) || 0) >= 2) return false
      if (selectedLangs.length > 0 && Array.isArray(s.languages) && s.languages.length > 0) {
        const has = s.languages.some((lang) => {
          const l = String(lang || "").toLowerCase()
          return selectedLangs.some((sel) => {
            const x = String(sel || "").toLowerCase()
            return l === x || l.startsWith(x) || x.startsWith(l)
          })
        })
        if (!has) return false
      }
      return true
    }
    const enabled = addedSources.filter(allowed)
    return enabled.find((s) => s.id === defaultSourceId) || enabled[0]
  }, [addedSources, defaultSourceId, sourceRev])

  useEffect(() => {
    let alive = true
    setError("")
    setExternalSource(null)
    if (!externalItem) {
      setLoading(false)
      return () => {
        alive = false
      }
    }
    setLoading(true)
    getOrCreateWasmSource(externalItem)
      .then((src) => {
        if (!alive) return
        setExternalSource(src)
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
  }, [defaultSourceId, externalItem?.id, externalItem?.version, reloadTick])

  const managementLink = (
    <NavigationLink
      destination={<SourceManagementView />}
      accessibilityLabel="源管理"
    >
      <ToolbarGlassIcon systemName="square.stack.3d.up" />
    </NavigationLink>
  )

  const toolbar: any = (
    <Toolbar>
      {showClose ? (
        <ToolbarItem placement="topBarLeading" sharedBackgroundVisibility="hidden">
          <CloseToolbarButton onClose={dismiss} />
        </ToolbarItem>
      ) : undefined}
      {showClose ? (
        <ToolbarItem placement="topBarLeading" sharedBackgroundVisibility="hidden">
          <MinimizeToolbarButton />
        </ToolbarItem>
      ) : undefined}
      <ToolbarItem placement="topBarTrailing">{managementLink}</ToolbarItem>
    </Toolbar>
  )

  let content: any
  if (externalSource && !loading && !error) {
    content = (
      <SourceBrowseView
        source={externalSource}
        navigationTitle="发现"
        largeTitle
        showSettingsEntry={false}
      />
    )
  } else {
    content = (
      <List
        navigationTitle="发现"
        navigationBarTitleDisplayMode="large"
        listStyle="insetGroup"
        toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
        scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      >
        {loading ? (
          <Section>
            <LoadingState text={`正在启动 ${externalItem?.name || "源"}…`} />
          </Section>
        ) : error ? (
          <Section>
            <ErrorState
              message={`源启动失败：${error}`}
              onRetry={() => setReloadTick((t) => t + 1)}
            />
          </Section>
        ) : !externalItem ? (
          <>
            <Section>
              <EmptyState
                systemImage="square.stack.3d.up"
                title="还没有漫画源"
                subtitle="前往源管理添加 .aix 图源或导入源列表 JSON"
              />
            </Section>
            <Section>
              <NavigationLink destination={<SourceManagementView />}>
                <HStack spacing={12} padding={{ vertical: 4 }}>
                  <Text font="headline">前往源管理</Text>
                  <Spacer />
                  <Image systemName="chevron.right" font={13} foregroundStyle="tertiaryLabel" />
                </HStack>
              </NavigationLink>
            </Section>
          </>
        ) : (
          <Section>
            <LoadingState text="正在准备发现页…" />
          </Section>
        )}
      </List>
    )
  }

  // 工具栏只挂在稳定的外层容器上，避免内部视图切换时重复叠加
  return (
    <ZStack
      toolbar={toolbar}
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    >
      {content}
    </ZStack>
  )
}
