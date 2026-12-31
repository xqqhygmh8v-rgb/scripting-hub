// App containers: home sections, rank, home top tabs, channel
// tabs, and search. State lives in app controllers; views render.

import {
  channelOptions, originalOptions, singleOption,
} from "../../domain/catalog"
import type { Push } from "../../domain/navigation"
import type { VideoItem } from "../../domain/types"
import { dramaApi } from "../../services/drama-api"
import { imageLoader } from "../../services/image-loader"
import { HomeSectionsView } from "../../ui/pages/HomeSectionsView"
import { HomeTabView } from "../../ui/pages/HomeTabView"
import { RankView } from "../../ui/pages/RankView"
import { SearchHeader, SearchView } from "../../ui/pages/SearchView"
import { useHomeController } from "../use-home-controller"
import { useHomeTabController } from "../use-home-tab-controller"
import { useRankController } from "../use-rank-controller"
import { useSearchController } from "../use-search-controller"
import { OptionListPage, PagedCards, TopicsPage } from "./ListPages"

export function HomeSections(props: {
  active: boolean
  onSelectTop: (index: number) => void
  onOpen: (item: VideoItem) => void
  onPush: (push: Push) => void
}) {
  const state = useHomeController(props.active)
  return <HomeSectionsView
    {...state}
    loader={imageLoader}
    onSelectTop={props.onSelectTop}
    onOpen={props.onOpen}
    onPush={props.onPush}
  />
}

export function RankPage(props: {
  active: boolean
  withOptions?: boolean
  onOpen: (item: VideoItem) => void
}) {
  const state = useRankController(props.active)
  return <RankView
    {...state}
    withOptions={props.withOptions}
    loader={imageLoader}
    onOpen={props.onOpen}
  />
}

export function HomeTab(props: {
  active: boolean
  onOpen: (item: VideoItem) => void
  onPush: (push: Push) => void
}) {
  const tab = useHomeTabController()
  const { active, onOpen, onPush } = props
  const pages = [
    <HomeSections key="top-0" active={active && tab.selected === 0}
      onSelectTop={tab.select} onOpen={onOpen} onPush={onPush} />,
    <OptionListPage key="top-1" active={active && tab.selected === 1}
      options={originalOptions()} onOpen={onOpen} />,
    <OptionListPage key="top-2" active={active && tab.selected === 2}
      options={singleOption("recommend", "精选推荐", "/recommend/")}
      onOpen={onOpen} />,
    <OptionListPage key="top-3" active={active && tab.selected === 3}
      options={singleOption("newest", "最近上新", "/newest/")}
      onOpen={onOpen} />,
    <RankPage key="top-4" active={active && tab.selected === 4}
      onOpen={onOpen} />,
    <TopicsPage key="top-5" active={active && tab.selected === 5}
      onOpenTopic={item => onPush({
        type: "topic", title: item.title, path: item.path,
      })} />,
  ]
  return <HomeTabView
    selected={tab.selected}
    visibleId={tab.visibleId}
    barId={tab.barId}
    pages={pages}
    onSelect={tab.select}
    onBarScroll={tab.onBarScroll}
    onPageScroll={tab.onPageScroll}
    onVisiblePages={tab.onVisiblePages}
  />
}

export function ChannelTab(props: {
  active: boolean
  base: string
  onOpen: (item: VideoItem) => void
}) {
  return <OptionListPage
    active={props.active}
    options={channelOptions(props.base)}
    onOpen={props.onOpen}
    topInset={58}
  />
}

export function SearchTab(props: {
  active: boolean
  onOpen: (item: VideoItem) => void
}) {
  const search = useSearchController(props.active)
  const header = <SearchHeader
    query={search.query}
    submitted={search.submitted}
    sort={search.sort}
    onQueryChange={search.onQueryChange}
    onSubmit={search.onSubmit}
    onClear={search.onClear}
    onPickSort={search.onPickSort}
  />
  const keyword = search.submitted
  const sortValue = search.sort
  const results = <PagedCards
    active={props.active}
    topInset={58}
    resetKey={keyword + "|" + sortValue}
    header={header}
    emptyText="未找到相关结果，换个关键词再试一次"
    fetchPage={page => dramaApi.fetchCardPage(
      "/search/video/" + encodeURIComponent(keyword) + "/" +
        (page > 1 ? page + "/" : "") +
        (sortValue ? "?sort=" + sortValue : ""),
      page,
    )}
    onOpen={props.onOpen}
  />
  return <SearchView
    submitted={search.submitted}
    hotTags={search.hotTags}
    header={header}
    results={results}
    onPickHotTag={search.onPickHotTag}
  />
}
