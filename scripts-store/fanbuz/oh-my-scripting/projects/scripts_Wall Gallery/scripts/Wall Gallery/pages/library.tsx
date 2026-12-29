import {
  Button, EmptyView, GeometryReader, HStack, List, Menu, NavigationStack, ScrollView, Section, Spacer, Text, Toggle, VStack,
  useEffect, useMemo, useState,
} from "scripting"
import { canvasLabel, languageLabel, t } from "../i18n"
import { cacheBytes, naturalVariant, removeUnreferencedFavorites, trimCache } from "../media"
import { CANVASES, LANGUAGES } from "../presets"
import type { Favorite, GalleryActions, Settings, Variant } from "../types"
import { ACCENT, Chip, FILL, Gallery, Header, IconButton, Message } from "./components"

type Sheet = "settings" | "guide"

function Guide({ close }: { close: () => void }) {
  const modes = [
    ["bing / bing-uhd", t.shortcutBing], ["bing-portrait", t.shortcutBingPortrait], ["wallhaven", t.shortcutWallhaven],
    ["wallhaven-portrait", t.shortcutWallhavenPortrait], ["wallhaven-desktop", t.shortcutWallhavenDesktop], ["favorites", t.shortcutFavorites],
  ]
  return <NavigationStack>
    <List navigationTitle={t.shortcuts} toolbar={{ topBarTrailing: <Button title={t.close} action={close} /> }}>
      <Section><Text>{t.shortcutSetup}</Text></Section>
      <Section>{modes.map(([mode, description]) => <VStack key={mode} alignment="leading" spacing={4}>
        <Text font="subheadline" fontDesign="monospaced">{mode}</Text>
        <Text font="footnote" foregroundStyle="secondaryLabel">{description}</Text>
      </VStack>)}</Section>
    </List>
  </NavigationStack>
}

function Preferences({ settings, save, close }: {
  settings: Settings; save: (patch: Partial<Settings>) => void; close: () => void
}) {
  const [bytes, setBytes] = useState(0)
  const [clearing, setClearing] = useState(false)
  useEffect(() => {
    let alive = true
    void cacheBytes().then((size) => { if (alive) setBytes(size) })
    return () => { alive = false }
  }, [])
  async function clear() {
    setClearing(true)
    try {
      await trimCache(0)
      await removeUnreferencedFavorites()
      setBytes(await cacheBytes())
    } catch {
      await Dialog.alert({ message: t.storageFailed, buttonLabel: t.ok })
    } finally { setClearing(false) }
  }

  return <NavigationStack>
    <List navigationTitle={t.settings} toolbar={{ topBarTrailing: <Button title={t.close} action={close} /> }}>
      <Section>
        <Menu title={`${t.defaultCanvas} · ${canvasLabel[settings.canvas]}`}>
          {CANVASES.map((canvas) => <Button key={canvas} title={canvasLabel[canvas]} action={() => save({ canvas })} />)}
        </Menu>
        <Menu title={`${t.storyLanguage} · ${languageLabel[settings.story]}`}>
          {LANGUAGES.map((story) => <Button key={story} title={languageLabel[story]} action={() => save({ story })} />)}
        </Menu>
      </Section>
      <Section header={<Text>{t.widgetMode}</Text>}>
        <Menu title={settings.widgetMode === "bing" ? t.widgetDaily : t.favorites}>
          <Button title={t.widgetDaily} action={() => save({ widgetMode: "bing" })} />
          <Button title={t.favorites} action={() => save({ widgetMode: "favorites" })} />
        </Menu>
        <Toggle title={t.cleanFrame} value={settings.cleanFrame} onChanged={(cleanFrame) => save({ cleanFrame })} />
        <Toggle title={t.widgetButtons} value={settings.widgetButtons} onChanged={(widgetButtons) => save({ widgetButtons })} />
      </Section>
      <Section header={<Text>{t.cache}</Text>}>
        <Text>{`${(bytes / 1024 / 1024).toFixed(1)} MB`}</Text>
        <Button role="destructive" title={t.clearCache} disabled={clearing} action={clear} />
      </Section>
      <Section header={<Text>{t.credits}</Text>}><Text foregroundStyle="secondaryLabel">{t.creditText}</Text></Section>
    </List>
  </NavigationStack>
}

export function Library({ actions, favorites, settings, save, active }: {
  actions: GalleryActions; favorites: Favorite[]; settings: Settings; save: (patch: Partial<Settings>) => void; active: boolean
}) {
  const [sheet, setSheet] = useState<Sheet | undefined>(undefined)
  const [filter, setFilter] = useState<Variant | "all">("all")
  const close = () => setSheet(undefined)
  const visible = useMemo(
    () => favorites.filter(({ wallpaper, variant }) => filter === "all" || (variant ?? naturalVariant(wallpaper)) === filter),
    [favorites, filter],
  )
  const visibleItems = useMemo(() => visible.map((entry) => entry.wallpaper), [visible])
  const tabs = [["all", t.all], ["portrait", t.portrait], ["landscape", t.landscape]] as const
  return <VStack spacing={8} frame={FILL}
    sheet={{
      isPresented: sheet !== undefined, onChanged: (value) => { if (!value) close() },
      content: sheet === "settings" ? <Preferences settings={settings} save={save} close={close} />
        : sheet === "guide" ? <Guide close={close} /> : <EmptyView />,
    }}>
    <Header title={t.library} close={actions.close} />
    <HStack spacing={5} padding={{ horizontal: 14 }}>
      {tabs.map(([value, label]) => <Chip key={value} label={label} selected={filter === value} action={() => setFilter(value)} />)}
      <Spacer />
      <IconButton icon="gearshape" label={t.settings} action={() => setSheet("settings")} />
    </HStack>
    <GeometryReader>{({ size }) => <ScrollView axes="vertical" scrollIndicator="never">
      <VStack alignment="leading" spacing={12} padding={{ horizontal: 16, bottom: 14 }}>
        {visible.length ? <Gallery items={visibleItems} favorites={visible}
          width={Math.max(1, size.width - 32)} active={active} open={actions.open} />
          : <Message title={t.noFavorites} icon="heart" />}
        <Button title={t.shortcuts} systemImage="wand.and.stars" tint={ACCENT} action={() => setSheet("guide")} />
      </VStack>
    </ScrollView>}</GeometryReader>
  </VStack>
}
