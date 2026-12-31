// UI only: renders a cover and asks the injected ImageLoader
// contract for bytes when it becomes visible. Queueing, decrypting,
// and caching all live behind that contract in services/.

import {
  Button, Image, ProgressView, Rectangle, Text, VStack, ZStack,
  useEffect, useMemo, useObservable, useRef,
} from "scripting"
import type { ImageLoader, LoadedImage } from "../../domain/types"

function ImagePlaceholder({ height, failed }: { height: number; failed?: boolean }) {
  return <ZStack frame={{ maxWidth: "infinity", height, alignment: "center" }}
    clipShape={{ type: "rect", cornerRadius: 8 }}>
    <Rectangle fill="rgba(244,63,110,0.08)"
      frame={{ maxWidth: "infinity", height, alignment: "center" }} />
    <VStack spacing={4}>
      {failed
        ? <Image systemName="photo" foregroundStyle="secondaryLabel" font="title3" />
        : <ProgressView />}
      <Text font={10} foregroundStyle="secondaryLabel">
        {failed ? "加载失败，点按重试" : "加载中"}
      </Text>
    </VStack>
  </ZStack>
}

export function RemoteImage({ url, height, fill, loader }: {
  url: string; height: number; fill?: boolean; loader: ImageLoader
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
  if (!url) return <ImagePlaceholder height={height} failed />
  if (!image.value && failed.value) {
    return <Button buttonStyle="plain" action={() => {
      failed.setValue(false)
      started.current = false
      startLoad()
    }}>
      <ImagePlaceholder height={height} failed />
    </Button>
  }
  if (!image.value) return <ZStack onScrollVisibilityChange={{
      threshold: 0.1,
      onChanged: (visible: boolean) => { if (visible) { loader.boost(url); startLoad() } },
    }}>
    <ImagePlaceholder height={height} />
  </ZStack>
  return image.value.image
    ? <Image image={image.value.image} resizable
        scaleToFill={fill} scaleToFit={!fill}
        frame={{ maxWidth: "infinity", height, alignment: "center" }}
        clipShape={{ type: "rect", cornerRadius: 8 }} />
    : <Image key={image.value.path} filePath={image.value.path} resizable
        scaleToFill={fill} scaleToFit={!fill}
        frame={{ maxWidth: "infinity", height, alignment: "center" }}
        clipShape={{ type: "rect", cornerRadius: 8 }} />
}
