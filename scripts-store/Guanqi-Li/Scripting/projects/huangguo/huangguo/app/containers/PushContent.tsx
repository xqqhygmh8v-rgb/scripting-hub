// App container: renders the pushed page for a Push value.

import { Text } from "scripting"
import type { Push } from "../../domain/navigation"
import { DetailPage } from "./DetailPage"
import { GenericListPage, TopicDetailPage } from "./ListPages"

export function PushContent({ push }: { push: Push | null }) {
  if (!push) return <Text>加载中…</Text>
  if (push.type === "detail") {
    return <DetailPage key={push.item.id} initial={push.item} />
  }
  if (push.type === "topic") {
    return <TopicDetailPage key={push.path} title={push.title} path={push.path} />
  }
  return <GenericListPage
    key={push.path}
    title={push.title}
    path={push.path}
    panel={push.panel}
    tagPath={push.tagPath}
  />
}
