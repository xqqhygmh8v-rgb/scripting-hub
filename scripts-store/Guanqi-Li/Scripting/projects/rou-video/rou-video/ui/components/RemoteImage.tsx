// UI layer: cover image rendering (fetched directly each time,
// nothing cached locally). Retry state is purely visual.

import {
  Button, Image, ProgressView, Rectangle, Text, VStack, ZStack,
  useObservable,
} from "scripting"

// ---------- 图片：每次直接拉取，不保存本地 ----------
export function ImagePlaceholder({ width, height, failed }: {
  width: number; height: number; failed?: boolean
}) {
  return <ZStack frame={{ width, height, alignment: "center" }}
    clipShape={{ type: "rect", cornerRadius: 8 }}>
    <Rectangle fill="rgba(120,120,128,0.12)" frame={{ width, height }} />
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

export function RemoteImage({ url, width, height }: { url: string; width: number; height: number }) {
  const failed = useObservable(false)
  const attempt = useObservable(0)
  if (!url || failed.value) {
    return <Button buttonStyle="plain" action={() => {
      failed.setValue(false)
      attempt.setValue(attempt.value + 1)
    }}>
      <ImagePlaceholder width={width} height={height} failed />
    </Button>
  }
  return <Image key={`${url}#${attempt.value}`} imageUrl={url} resizable scaleToFill
    frame={{ width, height, alignment: "center" }}
    clipShape={{ type: "rect", cornerRadius: 8 }}
    placeholder={<ImagePlaceholder width={width} height={height} />}
    onError={() => failed.setValue(true)} />
}
