// ============================================================
// SourceManagementView — 源管理
// 导入图源（文件 / URL / 源列表）/ 已添加外部源 /
// 自定义源列表订阅
// 点击进入源；左滑设为发现页默认源；已添加源可左滑删除
// ============================================================

import {
  Button,
  HStack,
  Image,
  Label,
  List,
  Navigation,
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
import { StorageManager } from "../storage/StorageManager"
import { releaseWasmSource } from "../sources/wasmSource"
import {
  importSourceFromFile,
  installSourceItem,
  installedSourceIconPath,
  removeInstalledSource,
} from "../sources/sourcePackage"
import { loadSourceLists, SourceListInfo } from "../sources/sourceLists"
import { useExternalSources, useGeneralSettings } from "../utils/storeHooks"
import { RemoteImage } from "../utils/RemoteImage"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import {
  ErrorState,
  IconBadge,
  LoadingState,
} from "../components/UI"
import { ExternalSourceView } from "./ExternalSourceView"
import { ImportSourceUrlView } from "./ImportSourceUrlView"
import { SourceListsView } from "./SourceListsView"
import { SourceBrowseView } from "./SourceBrowseView"
import { getLocalCbzSource } from "../sources/localSource"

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

function ratingDot(rating: number): string {
  if (rating === 0) return "安全"
  if (rating === 1) return "擦边"
  return "NSFW"
}

function sourceMatchesQuery(item: CommunitySourceItem, query: string): boolean {
  if (!query) return true
  const haystack = [
    item.name,
    item.id,
    item.baseURL || "",
    ...(item.altNames || []),
    ...(item.languages || []),
  ]
    .join(" ")
    .toLowerCase()
  return haystack.includes(query)
}

function sourceMeta(item: CommunitySourceItem): string {
  const langs = item.languages.length > 1
    ? `${item.languages[0].toUpperCase()}+${item.languages.length - 1}`
    : (item.languages[0] || "?").toUpperCase()
  return `${langs} · v${item.version} · ${ratingDot(item.contentRating)}`
}

function CommunityRow({
  item,
  onAdd,
  installing,
}: {
  item: CommunitySourceItem
  onAdd: () => void
  installing?: boolean
}) {
  return (
    <HStack spacing={12} padding={{ vertical: 4 }}>
      <NavigationLink destination={<ExternalSourceView item={item} />}>
        <HStack spacing={12}>
          <RemoteImage
            url={sourceIconUrl(item)}
            width={44}
            height={44}
            cornerRadius={10}
            placeholderIcon="puzzlepiece.extension.fill"
          />
          <VStack alignment="leading" spacing={2}>
            <Text font="subheadline" fontWeight="semibold" lineLimit={1}>{item.name}</Text>
            <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>
              {sourceMeta(item)}
            </Text>
          </VStack>
        </HStack>
      </NavigationLink>
      <Spacer />
      <Button
        title={installing ? "安装中…" : "添加"}
        action={onAdd}
        disabled={!!installing}
        buttonStyle="bordered"
      />
    </HStack>
  )
}

function AddedSourceRow({
  item,
  isDefault,
  isPinned,
  isDisabled,
  onTogglePin,
  onToggleDisabled,
  onSetDefault,
  onDelete,
}: {
  item: CommunitySourceItem
  isDefault: boolean
  isPinned: boolean
  isDisabled: boolean
  onTogglePin: () => void
  onToggleDisabled: () => void
  onSetDefault: () => void
  onDelete: () => void
}) {
  return (
    <NavigationLink
      destination={<ExternalSourceView item={item} />}
      trailingSwipeActions={{
        allowsFullSwipe: false,
        actions: [
          <Button key="pin" action={onTogglePin} tint={ACCENT}>
            <Label title={isPinned ? "取消置顶" : "置顶"} systemImage="pin" />
          </Button>,
          <Button key="disable" action={onToggleDisabled} tint={ACCENT}>
            <Label
              title={isDisabled ? "启用" : "禁用"}
              systemImage={isDisabled ? "play.circle" : "pause.circle"}
            />
          </Button>,
          <Button key="default" action={onSetDefault} tint={ACCENT}>
            <Label title="默认" systemImage="checkmark.circle" />
          </Button>,
          <Button key="delete" action={onDelete} tint="systemRed">
            <Label title="删除" systemImage="trash" />
          </Button>,
        ],
      }}
    >
      <HStack
        spacing={12}
        padding={{ vertical: 4 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        contentShape="rect"
      >
        <RemoteImage
          url={sourceIconUrl(item)}
          width={44}
          height={44}
          cornerRadius={10}
          placeholderIcon="puzzlepiece.extension.fill"
        />
        <VStack alignment="leading" spacing={2}>
          <Text font="subheadline" fontWeight="semibold" lineLimit={1}>{item.name}</Text>
          <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>
            {sourceMeta(item)}
          </Text>
        </VStack>
        <Spacer />
        {isPinned ? (
          <Image systemName="pin.fill" font={13} foregroundStyle={ACCENT} />
        ) : undefined}
        {isDisabled ? (
          <Text font="caption2" foregroundStyle="secondaryLabel">已禁用</Text>
        ) : undefined}
        {isDefault ? (
          <Image systemName="checkmark.circle.fill" font={18} foregroundStyle={ACCENT} />
        ) : undefined}
      </HStack>
    </NavigationLink>
  )
}

export function SourceManagementView() {
  const dismiss = Navigation.useDismiss()
  const [filterText, setFilterText] = useState("")
  const [defaultId, setDefaultId] = useState(() => StorageManager.getDefaultSourceId())
  const [listUrlsKey, setListUrlsKey] = useState(() =>
    StorageManager.getSourceListUrls().join("\n"),
  )
  const [customLists, setCustomLists] = useState<SourceListInfo[]>([])
  const [customLoading, setCustomLoading] = useState(false)
  const [importingFile, setImportingFile] = useState(false)
  const [installingIds, setInstallingIds] = useState<Record<string, boolean>>({})
  const [importStatus, setImportStatus] = useState("")
  const [importError, setImportError] = useState("")
  const addedSources = useExternalSources()
  const generalSettings = useGeneralSettings()
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => StorageManager.getPinnedSourceIds())
  const [disabledIds, setDisabledIds] = useState<string[]>(() => StorageManager.getDisabledSourceIds())
  const [localFolders, setLocalFolders] = useState(() => StorageManager.getLocalFolders())

  useEffect(() => {
    const update = () => {
      setDefaultId(StorageManager.getDefaultSourceId())
      setListUrlsKey(StorageManager.getSourceListUrls().join("\n"))
      setPinnedIds(StorageManager.getPinnedSourceIds())
      setDisabledIds(StorageManager.getDisabledSourceIds())
      setLocalFolders(StorageManager.getLocalFolders())
    }
    return StorageManager.subscribe(update)
  }, [])

  async function handleImportLocalFolder() {
    try {
      const res = await DocumentPicker.pickDirectoryBookmark({
        preferredName: `otokon-local-${Date.now()}`,
      })
      if (!res) return
      const name = (res.path || "").split("/").filter(Boolean).pop() || "本地文件夹"
      StorageManager.addLocalFolder({ bookmarkName: res.bookmarkName, name })
      setLocalFolders(StorageManager.getLocalFolders())
      setImportStatus(`已导入本地目录「${name}」`)
    } catch (e: any) {
      setImportError(`导入本地目录失败：${String(e?.message || e)}`)
    }
  }

  useEffect(() => {
    const urls = listUrlsKey ? listUrlsKey.split("\n").filter(Boolean) : []
    if (urls.length === 0) {
      setCustomLists([])
      setCustomLoading(false)
      return
    }
    let alive = true
    setCustomLoading(true)
    loadSourceLists(urls, false)
      .then((res) => {
        if (!alive) return
        setCustomLists(res)
        setCustomLoading(false)
      })
      .catch(() => {
        if (!alive) return
        setCustomLists([])
        setCustomLoading(false)
      })
    return () => {
      alive = false
    }
  }, [listUrlsKey])

  const query = filterText.trim().toLowerCase()

  const showNsfw = generalSettings.browseShowNsfw !== false
  const selectedLangs = Array.isArray(generalSettings.browseLanguages)
    ? generalSettings.browseLanguages
    : []
  const sourceAllowed = (item: CommunitySourceItem): boolean => {
    if (!showNsfw && (Number(item.contentRating) || 0) >= 2) return false
    if (selectedLangs.length > 0 && Array.isArray(item.languages) && item.languages.length > 0) {
      const has = item.languages.some((lang) => {
        const l = String(lang || "").toLowerCase()
        return selectedLangs.some((sel) => {
          const s = String(sel || "").toLowerCase()
          return l === s || l.startsWith(s) || s.startsWith(l)
        })
      })
      if (!has) return false
    }
    return true
  }

  const filteredAddedSources = useMemo(() => {
    const base = addedSources.filter(
      (item) => sourceAllowed(item) && (!query || sourceMatchesQuery(item, query)),
    )
    const rank = (item: CommunitySourceItem) =>
      (pinnedIds.includes(item.id) ? 0 : 2) + (disabledIds.includes(item.id) ? 10 : 0)
    return base.slice().sort((a, b) => rank(a) - rank(b))
  }, [
    addedSources,
    query,
    showNsfw,
    selectedLangs.join(","),
    pinnedIds.join(","),
    disabledIds.join(","),
  ])

  const addedIds = useMemo(() => new Set(addedSources.map((s) => s.id)), [addedSources])

  function setDefaultSource(id: string) {
    StorageManager.setDefaultSourceId(id)
    dismiss()
  }

  function deleteSource(item: CommunitySourceItem) {
    const wasDefault = StorageManager.getDefaultSourceId() === item.id
    StorageManager.removeExternalSource(item.id)
    StorageManager.removeSourceRefs(item.id)
    removeInstalledSource(item.id)
    releaseWasmSource(item.id)
    if (wasDefault) {
      const remaining = StorageManager.getExternalSources().filter((s) => s.id !== item.id)
      StorageManager.setDefaultSourceId(remaining[0]?.id || "")
    }
  }

  async function handleImportFile() {
    if (importingFile) return
    setImportError("")
    setImportStatus("")
    setImportingFile(true)
    try {
      let paths: string[] = []
      try {
        paths = await DocumentPicker.pickFiles({ allowsMultipleSelection: false })
      } catch {
        setImportingFile(false)
        return
      }
      const path = paths && paths.length > 0 ? paths[0] : ""
      if (!path) {
        setImportingFile(false)
        return
      }
      setImportStatus("正在导入图源…")
      const item = await importSourceFromFile(path)
      releaseWasmSource(item.id)
      setImportStatus(`已导入「${item.name}」（v${item.version}）`)
    } catch (e: any) {
      setImportError(`导入失败：${String(e?.message || e || "未知错误")}`)
      setImportStatus("")
    }
    setImportingFile(false)
  }

  async function installListItem(item: CommunitySourceItem) {
    if (installingIds[item.id]) return
    setImportError("")
    setInstallingIds((prev) => ({ ...prev, [item.id]: true }))
    try {
      const installed = await installSourceItem(item)
      releaseWasmSource(installed.id)
      setImportStatus(`已添加「${installed.name}」`)
    } catch (e: any) {
      setImportError(`「${item.name}」安装失败：${String(e?.message || e || "未知错误")}`)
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
      navigationTitle="源管理"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      searchable={{
        value: filterText,
        onChanged: setFilterText,
        prompt: "搜索源名称、语言或 ID",
      }}
    >
      <Section title="本地 CBZ 漫画">
        <Button buttonStyle="plain" action={() => void handleImportLocalFolder()}>
          <HStack
            spacing={12}
            padding={{ vertical: 4 }}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
            contentShape="rect"
          >
            <IconBadge systemName="folder.badge.plus" color="#34C759" />
            <VStack alignment="leading" spacing={2}>
              <Text font="headline">导入本地文件夹</Text>
              <Text font="caption" foregroundStyle="secondaryLabel">
                选择包含 CBZ / ZIP 漫画的文件夹
              </Text>
            </VStack>
            <Spacer />
          </HStack>
        </Button>
        {localFolders.map((folder) => (
          <HStack
            key={folder.bookmarkName}
            spacing={10}
            padding={{ vertical: 4 }}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
            trailingSwipeActions={{
              allowsFullSwipe: false,
              actions: [
                <Button
                  key="delete"
                  action={() => {
                    StorageManager.removeLocalFolder(folder.bookmarkName)
                    setLocalFolders(StorageManager.getLocalFolders())
                  }}
                  tint="systemRed"
                >
                  <Label title="删除" systemImage="trash" />
                </Button>,
              ],
            }}
          >
            <Image systemName="folder.fill" font={15} foregroundStyle="#34C759" />
            <Text font="subheadline" lineLimit={1}>{folder.name}</Text>
            <Spacer />
          </HStack>
        ))}
        {localFolders.length > 0 ? (
          <NavigationLink
            destination={
              <SourceBrowseView source={getLocalCbzSource()} navigationTitle="本地漫画" />
            }
          >
            <HStack spacing={10} padding={{ vertical: 4 }} contentShape="rect">
              <Image systemName="books.vertical.fill" font={15} foregroundStyle={ACCENT} />
              <Text foregroundStyle="label">打开本地漫画</Text>
              <Spacer />
              <Text font="caption" foregroundStyle="secondaryLabel">{`${localFolders.length} 个目录`}</Text>
            </HStack>
          </NavigationLink>
        ) : undefined}
        <Text font="caption2" foregroundStyle="tertiaryLabel" padding={{ vertical: 4 }}>
          每个 CBZ 文件作为一话；同名文件夹内的 CBZ 归为同一部漫画。本地漫画可直接加入书架并离线阅读。
        </Text>
      </Section>

      <Section title="导入图源">
        <Button buttonStyle="plain" action={handleImportFile} disabled={importingFile}>
          <HStack
            spacing={12}
            padding={{ vertical: 4 }}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
            contentShape="rect"
          >
            <IconBadge systemName="folder.badge.plus" color={ACCENT} />
            <VStack alignment="leading" spacing={2}>
              <Text font="headline">{importingFile ? "正在导入…" : "从文件导入图源"}</Text>
              <Text font="caption" foregroundStyle="secondaryLabel">
                从「文件」选择 .aix 图源包
              </Text>
            </VStack>
            <Spacer />
          </HStack>
        </Button>
        <NavigationLink destination={<ImportSourceUrlView />}>
          <HStack spacing={12} padding={{ vertical: 4 }}>
            <IconBadge systemName="link.circle.fill" color={ACCENT} />
            <VStack alignment="leading" spacing={2}>
              <Text font="headline">从 URL 导入图源</Text>
              <Text font="caption" foregroundStyle="secondaryLabel">
                输入 .aix 下载地址并安装
              </Text>
            </VStack>
            <Spacer />
          </HStack>
        </NavigationLink>
        <NavigationLink destination={<SourceListsView />}>
          <HStack spacing={12} padding={{ vertical: 4 }}>
            <IconBadge systemName="list.bullet.rectangle.fill" color={ACCENT} />
            <VStack alignment="leading" spacing={2}>
              <Text font="headline">源列表</Text>
              <Text font="caption" foregroundStyle="secondaryLabel">
                添加和管理第三方源列表 JSON
              </Text>
            </VStack>
            <Spacer />
          </HStack>
        </NavigationLink>
        {importStatus ? (
          <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
            {importStatus}
          </Text>
        ) : undefined}
        {importError ? (
          <Text font="caption" foregroundStyle="systemRed" padding={{ vertical: 4 }}>
            {importError}
          </Text>
        ) : undefined}
      </Section>

      {addedSources.length > 0 ? (
        <Section title={`已添加的源 (${filteredAddedSources.length})`}>
          {filteredAddedSources.length === 0 ? (
            <Text font="caption" foregroundStyle="secondaryLabel">无匹配源</Text>
          ) : (
            filteredAddedSources.map((item) => (
              <AddedSourceRow
                key={`added-${item.id}`}
                item={item}
                isDefault={defaultId === item.id}
                isPinned={pinnedIds.includes(item.id)}
                isDisabled={disabledIds.includes(item.id)}
                onTogglePin={() => StorageManager.togglePinnedSource(item.id)}
                onToggleDisabled={() => StorageManager.setSourceDisabled(item.id, !disabledIds.includes(item.id))}
                onSetDefault={() => setDefaultSource(item.id)}
                onDelete={() => deleteSource(item)}
              />
            ))
          )}
        </Section>
      ) : undefined}

      {customLoading ? (
        <Section title="源列表">
          <LoadingState text="正在加载源列表…" />
        </Section>
      ) : (
        customLists.map((list) => {
          const items = list.sources.filter(
            (item) => !addedIds.has(item.id) && sourceAllowed(item) && sourceMatchesQuery(item, query),
          )
          if (query && items.length === 0) return null
          return (
            <Section key={`list-${list.url}`} title={`${list.name} (${items.length})`}>
              {list.error ? (
                <Text font="caption" foregroundStyle="systemRed">
                  源列表加载失败：{list.error}
                </Text>
              ) : items.length === 0 ? (
                <Text font="caption" foregroundStyle="secondaryLabel">
                  该源列表的源均已添加
                </Text>
              ) : (
                items.map((item) => (
                  <CommunityRow
                    key={`${list.url}-${item.id}`}
                    item={item}
                    installing={!!installingIds[item.id]}
                    onAdd={() => installListItem(item)}
                  />
                ))
              )}
            </Section>
          )
        })
      )}
    </List>
  )
}
