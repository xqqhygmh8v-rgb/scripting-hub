// UI only: pagination footer (loading / retry / end).

import { Button, HStack, ProgressView, Text } from "scripting"

export function LoadMoreFooter({ loading, error, hasMore, onRetry, onVisible }: {
  loading: boolean
  error: string
  hasMore: boolean
  onRetry: () => void
  onVisible: () => void
}) {
  if (error) {
    return <Button buttonStyle="plain" action={onRetry}>
      <Text font="footnote" foregroundStyle="systemRed" padding={14}
        frame={{ maxWidth: "infinity", alignment: "center" }}>
        加载失败，点按重试
      </Text>
    </Button>
  }
  if (!hasMore) {
    return <Text font="footnote" foregroundStyle="secondaryLabel" padding={14}
      frame={{ maxWidth: "infinity", alignment: "center" }}>已经到底了</Text>
  }
  return <HStack spacing={8} padding={14}
    frame={{ maxWidth: "infinity", alignment: "center" }}
    onScrollVisibilityChange={{
      threshold: 0.1,
      onChanged: (visible: boolean) => { if (visible) onVisible() },
    }}>
    <ProgressView />
    <Text font="footnote" foregroundStyle="secondaryLabel">
      {loading ? "正在加载更多…" : "加载更多"}
    </Text>
  </HStack>
}

