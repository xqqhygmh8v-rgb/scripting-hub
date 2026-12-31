// App container: renders the pushed page for a Push value.

import { Text } from "scripting"
import type { Push } from "../../domain/navigation"
import { SeriesDetailPage, VideoDetailPage } from "./DetailPages"
import { CategoryListPage, SeriesListPage, VideoListPage } from "./ListPages"

export function PushContent({ push }: { push: Push | null }) {
  if (!push) return <Text>加载中…</Text>
  if (push.type === "item") {
    return push.item.kind === "series"
      ? <SeriesDetailPage key={push.item.id} initial={push.item} />
      : <VideoDetailPage key={push.item.id} initial={push.item} />
  }
  if (push.type === "category") {
    return <CategoryListPage key={`${push.tag}-${push.order ?? ""}`}
      initialTag={push.tag} initialOrder={push.order ?? "createdAt"} />
  }
  if (push.type === "seriesList") {
    return <SeriesListPage key={`${push.tag}-${push.fresh}`}
      initialTag={push.tag} fresh={push.fresh} title={push.title} />
  }
  return <VideoListPage key={push.order} initialOrder={push.order} title={push.title} />
}
