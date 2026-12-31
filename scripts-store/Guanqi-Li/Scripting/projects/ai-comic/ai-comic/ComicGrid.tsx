// UI (legacy path): catalog grid + cover rendering. Covers are
// loaded through the domain CoverLoader contract; the queue/cache
// implementation lives in services/cover-cache.

import {
  Button, Image, LazyVGrid, ProgressView, Rectangle, RoundedRectangle, ScrollView, Text, VStack,
  useEffect, useObservable, useRef, useState, type GridItem, type ScrollGeometry,
} from "scripting"
import type { CatalogEntry, Comic, CoverLoader } from "./domain/types"
import { catalogDragGesture } from "./platform/runtime"

export type { CatalogEntry } from "./domain/types"

const columns: GridItem[] = Array.from({ length: 3 }, () => ({
  size: { type: "flexible", min: 0 }, spacing: 10, alignment: "topLeading",
}))

export function ComicCover({ url, covers, width }: { url: string; covers: CoverLoader; width?: number }) {
  const [loaded, setLoaded] = useState<{ url: string; image: UIImage | null } | null>(null)

  useEffect(() => {
    if (!url) return
    let active = true
    const request = covers.watch(url)
    void request.promise.then(image => {
      if (active) setLoaded({ url, image })
    })
    return () => { active = false; request.release() }
  }, [url, covers])

  const cover = loaded?.url === url ? loaded : null
  return (
    <RoundedRectangle
      cornerRadius={7}
      fill="secondarySystemBackground"
      aspectRatio={{ value: 2 / 3, contentMode: "fit" }}
      frame={width === undefined ? undefined : { width, height: width * 1.5 }}
      overlay={cover?.image ? <Image image={cover.image} resizable scaleToFill />
        : !url || cover ? <Image systemName="book.closed" foregroundStyle="tertiaryLabel" /> : undefined}
      clipShape={{ type: "rect", cornerRadius: 7 }}
      accessibilityHidden
    />
  )
}

function ComicCard({ book, covers, openBook }: { book: Comic; covers: CoverLoader; openBook: (book: Comic) => void }) {
  return (
    <Button buttonStyle="plain" action={() => openBook(book)}>
      <VStack alignment="leading" spacing={4} contentShape="rect">
        <ComicCover url={book.coverURL} covers={covers} />
        <Text font="subheadline" fontWeight="semibold" lineLimit={2}>{book.title}</Text>
        {book.author ? <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={2}>{book.author}</Text> : null}
      </VStack>
    </Button>
  )
}

function distanceFromBottom(geometry: ScrollGeometry): number {
  const bottom = Math.max(-geometry.contentInsets.top,
    geometry.contentSize.height - geometry.containerSize.height + geometry.contentInsets.bottom)
  return bottom - geometry.contentOffset.y
}

export function ComicGrid({ entry, covers, loadPage, openBook, initialPosition, savePosition, onInteraction, onLoginRequired }: {
  entry?: CatalogEntry
  covers: CoverLoader
  loadPage: () => void
  openBook: (book: Comic) => void
  initialPosition: string | null
  savePosition: (id: string) => void
  onInteraction: () => void
  onLoginRequired?: () => void
}) {
  const position = useObservable<string | null>(initialPosition)
  const scroll = useRef({ moved: false, requested: false, footerVisible: false, distance: Infinity })
  const data = entry?.data
  const hasMore = data !== undefined && data.page < data.totalPage

  useEffect(() => {
    const record = (id: string | null) => { if (id !== null) savePosition(id) }
    position.subscribe(record)
    return () => position.unsubscribe(record)
  }, [savePosition])

  function loadIfAtBottom(atBottom: boolean) {
    if (!atBottom || !hasMore || entry?.loading || entry?.error || !scroll.current.moved || scroll.current.requested) return
    scroll.current.requested = true
    loadPage()
  }

  function checkDrag({ translation }: { translation: { width: number; height: number } }) {
    if (-translation.height <= Math.max(3, Math.abs(translation.width))) return
    scroll.current.moved = true
    loadIfAtBottom(scroll.current.footerVisible || scroll.current.distance <= 3)
  }

  return (
    <ScrollView
      scrollPosition={{ value: position, anchor: "top" }}
      scrollBounceBehavior="always"
      simultaneousGesture={hasMore ? catalogDragGesture(checkDrag) : undefined}
      onScrollPhaseChange={(previous: any, next: any, { geometry }: any) => {
        const state = scroll.current
        state.distance = distanceFromBottom(geometry)
        if (next === "tracking" || (next === "interacting" && previous !== "tracking") || next === "animating") {
          state.moved = false
          state.requested = false
        }
        if (next === "interacting") {
          state.moved = true
          onInteraction()
        }
        loadIfAtBottom(state.distance <= 3)
        // The footer notification can arrive after the scroll phase has already become idle.
      }}
      onScrollGeometryChange={{
        of: "geometry",
        onChanged: (_: any, geometry: any) => {
          scroll.current.distance = distanceFromBottom(geometry)
          loadIfAtBottom(scroll.current.distance <= 3)
        },
      }}
    >
      <VStack spacing={0}>
        <VStack spacing={14} padding={{ horizontal: 16, top: 12, bottom: 72 }}>
          {data?.books.length ? (
            <LazyVGrid columns={columns} spacing={14} scrollTargetLayout>
              {data.books.map(book => (
                <VStack key={String(book.bookID)} spacing={0}>
                  <ComicCard book={book} covers={covers} openBook={openBook} />
                </VStack>
              ))}
            </LazyVGrid>
          ) : data ? <Text>暂无漫画</Text> : null}
          {entry?.loading ? <ProgressView /> : null}
          {entry?.error ? (
            <VStack spacing={6}>
              <Text>漫画加载失败。{entry.error}</Text>
              {entry.needsLogin && onLoginRequired ? <Button title="去登录" action={onLoginRequired} /> :
              <Button title="重试" action={() => { onInteraction(); loadPage() }} />}
            </VStack>
          ) : null}
        </VStack>
        <Rectangle
          fill="clear"
          frame={{ height: 4 }}
          allowsHitTesting={false}
          accessibilityHidden
          onScrollVisibilityChange={{
            threshold: 0.75,
            onChanged: (visible: boolean) => {
              scroll.current.footerVisible = visible
              loadIfAtBottom(visible)
            },
          }}
        />
      </VStack>
    </ScrollView>
  )
}
