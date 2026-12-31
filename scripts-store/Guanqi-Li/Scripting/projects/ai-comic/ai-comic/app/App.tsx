// Composition root: main controller (调度) wired to RootView (UI),
// with detail/profile containers handed in as elements.

import { VStack } from "scripting"
import { RootView } from "../ui/RootView"
import { ComicDetail } from "./ComicDetail"
import { Profile } from "./Profile"
import { useMainController } from "./use-main-controller"

export function App() {
  const main = useMainController()
  const selectedBook = main.selectedBook
  return <RootView
    categories={main.categories}
    selectedCategoryID={main.selectedCategoryID}
    categoryError={main.categoryError}
    selectedBook={selectedBook}
    activeTab={main.activeTab}
    closeNavigation={main.closeNavigation}
    openedNavigationOnLaunch={main.openedNavigationOnLaunch}
    history={main.history}
    historyError={main.historyError}
    categoryPositions={main.categoryPositions}
    entries={main.entries}
    covers={main.covers}
    supportsMinimization={main.supportsMinimization}
    detail={selectedBook ? (
      <ComicDetail
        key={selectedBook.bookID}
        book={selectedBook}
        covers={main.covers}
        cache={main.details}
        directories={main.directories}
        readerCache={main.readerCache}
        progress={main.history.find(entry => entry.book.bookID === selectedBook.bookID)}
        refreshHistory={main.refreshHistory}
      />
    ) : <VStack />}
    profile={<Profile onInteraction={main.dismissNavigation} onSignedIn={main.resumeHomeAfterLogin} />}
    refreshHistory={main.refreshHistory}
    loadCategories={main.loadCategories}
    selectCategory={main.selectCategory}
    loadPage={main.loadPage}
    selectTab={main.selectTab}
    dismissNavigation={main.dismissNavigation}
    openLoginForHome={main.openLoginForHome}
    openBook={main.openBook}
    closeBook={main.closeBook}
    exit={main.exit}
    minimize={main.minimize}
  />
}
