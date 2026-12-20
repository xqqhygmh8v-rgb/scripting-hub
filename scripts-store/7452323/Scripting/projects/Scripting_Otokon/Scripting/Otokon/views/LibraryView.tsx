// ============================================================
// LibraryView — 书架（列表 / 三列卡片样式）
// ============================================================

import {
  Button,
  HStack,
  Image,
  LazyVGrid,
  List,
  Menu,
  Navigation,
  NavigationLink,
  ScrollView,
  Section,
  Text,
  Toolbar,
  ToolbarItem,
  VStack,
  ZStack,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import type { GridItem } from "scripting"
import { useGeneralSettings, useLibrary } from "../utils/storeHooks"
import { StorageManager } from "../storage/StorageManager"
import type { LibraryPinType, LibrarySortOption, MangaInfo } from "../types/index"
import { useTranslatedTexts } from "../utils/translator"
import { ACCENT, HAS_LIQUID_GLASS, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { CloseToolbarButton, EmptyState, MinimizeToolbarButton } from "../components/UI"
import { MangaListRow } from "../components/MangaListRow"
import { MangaDetailView } from "./MangaDetailView"
import { UpdatesView } from "./UpdatesView"
import { RemoteImage } from "../utils/RemoteImage"
import { DailyQuoteCard } from "../components/DailyQuoteCard"

const GRID_COLUMNS: GridItem[] = [
  { size: { type: "flexible", min: 0 }, spacing: 10 },
  { size: { type: "flexible", min: 0 }, spacing: 10 },
  { size: { type: "flexible", min: 0 }, spacing: 10 },
]

const LIBRARY_SORT_OPTIONS: { value: LibrarySortOption; label: string }[] = [
  { value: "alphabetical", label: "标题" },
  { value: "lastRead", label: "最近阅读" },
  { value: "lastOpened", label: "最近打开" },
  { value: "lastUpdated", label: "最后更新" },
  { value: "dateAdded", label: "添加日期" },
  { value: "lastChapter", label: "最新章节" },
  { value: "unreadChapters", label: "未读章节" },
  { value: "totalChapters", label: "总章节数" },
]

const LIBRARY_PIN_OPTIONS: { value: LibraryPinType; label: string }[] = [
  { value: "none", label: "不置顶" },
  { value: "unread", label: "有未读置顶" },
  { value: "updatedChapters", label: "有更新置顶" },
]

export function LibraryGridCard({
  sourceKey,
  mangaKey,
  title,
  coverUrl,
  unread,
  downloads,
}: {
  sourceKey: string
  mangaKey: string
  title: string
  coverUrl?: string
  unread: number
  downloads?: number
}) {
  const screenWidth = Device.sceneBounds?.width || Device.screen.width || 390
  const cardWidth = Math.max(72, Math.floor((screenWidth - 32 - 20) / 3))
  const cardHeight = Math.round(cardWidth / 0.72)
  return (
    <NavigationLink
      destination={
        <MangaDetailView
          sourceKey={sourceKey}
          mangaKey={mangaKey}
          preloadedTitle={title}
          preloadedCover={coverUrl}
        />
      }
    >
      <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity" }}>
        <ZStack
          alignment="topTrailing"
          frame={{ width: cardWidth, height: cardHeight }}
          clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
        >
          <RemoteImage
            url={coverUrl}
            sourceKey={sourceKey}
            width={cardWidth}
            height={cardHeight}
            cornerRadius={10}
            fallbackText={title}
          />
          <VStack
            spacing={0}
            frame={{ width: cardWidth, height: cardHeight, alignment: "bottom" }}
          >
            <Text
              font="caption2"
              fontWeight="semibold"
              foregroundStyle="white"
              lineLimit={2}
              multilineTextAlignment="leading"
              padding={{ horizontal: 6, vertical: 5 }}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
              shadow={{ color: "rgba(0,0,0,0.75)", radius: 2, x: 0, y: 1 }}
            >
              {title || "未知"}
            </Text>
          </VStack>
          {downloads && downloads > 0 ? (
            <VStack
              alignment="leading"
              spacing={0}
              frame={{ width: cardWidth, height: cardHeight, alignment: "topLeading" }}
            >
              <Text
                font="caption2"
                fontWeight="semibold"
                foregroundStyle="white"
                padding={{ horizontal: 6, vertical: 2 }}
                background={ACCENT}
                clipShape={{ type: "capsule", style: "continuous" }}
              >
                {`↓${downloads > 99 ? "99+" : downloads}`}
              </Text>
            </VStack>
          ) : undefined}
          {unread > 0 ? (
            <Text
              font="caption2"
              fontWeight="semibold"
              foregroundStyle="white"
              padding={{ horizontal: 6, vertical: 2 }}
              background={ACCENT}
              clipShape={{ type: "capsule", style: "continuous" }}
            >
              {unread > 99 ? "99+" : String(unread)}
            </Text>
          ) : undefined}
        </ZStack>
        <Text
          font="caption2"
          foregroundStyle="secondaryLabel"
          lineLimit={1}
          frame={{ width: cardWidth, height: 16, alignment: "leading" }}
        >
          {unread > 0 ? `${unread} 话未读` : "已追到最新"}
        </Text>
      </VStack>
    </NavigationLink>
  )
}

export function LibraryView({ showClose = false }: { showClose?: boolean }) {
  const dismiss = Navigation.useDismiss()
  const library = useLibrary()
  const generalSettings = useGeneralSettings()
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [categories, setCategories] = useState(() => StorageManager.getLibraryCategories())
  const [locked, setLocked] = useState(() => !!StorageManager.getGeneralSettings().lockLibrary)
  useEffect(() => {
    const refresh = () => setCategories(StorageManager.getLibraryCategories())
    refresh()
    return StorageManager.subscribe(refresh)
  }, [])
  useEffect(() => {
    if (!generalSettings.lockLibrary) {
      setLocked(false)
      return
    }
    if (!locked) return
    let alive = true
    ;(async () => {
      try {
        const ok = await LocalAuth.authenticate("解锁书架")
        if (alive && ok) setLocked(false)
      } catch {
        // ignore auth failure
      }
    })()
    return () => {
      alive = false
    }
  }, [generalSettings.lockLibrary, locked])
  const CATEGORY_OPTIONS = [
    { value: "all", label: "全部" },
    ...categories
      .filter((c) => c.id !== 0 || generalSettings.libraryShowUncategorized !== false)
      .map((c) => ({ value: String(c.id), label: c.name })),
  ]
  const displayedLibrary = useMemo(() => {
    const option: LibrarySortOption = generalSettings.librarySortOption || "lastOpened"
    const ascending = !!generalSettings.librarySortAscending
    const pin: LibraryPinType = generalSettings.libraryPinTitles || "none"
    const filtered =
      categoryFilter === "all"
        ? library
        : library.filter((m) => String(m.category ?? 0) === categoryFilter)
    const isPinned = (m: MangaInfo) => {
      if (pin === "unread") return (m.unread || 0) > 0
      if (pin === "updatedChapters") {
        return (m.unread || 0) > 0 && (m.lastUpdated || 0) > (m.lastOpened || 0)
      }
      return false
    }
    const valueOf = (m: MangaInfo): number | string => {
      switch (option) {
        case "alphabetical":
          return (m.title || "").toLowerCase()
        case "lastRead":
          return m.lastRead || m.lastOpened || 0
        case "lastUpdated":
          return m.lastUpdated || m.updatedAt || 0
        case "dateAdded":
          return m.dateAdded || m.updatedAt || 0
        case "lastChapter":
          return m.lastReadChapter || 0
        case "unreadChapters":
          return m.unread || 0
        case "totalChapters":
          return m.chapterCount || 0
        case "lastOpened":
        default:
          return m.lastOpened || 0
      }
    }
    return filtered.slice().sort((a, b) => {
      const pa = isPinned(a) ? 1 : 0
      const pb = isPinned(b) ? 1 : 0
      if (pa !== pb) return pb - pa
      const va = valueOf(a)
      const vb = valueOf(b)
      let cmp: number
      if (typeof va === "string" || typeof vb === "string") {
        cmp = String(va).localeCompare(String(vb), "zh-CN")
      } else {
        cmp = va - vb
      }
      if (cmp === 0) cmp = String(a.title || "").localeCompare(String(b.title || ""), "zh-CN")
      return ascending ? cmp : -cmp
    })
  }, [
    library,
    categoryFilter,
    generalSettings.librarySortOption,
    generalSettings.librarySortAscending,
    generalSettings.libraryPinTitles,
  ])
  const categoryBar = (
    <ScrollView axes="horizontal">
      <HStack spacing={8} padding={{ vertical: 4 }}>
        {CATEGORY_OPTIONS.map((opt) => {
          const active = categoryFilter === opt.value
          return (
            <Button
              key={opt.value}
              buttonStyle="plain"
              action={() => setCategoryFilter(opt.value)}
            >
              <Text
                font="caption"
                fontWeight={active ? "semibold" : "regular"}
                foregroundStyle={active ? "white" : "label"}
                padding={{ horizontal: 10, vertical: 5 }}
                background={active ? ACCENT : "rgba(118,118,128,0.16)"}
                clipShape={{ type: "capsule", style: "continuous" }}
              >
                {opt.label}
              </Text>
            </Button>
          )
        })}
      </HStack>
    </ScrollView>
  )

  const titles = useMemo(() => displayedLibrary.map((m) => m.title || "未知"), [displayedLibrary])
  const translatedTitles = useTranslatedTexts(titles, generalSettings.translationTarget)

  const glassShape = { type: "capsule", style: "continuous" } as const
  const updatesLink = (
    <NavigationLink destination={<UpdatesView />} accessibilityLabel="更新">
      <HStack
        alignment="center"
        frame={{ width: 36, height: 36 }}
        glassEffect={
          HAS_LIQUID_GLASS
            ? { glass: UIGlass.clear().interactive(true), shape: glassShape }
            : undefined
        }
        background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.16)"}
        clipShape={HAS_LIQUID_GLASS ? undefined : glassShape}
        contentShape="rect"
      >
        <Image systemName="bell.fill" font={16} fontWeight="semibold" foregroundStyle="label" />
      </HStack>
    </NavigationLink>
  )

  const sortMenu = (
    <Menu
      label={
        <HStack
          alignment="center"
          frame={{ width: 36, height: 36 }}
          glassEffect={
            HAS_LIQUID_GLASS
              ? { glass: UIGlass.clear().interactive(true), shape: glassShape }
              : undefined
          }
          background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.16)"}
          clipShape={HAS_LIQUID_GLASS ? undefined : glassShape}
          contentShape="rect"
        >
          <Image systemName="arrow.up.arrow.down" font={15} fontWeight="semibold" foregroundStyle="label" />
        </HStack>
      }
    >
      {LIBRARY_SORT_OPTIONS.map((opt) => (
        <Button
          key={opt.value}
          title={opt.label + (generalSettings.librarySortOption === opt.value ? " ✓" : "")}
          action={() => StorageManager.setGeneralSettings({ librarySortOption: opt.value })}
        />
      ))}
      <Button
        title={"升序排列" + (generalSettings.librarySortAscending ? " ✓" : "")}
        systemImage="arrow.up"
        action={() =>
          StorageManager.setGeneralSettings({ librarySortAscending: !generalSettings.librarySortAscending })
        }
      />
      <Menu title="置顶方式" systemImage="pin">
        {LIBRARY_PIN_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            title={opt.label + (generalSettings.libraryPinTitles === opt.value ? " ✓" : "")}
            action={() => StorageManager.setGeneralSettings({ libraryPinTitles: opt.value })}
          />
        ))}
      </Menu>
    </Menu>
  )

  const toolbar = (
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
      <ToolbarItem placement="topBarTrailing">{sortMenu}</ToolbarItem>
      <ToolbarItem placement="topBarTrailing">{updatesLink}</ToolbarItem>
    </Toolbar>
  )

  if (locked) {
    return (
      <List
        navigationTitle=""
        navigationBarTitleDisplayMode="inline"
        listStyle="insetGroup"
        toolbar={toolbar}
        toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
        scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      >
        <Section>
          <VStack alignment="center" spacing={10} padding={{ vertical: 32 }}>
            <Image systemName="lock.fill" font={28} foregroundStyle="secondaryLabel" />
            <Text font="headline">书架已锁定</Text>
            <Text font="caption" foregroundStyle="secondaryLabel">验证面容或密码后查看书架</Text>
            <Button
              title="解锁"
              buttonStyle="bordered"
              action={() => void LocalAuth.authenticate("解锁书架").then((ok) => { if (ok) setLocked(false) })}
            />
          </VStack>
        </Section>
      </List>
    )
  }

  if (generalSettings.libraryLayout === "cards") {
    return (
      <ScrollView
        navigationTitle=""
        navigationBarTitleDisplayMode="inline"
        toolbar={toolbar}
        toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      >
        <VStack
          alignment="leading"
          spacing={14}
          padding={{ horizontal: 16, top: 24, bottom: 24 }}
          frame={{ maxWidth: "infinity" }}
        >
          <DailyQuoteCard />
          {library.length > 0 ? categoryBar : undefined}
          {displayedLibrary.length === 0 ? (
            <EmptyState
              systemImage="books.vertical"
              title="书架空空如也"
              subtitle="去「发现」页添加漫画源并浏览，把喜欢的加入书架"
            />
          ) : (
            <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
              <LazyVGrid columns={GRID_COLUMNS} spacing={14}>
                {displayedLibrary.map((manga, idx) => (
                  <LibraryGridCard
                    key={`${manga.sourceId}:${manga.mangaId}`}
                    sourceKey={manga.sourceId}
                    mangaKey={manga.mangaId}
                    title={translatedTitles[idx] || manga.title || "未知"}
                    coverUrl={manga.coverUrl}
                    unread={generalSettings.libraryUnreadBadges !== false ? (manga.unread || 0) : 0}
                    downloads={generalSettings.libraryDownloadedBadges !== false ? (manga.downloads || 0) : 0}
                  />
                ))}
              </LazyVGrid>
            </VStack>
          )}
        </VStack>
      </ScrollView>
    )
  }

  return (
    <List
      navigationTitle=""
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbar={toolbar}
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section>
        <DailyQuoteCard />
      </Section>
      {library.length > 0 ? <Section>{categoryBar}</Section> : undefined}
      {displayedLibrary.length === 0 ? (
        <Section>
          <EmptyState
            systemImage="books.vertical"
            title="书架空空如也"
            subtitle="去「发现」页添加漫画源并浏览，把喜欢的加入书架"
          />
        </Section>
      ) : (
        <Section>
          {displayedLibrary.map((manga, idx) => {
            const unread = generalSettings.libraryUnreadBadges !== false ? (manga.unread || 0) : 0
            const meta = unread > 0 ? `${unread} 话未读` : "已追到最新"
            return (
              <MangaListRow
                key={`${manga.sourceId}:${manga.mangaId}`}
                sourceKey={manga.sourceId}
                mangaKey={manga.mangaId}
                title={translatedTitles[idx] || manga.title || "未知"}
                coverUrl={manga.coverUrl}
                meta={meta}
                badge={unread > 0 ? String(unread) : undefined}
                downloads={generalSettings.libraryDownloadedBadges !== false ? (manga.downloads || 0) : 0}
              />
            )
          })}
        </Section>
      )}
    </List>
  )
}
