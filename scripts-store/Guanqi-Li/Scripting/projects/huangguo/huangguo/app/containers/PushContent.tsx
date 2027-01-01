// App container: renders the pushed page for a Push value.
// onExit 是根层的关闭整个脚本，一路透传到最深的详情页。

import { Text } from "scripting"
import type { Push } from "../../domain/navigation"
import { DetailPage } from "./DetailPage"
import { GenericListPage, TopicDetailPage } from "./ListPages"

export function PushContent({ push, onExit }: {
  push: Push | null; onExit: () => void
}) {
  if (!push) return <Text>加载中…</Text>
  if (push.type === "detail") {
    return <DetailPage key={push.item.id} initial={push.item} onExit={onExit} />
  }
  if (push.type === "topic") {
    return <TopicDetailPage key={push.path} title={push.title}
      path={push.path} onExit={onExit} />
  }
  return <GenericListPage
    key={push.path}
    title={push.title}
    path={push.path}
    panel={push.panel}
    tagPath={push.tagPath}
    onExit={onExit}
  />
}
