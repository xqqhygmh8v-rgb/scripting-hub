// UI only: loading / error / empty placeholder.

import { Button, Image, ProgressView, Text, VStack } from "scripting"
import { ACCENT } from "../../design"

export function StateView({ loading, error, empty, onRetry }: {
  loading?: boolean
  error?: string
  empty?: string
  onRetry?: () => void
}) {
  return <VStack spacing={10} alignment="center"
    frame={{ maxWidth: "infinity", minHeight: 180, alignment: "center" }}
    padding={{ horizontal: 24, vertical: 24 }}>
    {loading
      ? <ProgressView />
      : <Image systemName={error ? "exclamationmark.triangle" : "rectangle.stack.badge.play"}
          font="largeTitle" foregroundStyle={error ? "systemRed" : "tertiaryLabel"} />}
    <Text font="headline" multilineTextAlignment="center">
      {loading ? "正在加载" : error ? "加载失败" : empty || "没有内容"}
    </Text>
    {error
      ? <Text font="footnote" foregroundStyle="secondaryLabel"
          multilineTextAlignment="center">{error}</Text>
      : null}
    {onRetry && !loading
      ? <Button title="重试" action={onRetry} buttonStyle="borderedProminent"
          tint={ACCENT} />
      : null}
  </VStack>
}

