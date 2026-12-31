// Legacy UI module (kept at its original path): cover rendering.
// Download queue, decryptor pool, and cache live in
// services/image-loader.ts behind the ImageLoader contract;
// this file only renders and reports visibility/retry intent.

import {
  Button, Image, ProgressView, Rectangle, Text, VStack, ZStack,
  useEffect, useMemo, useObservable, useRef,
} from "scripting"
import type { ImageLoader, LoadedImage } from "./domain/types"

export function ImagePlaceholder({ width, height, failed }: {
  width: number
  height: number
  failed?: boolean
}) {
  return <ZStack frame={{ width, height, alignment: "center" }}
    clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}>
    <Rectangle fill="rgba(120,120,128,0.12)" frame={{ width, height }} />
    <VStack spacing={5} alignment="center">
      {failed
        ? <Image systemName="photo" foregroundStyle="secondaryLabel" font="title3" />
        : <ProgressView />}
      <Text font={10} foregroundStyle="secondaryLabel">
        {failed ? "加载失败，点按重试" : "加载中"}
      </Text>
    </VStack>
  </ZStack>
}

export function RemoteImage({ url, width, height, fit, loader }: {
  url: string
  width: number
  height: number
  fit?: boolean
  loader: ImageLoader
}) {
  const initial = useMemo(() => loader.peek(url), [url])
  const image = useObservable<LoadedImage | null>(initial)
  const failed = useObservable(false)
  const started = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function startLoad() {
    if (started.current || image.value || timer.current) return
    timer.current = setTimeout(() => {
      timer.current = null
      if (started.current) return
      started.current = true
      void loader.load(url).then(loaded => {
        if (loaded) image.setValue(loaded)
        else failed.setValue(true)
      })
    }, 200)
  }

  useEffect(() => {
    const fallback = setTimeout(() => startLoad(), 900)
    return () => clearTimeout(fallback)
  }, [])

  if (!url) return <ImagePlaceholder width={width} height={height} failed />
  if (!image.value && failed.value) {
    return <Button buttonStyle="plain" action={() => {
      failed.setValue(false)
      started.current = false
      startLoad()
    }}>
      <ImagePlaceholder width={width} height={height} failed />
    </Button>
  }
  if (!image.value) {
    return <ZStack frame={{ width, height }}
      onScrollVisibilityChange={{
        threshold: 0.1,
        onChanged: (visible: boolean) => {
          if (visible) {
            loader.boost(url)
            startLoad()
          }
        },
      }}>
      <ImagePlaceholder width={width} height={height} />
    </ZStack>
  }
  return image.value.image
    ? <Image image={image.value.image} resizable
        scaleToFill={!fit} scaleToFit={!!fit}
        frame={{ width, height, alignment: "center" }}
        clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }} />
    : <Image key={image.value.path} filePath={image.value.path} resizable
        scaleToFill={!fit} scaleToFit={!!fit}
        frame={{ width, height, alignment: "center" }}
        clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }} />
}
