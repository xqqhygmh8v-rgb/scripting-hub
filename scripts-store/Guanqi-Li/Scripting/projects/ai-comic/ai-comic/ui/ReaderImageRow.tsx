// UI layer: one reader image row. Image state arrives through the
// getImageState/observeImage contracts supplied by the app layer;
// this component never touches the cache or download queue directly.

import { Button, Image, ProgressView, Text, ZStack, useEffect, useObservable, useRef } from "scripting"
import type { ReaderPage } from "../domain/types"

export type ReaderImageState = {
  image: UIImage | null
  failed: boolean
  ratio: number | undefined
  expectedRatio: number | undefined
}

export type ReaderImageRowProps = {
  page: ReaderPage
  width: number
  placeholderHeight: number
  previousURL?: string
  nextURL?: string
  showControls: () => void
  updateRow: (id: string, update: () => void) => void
  getImageState: (page: ReaderPage, previousURL?: string, nextURL?: string) => ReaderImageState
  observeImage: (url: string, update: () => void) => () => void
  retryImage: (url: string) => void
}

export function ReaderImageRow({
  page, width, placeholderHeight, previousURL, nextURL,
  showControls, updateRow, getImageState, observeImage, retryImage,
}: ReaderImageRowProps) {
  const update = useObservable(0)
  void update.value
  const state = getImageState(page, previousURL, nextURL)
  const loaded = state.image
  const failed = state.failed
  useEffect(() => {
    let mounted = true
    const invalidate = () => { if (mounted) update.setValue(update.value + 1) }
    const stop = observeImage(page.url, () => updateRow(page.id, invalidate))
    const current = getImageState(page, previousURL, nextURL)
    if (current.image !== loaded || current.failed !== failed) {
      updateRow(page.id, invalidate)
    }
    return () => {
      mounted = false
      stop()
    }
  }, [page.url])

  const expected = useRef(state.expectedRatio)
  const ratio = state.ratio || expected.current
  const height = ratio ? width * ratio : placeholderHeight
  return (
    <ZStack frame={{ width, height }} contentShape="rect" onTapGesture={loaded ? undefined : showControls}>
      {loaded ? (
        <Image image={loaded} resizable frame={{ width, height }}
          contentShape="rect" onTapGesture={showControls} />
      ) : failed
        ? <Button title={`重试第 ${page.number} 张`} action={() => retryImage(page.url)} />
        : !page.url ? <Text foregroundStyle="white">第 {page.number} 张图片地址无效</Text>
        : <ProgressView tint="white" />}
    </ZStack>
  )
}
