// UI layer: home/history/profile shell rendering only. All state and
// flow decisions arrive as props from app/use-main-controller; detail
// and profile containers are handed in as elements.

import {
  Button, HStack, Image, NavigationStack, RoundedRectangle,
  ScrollView, Text, VStack, ZStack,
} from "scripting"
import { ComicGrid } from "../ComicGrid"
import { MainNavigation } from "../MainNavigation"
import { ReadingHistoryView } from "../ReadingHistoryView"
import type {
  CatalogEntry, Category, Comic, CoverLoader, MainTab, ReadingRecord,
} from "../domain/types"

export type RootViewProps = {
  categories: Category[] | null
  selectedCategoryID: number | null
  categoryError: { message: string; needsLogin: boolean } | null
  selectedBook: Comic | null
  activeTab: MainTab
  closeNavigation: { current: (() => void) | null }
  openedNavigationOnLaunch: { current: boolean }
  history: ReadingRecord[]
  historyError: string
  categoryPositions: Map<number, string>
  entries: Record<number, CatalogEntry>
  covers: CoverLoader
  supportsMinimization: boolean
  detail: JSX.Element
  profile: JSX.Element
  refreshHistory: () => void
  loadCategories: () => void
  selectCategory: (id: number) => void
  loadPage: (id: number) => void
  selectTab: (tab: MainTab) => void
  dismissNavigation: () => void
  openLoginForHome: () => void
  openBook: (book: Comic) => void
  closeBook: () => void
  exit: () => void
  minimize: () => void
}

export function RootView(props: RootViewProps) {
  const {
    categories, selectedCategoryID, categoryError, selectedBook, activeTab,
    history, historyError, entries, covers,
  } = props
  const isHome = activeTab === "home"
  const title = isHome ? "爱漫画" : activeTab === "history" ? "观看历史" : "我的"

  return <NavigationStack>
    <VStack
      padding={{ top: 16 }}
      spacing={0}
      navigationTitle={title}
      overlay={selectedBook === null ? {
        alignment: "bottomTrailing",
        content: <MainNavigation
          activeTab={activeTab}
          closeAction={props.closeNavigation}
          openedOnLaunch={props.openedNavigationOnLaunch}
          select={props.selectTab}
        />,
      } : undefined}
      navigationBarTitleDisplayMode="inline"
      navigationDestination={{
        isPresented: selectedBook !== null,
        onChanged: (presented: boolean) => { if (!presented) props.closeBook() },
        content: props.detail,
      }}
      toolbar={{
        topBarLeading: <Button accessibilityLabel="退出" action={props.exit}>
          <Image systemName="xmark" />
        </Button>,
        topBarTrailing: props.supportsMinimization ? (
          <Button accessibilityLabel="最小化" action={props.minimize}>
            <Image systemName="minus" />
          </Button>
        ) : undefined,
      }}
    >
      <ZStack
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}
      >
        <VStack spacing={0} opacity={isHome ? 1 : 0} allowsHitTesting={isHome} accessibilityHidden={!isHome}>
          {categories?.length ? <ScrollView
            axes="horizontal"
            scrollIndicator="hidden"
            fixedSize={{ horizontal: false, vertical: true }}
            onScrollPhaseChange={(_: any, phase: any) => { if (phase === "interacting") props.dismissNavigation() }}
          >
            <HStack spacing={28} padding={{ horizontal: 16 }}>
              {categories.map(category => {
                const selected = category.id === selectedCategoryID
                return (
                  <Button
                    key={category.id}
                    buttonStyle="plain"
                    accessibilityAddTraits={selected ? "isSelected" : undefined}
                    action={() => { props.dismissNavigation(); props.selectCategory(category.id) }}
                  >
                    <VStack
                      frame={{ minHeight: 44 }}
                      overlay={selected ? {
                        alignment: "bottom",
                        content: <RoundedRectangle cornerRadius={1.5} fill="label" frame={{ height: 2 }} />,
                      } : undefined}
                    >
                      <Text
                        font="body"
                        fontWeight={selected ? "semibold" : "regular"}
                        lineLimit={1}
                        fixedSize={{ horizontal: true, vertical: false }}
                        padding={{ bottom: 6 }}
                      >
                        {category.name}
                      </Text>
                    </VStack>
                  </Button>
                )
              })}
            </HStack>
          </ScrollView> : categories ? <Text>暂无分类</Text> : null}
          {categoryError ? (
            <VStack spacing={6} padding={{ horizontal: 16, vertical: 8 }}>
              <Text>分类加载失败。{categoryError.message}</Text>
              {categoryError.needsLogin ? <Button title="去登录" action={props.openLoginForHome} /> :
                <Button title="重新加载分类" action={() => { props.dismissNavigation(); props.loadCategories() }} />}
            </VStack>
          ) : null}
          {selectedCategoryID !== null ? (
            <ComicGrid
              key={selectedCategoryID}
              initialPosition={props.categoryPositions.get(selectedCategoryID) ?? null}
              savePosition={id => props.categoryPositions.set(selectedCategoryID, id)}
              entry={entries[selectedCategoryID]}
              covers={covers}
              openBook={props.openBook}
              onInteraction={props.dismissNavigation}
              onLoginRequired={props.openLoginForHome}
              loadPage={() => props.loadPage(selectedCategoryID)}
            />
          ) : null}
        </VStack>
        {activeTab === "history" ? (
          <ReadingHistoryView records={history} error={historyError} retry={props.refreshHistory} covers={covers}
            openBook={props.openBook} onInteraction={props.dismissNavigation} />
        ) : null}
        {activeTab === "profile" ? props.profile : null}
      </ZStack>
    </VStack>
  </NavigationStack>
}
