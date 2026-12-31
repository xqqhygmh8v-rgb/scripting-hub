import { Navigation, NavigationStack } from "scripting"
import { JMPersonalApp, JMComicRows } from "../jm-personal-app"
import { jmAdapter, jmAuth } from "../services/jm-adapter"
import { cacheOnlineImage } from "../services/image-cache"
import { ComicReaderView } from "../features/reader/comic-reader-view"
import { OnlineComicDetailView } from "../online-comic-detail-view"
import { buildOnlineReaderProgressKey, getOnlineChapterProgress, getOnlineChapterProgressLabel, pushOnlineReadingHistory } from "../online-storage"
import { getOnlineContinueChapter } from "../online-progress"
import { normalizeOnlineThumbUrl } from "../pica-request"
import { formatRelativeTime } from "../comic-ui-utils"
import { useRelatedSearch } from "./use-related-search"
import { RelatedListView } from "../ui/RelatedListView"
import type { OnlineComic } from "../types"

// Composition root / scheduling: owns the adapter, opens detail pages and
// injects every service the detail container needs as props. Pages render,
// controllers schedule, services do I/O.
async function openComic(comic: OnlineComic, onUpdate: () => void): Promise<void> {
  await Navigation.present({ element: <NavigationStack><JMDetail comicId={comic.id} onUpdate={onUpdate} /></NavigationStack> })
}

function RelatedSearch(props: { keyword: string; onUpdate: () => void }) {
  const { comics, busy, error } = useRelatedSearch(jmAdapter, jmAuth, props.keyword)
  return <RelatedListView title={props.keyword} comics={comics.value} busy={busy.value} error={error.value}
    onOpen={comic => { openComic(comic, props.onUpdate).catch(() => {}) }} />
}

function JMDetail(props: { comicId: string; onUpdate: () => void }) {
  return <OnlineComicDetailView auth={jmAuth} adapter={jmAdapter} comicId={props.comicId}
    onCollectionUpdate={props.onUpdate} dialog={Dialog}
    normalizeOnlineThumbUrl={normalizeOnlineThumbUrl} cacheOnlineImage={cacheOnlineImage}
    buildOnlineReaderProgressKey={buildOnlineReaderProgressKey} getOnlineChapterProgress={getOnlineChapterProgress}
    getOnlineChapterProgressLabel={getOnlineChapterProgressLabel} pushOnlineReadingHistory={pushOnlineReadingHistory}
    getContinueChapter={(sourceId, comicId, chapters) => getOnlineContinueChapter(sourceId, comicId, chapters, { getOnlineChapterProgress })}
    getOnlineComicBlockedKeywordHits={() => []} filterComic={() => false} formatRelativeTime={formatRelativeTime}
    presentReaderFullScreen={async element => { await Navigation.present({ element, modalPresentationStyle: "fullScreen" }) }}
    renderReaderView={readerProps => <ComicReaderView {...readerProps} />}
    renderSearchResultsView={searchProps => <RelatedSearch keyword={searchProps.keyword} onUpdate={props.onUpdate} />}
    renderRecommendationList={comics => <JMComicRows comics={comics} onOpen={comic => { openComic(comic, props.onUpdate).catch(() => {}) }} />}
    renderCollectionView={collection => <RelatedListView title={collection.title} comics={collection.comics}
      onOpen={comic => { openComic(comic, props.onUpdate).catch(() => {}) }} />}
  />
}

export function App() {
  return <JMPersonalApp adapter={jmAdapter} onOpen={openComic} />
}
