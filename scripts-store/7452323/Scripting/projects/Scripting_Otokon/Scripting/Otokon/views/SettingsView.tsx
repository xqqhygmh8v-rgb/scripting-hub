// ============================================================
// SettingsView — 设置总览（分组卡片 + 彩色图标入口）
// ============================================================

import {
  Button,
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
  VStack,
  ZStack,
  useEffect,
  useState,
} from "scripting"
import type { Color } from "scripting"
import { StorageManager } from "../storage/StorageManager"
import { CloseToolbarButton, MinimizeToolbarButton } from "../components/UI"
import { HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { SettingsSearchView } from "./SettingsSearchView"
import { RemoteImage } from "../utils/RemoteImage"
import { InsightsView } from "./InsightsView"
import { YearInReviewView } from "./YearInReviewView"
import { TrackerView } from "./TrackerView"
import { LogsView } from "./LogsView"
import {
  AdvancedSettingsPage,
  appearanceLabel,
  BackupSettingsPage,
  BrowseSettingsPage,
  DownloadSettingsPage,
  GeneralSettingsPage,
  ICloudSyncPage,
  layoutLabel,
  LIBRARY_SORT_OPTIONS,
  LibrarySettingsPage,
  optionLabel,
  ReaderSettingsPage,
  searchLanguageLabel,
  SearchSettingsPage,
} from "./settingsPages"

function SettingIcon({ systemName, color }: { systemName: string; color: Color }) {
  return (
    <ZStack
      frame={{ width: 29, height: 29 }}
      background={color}
      clipShape={{ type: "rect", cornerRadius: 7, style: "continuous" }}
    >
      <Image systemName={systemName} font={15} fontWeight="semibold" foregroundStyle="white" />
    </ZStack>
  )
}

function NavRow({
  title,
  subtitle,
  valueLabel,
  icon,
  iconColor,
  destination,
}: {
  title: string
  subtitle?: string
  valueLabel?: string
  icon: string
  iconColor: Color
  destination: any
}) {
  return (
    <NavigationLink destination={destination}>
      <HStack
        spacing={12}
        padding={{ vertical: 3 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        contentShape="rect"
      >
        <SettingIcon systemName={icon} color={iconColor} />
        <VStack alignment="leading" spacing={2}>
          <Text foregroundStyle="label">{title}</Text>
          {subtitle ? (
            <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{subtitle}</Text>
          ) : undefined}
        </VStack>
        <Spacer />
        {valueLabel ? (
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
            {valueLabel}
          </Text>
        ) : undefined}
      </HStack>
    </NavigationLink>
  )
}

export function SettingsView({ showClose = false }: { showClose?: boolean }) {
  const dismiss = Navigation.useDismiss()
  const [generalSettings, setGeneralSettings] = useState(() => StorageManager.getGeneralSettings())

  useEffect(() => {
    const update = () => {
      setGeneralSettings(StorageManager.getGeneralSettings())
    }
    return StorageManager.subscribe(update)
  }, [])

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
      <ToolbarItem placement="topBarTrailing" sharedBackgroundVisibility="hidden">
        <NavigationLink destination={<SettingsSearchView />} accessibilityLabel="设置搜索">
          <Image systemName="magnifyingglass" font={17} foregroundStyle="label" />
        </NavigationLink>
      </ToolbarItem>
    </Toolbar>
  )

  const appearanceText = generalSettings.useSystemAppearance
    ? "跟随系统"
    : appearanceLabel(generalSettings.appearance)
  const searchSummary = `${searchLanguageLabel(generalSettings.browseLanguages)} · ${
    generalSettings.browseShowNsfw !== false ? "含 NSFW" : "过滤 NSFW"
  }`
  const librarySummary = `${layoutLabel(generalSettings.libraryLayout)} · ${optionLabel(
    LIBRARY_SORT_OPTIONS,
    generalSettings.librarySortOption || "lastOpened",
  )}`

  return (
    <List
      navigationTitle=""
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbar={toolbar}
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section title="偏好">
        <NavRow
          title="通用设置"
          subtitle={`外观 ${appearanceText} · 隐私 · 翻译`}
          icon="gearshape.fill"
          iconColor="#8E8E93"
          destination={<GeneralSettingsPage />}
        />
        <NavRow
          title="阅读设置"
          subtitle="翻页 · 显示 · 条漫 · 文字 · 超分"
          icon="book.fill"
          iconColor="#34C759"
          destination={<ReaderSettingsPage />}
        />
        <NavRow
          title="搜索设置"
          subtitle={searchSummary}
          icon="magnifyingglass"
          iconColor="#007AFF"
          destination={<SearchSettingsPage />}
        />
      </Section>

      <Section title="内容">
        <NavRow
          title="书架设置"
          subtitle={librarySummary}
          icon="books.vertical.fill"
          iconColor="#FF3B30"
          destination={<LibrarySettingsPage />}
        />
        <NavRow
          title="发现设置"
          subtitle="默认发现源 · 源管理"
          icon="safari.fill"
          iconColor="#30B0C7"
          destination={<BrowseSettingsPage />}
        />
        <NavRow
          title="下载设置"
          subtitle="下载管理 · 仅 Wi-Fi · 压缩 · 并行"
          icon="arrow.down.circle.fill"
          iconColor="#5856D6"
          destination={<DownloadSettingsPage />}
        />
      </Section>

      <Section title="数据">
        <NavRow
          title="年度回顾"
          subtitle="年度阅读总结 · 月度柱状图"
          icon="sparkles"
          iconColor="#FF375F"
          destination={<YearInReviewView />}
        />
        <NavRow
          title="阅读统计"
          subtitle="连续阅读 · 热力图 · 月度章节"
          icon="chart.bar.xaxis"
          iconColor="#FF9500"
          destination={<InsightsView />}
        />
        <NavRow
          title="备份与恢复"
          subtitle="手动备份 · 自动备份"
          icon="externaldrive.fill"
          iconColor="#AF52DE"
          destination={<BackupSettingsPage />}
        />
        <NavRow
          title="iCloud"
          subtitle="同步书架、历史与设置"
          valueLabel={generalSettings.iCloudSync ? "已开启" : "已关闭"}
          icon="icloud.fill"
          iconColor="#007AFF"
          destination={<ICloudSyncPage />}
        />
      </Section>

      <Section title="追踪与高级">
        <NavRow
          title="追踪服务"
          subtitle="AniList · MyAnimeList"
          icon="clock.arrow.2.circlepath"
          iconColor="#FF2D55"
          destination={<TrackerView />}
        />
        <NavRow
          title="高级设置"
          subtitle="缓存 · 历史 · 追踪与重置"
          icon="gearshape.2.fill"
          iconColor="#8E8E93"
          destination={<AdvancedSettingsPage />}
        />
        <NavRow
          title="日志"
          subtitle="运行日志与错误记录"
          icon="doc.text.fill"
          iconColor="#5856D6"
          destination={<LogsView />}
        />
      </Section>

      <Section title="关于">
        <HStack spacing={12} alignment="center" padding={{ vertical: 4 }}>
          <RemoteImage
            url="https://avatars.githubusercontent.com/u/141471346?v=4"
            width={52}
            height={52}
            cornerRadius={26}
            fallbackText="S"
          />
          <VStack alignment="leading" spacing={3}>
            <Button
              buttonStyle="plain"
              action={() => Safari.openURL("https://github.com/7452323/Scripting")}
            >
              <HStack spacing={4} alignment="center" contentShape="rect">
                <Text font="headline" foregroundStyle="systemBlue">7452323/Scripting</Text>
                <Image systemName="arrow.up.right" font={12} fontWeight="semibold" foregroundStyle="systemBlue" />
              </HStack>
            </Button>
            <Text font="caption" foregroundStyle="secondaryLabel">Otokon 漫画阅读器 · GitHub 仓库</Text>
            <Button
              buttonStyle="plain"
              action={() => Safari.openURL("https://github.com/7452323")}
            >
              <HStack spacing={4} alignment="center" contentShape="rect">
                <Text font="caption" foregroundStyle="systemBlue">github.com/7452323</Text>
                <Image systemName="arrow.up.right" font={10} fontWeight="semibold" foregroundStyle="systemBlue" />
              </HStack>
            </Button>
          </VStack>
          <Spacer />
        </HStack>
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          通过源列表或 .aix 文件添加的外部 WASM 源均可阅读；部分外部源可能因站点限制无法加载。
        </Text>
      </Section>
    </List>
  )
}
