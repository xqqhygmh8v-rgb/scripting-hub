// UI only: renders a cover and asks the injected ImageLoader
// contract for bytes when it becomes visible. Queueing, decrypting,
// and caching all live behind that contract in services/.

import {
  Button, Image, ProgressView, Rectangle, Text, VStack, ZStack,
  useEffect, useMemo, useObservable, useRef,
} from "scripting"
import type { ImageLoader, LoadedImage } from "../../domain/types"

export function ImagePlaceholder({ height, failed }: {
  height: number; failed?: boolean
}) {
  return <ZStack frame={{ maxWidth: "infinity", height, alignment: "center" }}
    clipShape={{ type: "rect", cornerRadius: 8 }}>
    <Rectangle fill="secondarySystemBackground"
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

/** 懒加载图片：滑到眼前才下，本地有缓存首帧直接显示，显示走 filePath。 */
export function RemoteImage({ url, height, enabled = true, loader }: {
  url: string; height?: number; enabled?: boolean; loader: ImageLoader
}) {
  const initial = useMemo(() => loader.peek(url, height), [url])
  const image = useObservable<LoadedImage | null>(initial)
  const failed = useObservable(false)
  const started = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // 真懒加载：停留在眼前 250ms 才开始下，快速滑过去的不加载。
  function startLoad() {
    if (!enabled || started.current || image.value || timer.current) return
    timer.current = setTimeout(() => {
      timer.current = null
      if (started.current) return
      started.current = true
      void loader.load(url, !height).then(loaded => {
        if (loaded) image.setValue(loaded)
        else failed.setValue(true)
      })
    }, 250)
  }
  function cancelLoad() {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }

  useEffect(() => {
    const fallback = setTimeout(() => startLoad(), 900)
    return () => clearTimeout(fallback)
  }, [])
  if (!image.value && failed.value) {
    return <Button buttonStyle="plain" action={() => {
      failed.setValue(false)
      void loader.load(url, !height).then(loaded => {
        if (loaded) image.setValue(loaded)
        else failed.setValue(true)
      })
    }}>
      <ImagePlaceholder height={height ?? 240} failed />
    </Button>
  }
  if (!image.value) return <ZStack onScrollVisibilityChange={{
      threshold: 0.1,
      onChanged: (visible: boolean) => {
        if (visible) { loader.boost(url); startLoad() } else cancelLoad()
      },
    }}>
    <ImagePlaceholder height={height ?? 240} />
  </ZStack>
  if (height) {
    return image.value.image
      ? <Image image={image.value.image} resizable scaleToFit
          frame={{ maxWidth: "infinity", height, alignment: "center" }}
          clipShape={{ type: "rect", cornerRadius: 8 }} />
      : <Image key={image.value.path} filePath={image.value.path} resizable scaleToFit
          frame={{ maxWidth: "infinity", height, alignment: "center" }}
          clipShape={{ type: "rect", cornerRadius: 8 }} />
  }
  const ratio = image.value.height > 0 ? image.value.width / image.value.height : 0.75
  return <Image key={image.value.path} filePath={image.value.path} resizable
    aspectRatio={{ value: ratio, contentMode: "fit" }}
    frame={{ maxWidth: "infinity" }} />
}
