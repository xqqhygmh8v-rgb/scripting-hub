// App containers: paged card lists, option lists, generic list,
// topic detail, and topics list. State lives in app controllers;
// views only render.

import { useObservable } from "scripting"
import { pagePath } from "../../domain/format"
import type { ListOption } from "../../domain/navigation"
import type { TopicItem, VideoItem } from "../../domain/types"
import { dramaApi } from "../../services/drama-api"
import { imageLoader } from "../../services/image-loader"
import { ChipsRow } from "../../ui/components/ChipsRow"
import { GenericListView, TopicDetailView } from "../../ui/pages/ListPageViews"
import { PagedCardsView } from "../../ui/pages/PagedCardsView"
import { TopicsView } from "../../ui/pages/TopicsView"
import { usePagedCards } from "../use-paged-cards"
import { useTopicDetailController } from "../use-topic-detail-controller"
import { usePushState } from "../navigation"
import { PushContent } from "./PushContent"

export function PagedCards(props: {
  active: boolean
  resetKey: string
  header?: unknown
  topInset?: number
  fetchPage: (page: number) => Promise<{ items: VideoItem[]; hasMore: boolean }>
  onOpen: (item: VideoItem) => void
  emptyText?: string
}) {
  const state = usePagedCards<VideoItem>({
    active: props.active,
    resetKey: props.resetKey,
    fetchPage: props.fetchPage,
    keyOf: item => item.id,
  })
  return <PagedCardsView
    {...state}
    header={props.header}
    topInset={props.topInset}
    emptyText={props.emptyText}
    loader={imageLoader}
    onOpen={props.onOpen}
  />
}

export function OptionListPage(props: {
  active: boolean
  options: ListOption[]
  onOpen: (item: VideoItem) => void
  topInset?: number
}) {
  const selected = useObservable(props.options[0]?.value || "")
  const option = props.options.find(item => item.value === selected.value)
    || props.options[0]
  const header = props.options.length > 1
    ? <ChipsRow
        options={props.options.map(item => ({
          value: item.value, label: item.label,
        }))}
        value={selected.value}
        onPick={value => selected.setValue(value)}
      />
    : null
  return <PagedCards
    active={props.active}
    topInset={props.topInset}
    resetKey={option.value}
    header={header}
    fetchPage={page => dramaApi.fetchCardPage(
      option.pathForPage(page), page, option.panel)}
    onOpen={props.onOpen}
  />
}

export function GenericListPage(props: {
  title: string
  path: string
  panel?: string
  tagPath?: boolean
  onExit: () => void
}) {
  const pushState = usePushState()
  return <GenericListView
    title={props.title}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} onExit={props.onExit} />}
    content={<PagedCards
      active
      resetKey={props.path}
      fetchPage={page => dramaApi.fetchCardPage(
        props.tagPath
          ? (page > 1 ? props.path + "page/" + page + "/" : props.path)
          : pagePath(props.path, page),
        page,
        props.panel,
      )}
      onOpen={item => pushState.onPush({ type: "detail", item })}
    />}
  />
}

export function TopicDetailPage(props: {
  title: string; path: string; onExit: () => void
}) {
  const pushState = usePushState()
  const state = useTopicDetailController(props.path)
  return <TopicDetailView
    {...state}
    title={props.title}
    loader={imageLoader}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} onExit={props.onExit} />}
    onOpen={item => pushState.onPush({ type: "detail", item })}
  />
}

export function TopicsPage(props: {
  active: boolean
  onOpenTopic: (item: TopicItem) => void
}) {
  const state = usePagedCards<TopicItem>({
    active: props.active,
    resetKey: "topics",
    fetchPage: page => dramaApi.fetchTopics(page),
    keyOf: item => item.path,
  })
  return <TopicsView
    {...state}
    loader={imageLoader}
    onOpenTopic={props.onOpenTopic}
  />
}
