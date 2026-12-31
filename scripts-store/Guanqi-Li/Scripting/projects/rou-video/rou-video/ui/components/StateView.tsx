// UI layer: loading / error / empty placeholder.

import { Button, ProgressView, Text, VStack } from "scripting"

export function StateView({ loading, error, empty, onRetry }: {
  loading: boolean; error: string; empty: boolean; onRetry: () => void
}) {
  if (loading && empty) {
    return <VStack spacing={10} padding={32} frame={{ maxWidth: "infinity" }}>
      <ProgressView />
      <Text font="footnote" foregroundStyle="secondaryLabel">加载中…</Text>
    </VStack>
  }
  if (error && empty) {
    return <VStack spacing={10} padding={32} frame={{ maxWidth: "infinity" }}>
      <Text font="footnote" foregroundStyle="secondaryLabel">{error}</Text>
      <Button title="重试" action={onRetry} />
    </VStack>
  }
  if (!loading && empty) {
    return <Text font="footnote" foregroundStyle="secondaryLabel"
      padding={32} frame={{ maxWidth: "infinity", alignment: "center" }}>
      没有内容
    </Text>
  }
  return null
}
