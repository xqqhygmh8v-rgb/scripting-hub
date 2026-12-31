// App containers （调度）: video / category / series list pages.
// Filter/sort state and fetch wiring live here; header controls and
// the list itself are UI components, data comes from site-api.

import { HStack, Spacer, Text, VStack, useObservable } from "scripting"
import {
  SERIES_SORTS, SERIES_STATUS, TAXONOMY, VIDEO_SORTS,
} from "../../domain/catalog"
import { pushForItem } from "../../domain/navigation"
import { toSimplified } from "../../domain/text"
import { siteApi } from "../../services/site-api"
import { ChipsRow } from "../../ui/components/ChipsRow"
import { MenuPicker } from "../../ui/components/MenuPicker"
import { ListShellView } from "../../ui/pages/ListShellView"
import { BG } from "../../ui/theme"
import { usePushState } from "../navigation"
import { PagedList } from "./PagedList"
import { PushContent } from "./PushContent"

/** 视频库 / 最新视频：分类 chip + 排序，chip 在本页切换来源。 */
export function VideoListPage({ initialOrder, title, active = true, embedded = false }: {
  initialOrder: string; title: string; active?: boolean; embedded?: boolean
}) {
  const pushState = usePushState()
  const chip = useObservable("")
  const order = useObservable(initialOrder || "createdAt")
  const header = <VStack alignment="leading" spacing={7}>
    <ChipsRow
      options={[{ value: "", label: "全部" },
        ...TAXONOMY.map(tag => ({ value: tag, label: toSimplified(tag) }))]}
      value={chip.value} onPick={value => chip.setValue(value)} />
    {/* 排序靠右（Spacer 撑到右边，左右留白 12）。v1.5.0 用 frame
        alignment trailing 真机结果靠左，改回 Spacer 结构；同时保留让它
        能点的不可见修复：整行显式高度、垫底色、抬层、整行可命中。
        真机上只有这一行点不到、点击漏进下面视频详情。 */}
    <HStack padding={{ horizontal: 12 }} background={BG} zIndex={1}
        frame={{ height: 32 }}
        contentShape={{ kind: "interaction", shape: { type: "rect", cornerRadius: 8 } }}>
      <Spacer />
      <MenuPicker title="排序" value={order.value} options={VIDEO_SORTS}
        onPick={value => order.setValue(value)} />
    </HStack>
  </VStack>
  const list = <PagedList
    active={active}
    resetKey={`video-${chip.value}-${order.value}`}
    cols={2}
    header={header}
    fetchPage={page => siteApi.videoPage(chip.value, order.value, page)}
    onOpen={item => pushState.onPush(pushForItem(item))} />
  return <ListShellView title={title} embedded={embedded}
      pushPresented={pushState.pushPresented}
      onPushPresentedChange={pushState.onPushPresentedChange}
      pushContent={<PushContent push={pushState.push} />}>
    {list}
  </ListShellView>
}

/** 分类列表：主分类 chip + 片商/子标签 chip + 排序。 */
export function CategoryListPage({ initialTag, initialOrder = "createdAt" }: {
  initialTag: string; initialOrder?: string
}) {
  const pushState = usePushState()
  const tag = useObservable(initialTag)
  const order = useObservable(initialOrder)
  const siblings = useObservable<{ id: string; count: string }[]>([])
  const header = <VStack alignment="leading" spacing={7}>
    <ChipsRow
      options={TAXONOMY.map(entry => ({ value: entry, label: toSimplified(entry) }))}
      value={tag.value} onPick={value => tag.setValue(value)} />
    {siblings.value.length
      ? <ChipsRow
          options={siblings.value.map(entry => ({
            value: entry.id,
            label: toSimplified(entry.id) + (entry.count ? ` ${entry.count}` : ""),
          }))}
          value={tag.value} onPick={value => tag.setValue(value)} />
      : null}
    <HStack padding={{ horizontal: 12 }}>
      <Text font="footnote" foregroundStyle="secondaryLabel">
        {toSimplified(tag.value)}
      </Text>
      <Spacer />
      <MenuPicker title="排序" value={order.value} options={VIDEO_SORTS}
        onPick={value => order.setValue(value)} />
    </HStack>
  </VStack>
  const list = <PagedList
    active
    resetKey={`cat-${tag.value}-${order.value}`}
    cols={2}
    header={header}
    fetchPage={async page => {
      const result = await siteApi.categoryPage(tag.value, order.value, page)
      if (result.siblings.length) siblings.setValue(result.siblings)
      return result
    }}
    onOpen={item => pushState.onPush(pushForItem(item))} />
  return <ListShellView title={toSimplified(initialTag)}
      pushPresented={pushState.pushPresented}
      onPushPresentedChange={pushState.onPushPresentedChange}
      pushContent={<PushContent push={pushState.push} />}>
    {list}
  </ListShellView>
}

/** 剧集库 / AI短剧 / 最新剧集：标签 chip + 状态 + 排序。 */
export function SeriesListPage({ initialTag, fresh, title, active = true, embedded = false }: {
  initialTag: string; fresh: boolean; title: string
  active?: boolean; embedded?: boolean
}) {
  const pushState = usePushState()
  const tag = useObservable(initialTag)
  const status = useObservable(fresh ? "fresh" : "all")
  const sort = useObservable("updated")
  const tags = useObservable<{ id: string; count: string }[]>([
    { id: "AI短劇", count: "" }, { id: "現代", count: "" }, { id: "都市", count: "" },
    { id: "熟女", count: "" }, { id: "大男主", count: "" }, { id: "亂倫", count: "" },
    { id: "後宮", count: "" }, { id: "綠帽", count: "" },
  ])
  const header = <VStack alignment="leading" spacing={7}>
    <ChipsRow
      options={[{ value: "", label: "全部" },
        ...tags.value.map(entry => ({
          value: entry.id,
          label: toSimplified(entry.id) + (entry.count ? ` ${entry.count}` : ""),
        }))]}
      value={tag.value} onPick={value => tag.setValue(value)} />
    <HStack spacing={0} padding={{ horizontal: 12 }}>
      <Spacer />
      <MenuPicker title="排序" value={sort.value} options={SERIES_SORTS}
        onPick={value => sort.setValue(value)} />
      <MenuPicker title="状态" value={status.value} options={SERIES_STATUS}
        onPick={value => status.setValue(value)} />
    </HStack>
  </VStack>
  const list = <PagedList
    active={active}
    resetKey={`series-${tag.value}-${status.value}-${sort.value}`}
    cols={3}
    header={header}
    fetchPage={async page => {
      const result = await siteApi.seriesPage(
        tag.value, status.value, sort.value, page)
      if (result.tags.length) tags.setValue(result.tags)
      return result
    }}
    onOpen={item => pushState.onPush(pushForItem(item))} />
  return <ListShellView title={title} embedded={embedded}
      pushPresented={pushState.pushPresented}
      onPushPresentedChange={pushState.onPushPresentedChange}
      pushContent={<PushContent push={pushState.push} />}>
    {list}
  </ListShellView>
}
