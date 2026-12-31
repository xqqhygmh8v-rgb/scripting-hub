import {
  Button, HStack, Image, ProgressView, Text, VStack,
} from "scripting"

export function StateView({ loading, error, empty, onRetry }: {
  loading: boolean; error: string; empty: boolean; onRetry: () => void
}) {
  if (loading && empty) {
    return <VStack spacing={12} padding={32} frame={{ maxWidth: "infinity" }}>
      <ProgressView />
      <Text foregroundStyle="secondaryLabel">正在加载…</Text>
    </VStack>
  }
  if (error && empty) {
    return <VStack spacing={12} padding={32} frame={{ maxWidth: "infinity" }}>
      <Image systemName="wifi.exclamationmark" font="largeTitle" foregroundStyle="secondaryLabel" />
      <Text foregroundStyle="secondaryLabel">{error}</Text>
      <Button title="重试" buttonStyle="bordered" action={onRetry} />
    </VStack>
  }
  if (empty) {
    return <VStack spacing={12} padding={32} frame={{ maxWidth: "infinity" }}>
      <Image systemName="tray" font="largeTitle" foregroundStyle="secondaryLabel" />
      <Text foregroundStyle="secondaryLabel">这里暂时没有内容</Text>
    </VStack>
  }
  return null
}

export function LoadMore({ loading, hasMore, onLoad }: {
  loading: boolean; hasMore: boolean; onLoad: () => void
}) {
  if (!hasMore) return <Text font="footnote" foregroundStyle="secondaryLabel"
    padding={{ vertical: 12 }}>已经到底了</Text>
  return <HStack spacing={8} padding={{ vertical: 12 }}
    onAppear={() => { if (!loading) onLoad() }}>
    <ProgressView />
    <Text font="footnote" foregroundStyle="secondaryLabel">正在加载下一页…</Text>
  </HStack>
}
