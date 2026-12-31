import { Button, Text } from "scripting"

export function LoadMoreFooter({ loading, error, hasMore, showEnded,
  onLoadMore, onVisible }: {
  loading: boolean
  error: string
  hasMore: boolean
  showEnded: boolean
  onLoadMore: () => void
  onVisible: () => void
}) {
  if (hasMore) {
    return <Button buttonStyle="plain" action={onLoadMore}>
      <Text font="footnote" foregroundStyle="secondaryLabel" padding={10}
        frame={{ maxWidth: "infinity", alignment: "center" }}
        onScrollVisibilityChange={{
          threshold: 0.1,
          onChanged: (visible: boolean) => { if (visible) onVisible() },
        }}>
        {loading ? "加载中…" : error ? "加载失败，点按重试" : "加载更多"}
      </Text>
    </Button>
  }
  if (showEnded) {
    return <Text font="footnote" foregroundStyle="secondaryLabel" padding={10}
      frame={{ maxWidth: "infinity", alignment: "center" }}>
      已经到底了
    </Text>
  }
  return null
}
