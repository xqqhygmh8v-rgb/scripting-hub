// ============================================================
// Home Tab 入口 — 导航入口页（不嵌套第二套 TabView）
// ============================================================

import {
  HStack,
  List,
  NavigationLink,
  NavigationStack,
  Section,
  Spacer,
  Text,
  VStack,
  ZStack,
  useEffect,
} from "scripting"
import { LibraryView } from "./views/LibraryView"
import { BrowseView } from "./views/BrowseView"
import { SearchView } from "./views/SearchView"
import { UpdatesView } from "./views/UpdatesView"
import { SettingsView } from "./views/SettingsView"
import { GlassCard, IconBadge } from "./components/UI"
import { ReleaseGate } from "./components/ReleaseGate"
import { StorageManager } from "./storage/StorageManager"
import { initDatabase } from "./storage/database"
import { scheduleAutoSync } from "./utils/iCloudSync"
import { translationHostInstance } from "./utils/translator"
import { ACCENT } from "./utils/theme"

function Entry({
  title,
  subtitle,
  systemImage,
  destination,
}: {
  title: string
  subtitle: string
  systemImage: string
  destination: any
}) {
  return (
    <NavigationLink destination={destination}>
      <HStack spacing={12} padding={{ vertical: 4 }}>
        <IconBadge systemName={systemImage} color={ACCENT} size={38} />
        <VStack alignment="leading" spacing={2}>
          <Text font="headline">{title}</Text>
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={2}>{subtitle}</Text>
        </VStack>
        <Spacer />
      </HStack>
    </NavigationLink>
  )
}

export default function HomeScreenView() {
  useEffect(() => {
    void initDatabase().then(() => {
      try {
        StorageManager.migrateOrphanSourceIds()
      } catch {
        // ignore startup migration failure
      }
      scheduleAutoSync(600)
    })
    return StorageManager.subscribe(() => scheduleAutoSync(1800))
  }, [])

  return (
    <ZStack translationHost={translationHostInstance}>
      <NavigationStack>
        <List navigationTitle="Otokon" navigationBarTitleDisplayMode="large" listStyle="insetGroup">
          <Section>
            <GlassCard padding={18} spacing={10}>
              <HStack spacing={12} alignment="center">
                <IconBadge systemName="books.vertical.fill" color={ACCENT} size={48} />
                <VStack alignment="leading" spacing={2}>
                  <Text font="title2" fontWeight="bold">Otokon</Text>
                  <Text font="caption" foregroundStyle="secondaryLabel">可扩展漫画阅读器 · 原生液态重构</Text>
                </VStack>
                <Spacer />
              </HStack>
            </GlassCard>
          </Section>

          <Section title="浏览">
            <Entry title="书架" subtitle="已收藏漫画与未读进度" systemImage="books.vertical.fill" destination={<LibraryView />} />
            <Entry title="发现" subtitle="已添加的外部漫画源" systemImage="globe" destination={<BrowseView />} />
            <Entry title="搜索" subtitle="跨源搜索漫画" systemImage="magnifyingglass" destination={<SearchView />} />
            <Entry title="更新" subtitle="书架里有新章节的漫画" systemImage="bell.fill" destination={<UpdatesView />} />
          </Section>

          <Section title="其他">
            <Entry title="设置" subtitle="阅读模式、点击区域、背景色" systemImage="gearshape.fill" destination={<SettingsView />} />
          </Section>
        </List>
      </NavigationStack>
      <ReleaseGate />
    </ZStack>
  )
}
