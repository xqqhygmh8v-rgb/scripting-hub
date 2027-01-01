// ui/ShelfView.tsx — UI 层：书架 tab（继续阅读 + 我的收藏）。
// 用 ScrollView 自绘，不用 List（List 的顶部留白和顶栏叠加会空一大截）。

import {
  Button,
  HStack,
  Image,
  Picker,
  NavigationLink,
  ScrollView,
  Spacer,
  TabView,
  Text,
  VStack,
  useState,
} from "scripting"
import { translateFixed } from "../domain/format"
import type { Comic, HistoryEntry } from "../domain/types"
import { Library } from "../services/library"
import { ROOT_TOP_INSET, RootShell } from "./chrome"
import { ComicRow } from "./ComicRow"
import { DetailView } from "./DetailView"
import { ReaderView } from "./ReaderView"

function EmptyCard({ text }: { text: string }) {
  return (
    <Text
      font="caption"
      foregroundStyle="secondaryLabel"
      padding={{ horizontal: 16, vertical: 14 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={{
        style: "secondarySystemBackground",
        shape: { type: "rect", cornerRadius: 14, style: "continuous" },
      }}
    >
      {text}
    </Text>
  )
}

export function ShelfView() {
  const [favorites, setFavorites] = useState<Comic[]>(() => Library.favorites())
  const [history, setHistory] = useState<HistoryEntry[]>(() => Library.history())
  const [reading, setReading] = useState<HistoryEntry | null>(null)
  const [tab, setTab] = useState("favorites")

  function refresh() {
    setFavorites(Library.favorites())
    setHistory(Library.history())
  }

  const favoritesList = (
    <ScrollView onAppear={() => setTab("favorites")}>
      <VStack alignment="leading" spacing={14} padding={{ horizontal: 16, top: 14, bottom: 78 }}>
        {favorites.length === 0 ? (
          <EmptyCard text="还没有收藏，在详情页点星标收藏" />
        ) : (
          favorites.map((comic) => (
            <HStack key={comic.id} spacing={12} padding={12} frame={{ maxWidth: "infinity", alignment: "leading" }} background={{ style: "secondarySystemBackground", shape: { type: "rect", cornerRadius: 16, style: "continuous" } }}>
              <NavigationLink destination={<DetailView comic={comic} />}>
                <ComicRow comic={comic} />
              </NavigationLink>
              <Spacer />
              <Button buttonStyle="bordered" title="取消收藏" action={() => { Library.removeFavorite(comic.id); refresh() }} />
            </HStack>
          ))
        )}
      </VStack>
    </ScrollView>
  )

  const historyList = (
    <ScrollView onAppear={() => setTab("history")}>
      <VStack alignment="leading" spacing={14} padding={{ horizontal: 16, top: 14, bottom: 78 }}>
        {history.length === 0 ? (
          <EmptyCard text="还没有阅读记录，去主页挑一部吧" />
        ) : (
          history.map((entry) => (
            <Button key={entry.comic.id} buttonStyle="plain" action={() => setReading(entry)}>
              <HStack spacing={12} padding={12} frame={{ maxWidth: "infinity", alignment: "leading" }} background={{ style: "secondarySystemBackground", shape: { type: "rect", cornerRadius: 16, style: "continuous" } }}>
                <ComicRow comic={entry.comic} />
                <Spacer />
                <VStack alignment="trailing" spacing={4}>
                  <Text font="caption" foregroundStyle="secondaryLabel">{`上次读到 ${translateFixed(entry.chapter.title)}`}</Text>
                  <Text font="caption" foregroundStyle="tertiaryLabel">{`第 ${(entry.page ?? 0) + 1} 页`}</Text>
                </VStack>
              </HStack>
            </Button>
          ))
        )}
      </VStack>
    </ScrollView>
  )

  return (
    <RootShell
      title="书架"
      trailing={
        <HStack spacing={2} padding={{ horizontal: 4, vertical: 2 }} glassEffect>
          <Button buttonStyle="plain" accessibilityLabel="刷新书架" action={refresh}>
            <Image
              systemName="arrow.clockwise"
              font="body"
              foregroundStyle="systemBlue"
              frame={{ width: 34, height: 34 }}
            />
          </Button>
          {tab === "history" && history.length > 0 ? (
            <Button
              buttonStyle="plain"
              accessibilityLabel="清除阅读历史"
              action={async () => {
                const ok = await (globalThis as any).Dialog?.confirm?.({
                  title: "清除阅读历史？",
                  message: "全部阅读记录会被删除，无法恢复。",
                  confirmLabel: "清除",
                  cancelLabel: "取消",
                })
                if (ok === false) return
                Library.clearHistory()
                refresh()
              }}
            >
              <Image
                systemName="trash"
                font="body"
                foregroundStyle="systemRed"
                frame={{ width: 34, height: 34 }}
              />
            </Button>
          ) : null}
        </HStack>
      }
    >
      <VStack
        spacing={0}
        padding={{ top: ROOT_TOP_INSET }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        navigationDestination={{
          isPresented: reading !== null,
          onChanged: (presented: boolean) => {
            if (!presented) setReading(null)
          },
          content: reading ? (
            <ReaderView
              key={reading.chapter.chapterId}
              comic={reading.comic}
              initialChapter={reading.chapter}
              initialPage={reading.page ?? 0}
              onClose={() => { setReading(null); refresh() }}
            />
          ) : (
            <VStack />
          ),
        }}
      >
        <Picker
          title="书架"
          pickerStyle="segmented"
          value={tab}
          onChanged={setTab}
          frame={{ maxWidth: "infinity" }}
          padding={{ horizontal: 16 }}
        >
          <Text tag="favorites">我的收藏</Text>
          <Text tag="history">阅读历史</Text>
        </Picker>
        <TabView
          tabViewStyle="page"
          tabIndex={tab === "history" ? 1 : 0}
          onTabIndexChanged={(index: number) => setTab(index === 1 ? "history" : "favorites")}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        >
          {favoritesList}
          {historyList}
        </TabView>
      </VStack>
    </RootShell>
  )
}
