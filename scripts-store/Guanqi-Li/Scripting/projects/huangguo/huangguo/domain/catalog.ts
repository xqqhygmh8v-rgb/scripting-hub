// Static catalog definitions: tabs and list options (pure data).

import { pagePath } from "./format"
import type { ListOption } from "./navigation"

export const TOP_TABS = ["首页", "黄果原创", "精选推荐", "最近上新", "热播短剧", "专题推荐"]

export const BOTTOM_TABS = [
  { title: "首页", icon: "house.fill" },
  { title: "AI短剧", icon: "play.tv.fill" },
  { title: "AI漫剧", icon: "photo.stack.fill" },
  { title: "排行榜", icon: "chart.bar.fill" },
  { title: "搜索", icon: "magnifyingglass" },
]

export const RANK_OPTIONS = [
  { value: "hot", label: "热播榜" },
  { value: "recommend", label: "推荐榜" },
  { value: "potential", label: "飙升榜" },
]

export const SEARCH_SORT_OPTIONS = [
  { value: "", label: "综合" },
  { value: "new", label: "最新" },
  { value: "hot", label: "最热" },
]

export const originalOptions = (): ListOption[] => [
  {
    value: "all", label: "全部原创",
    pathForPage: page => pagePath("/original/", page),
  },
  {
    value: "manju", label: "原创漫剧",
    pathForPage: page => pagePath("/original/manju/", page),
  },
  {
    value: "duanju", label: "原创短剧",
    pathForPage: page => pagePath("/original/duanju/", page),
  },
]

export const singleOption = (value: string, label: string, base: string): ListOption[] => [{
  value, label,
  pathForPage: page => pagePath(base, page),
}]

export const channelOptions = (base: string): ListOption[] => [
  {
    value: "latest", label: "最近更新", panel: "latest",
    pathForPage: page => pagePath(base + "/", page),
  },
  {
    value: "hot", label: "当前热播", panel: "hot",
    pathForPage: page => pagePath(base + "/hot/", page),
  },
  {
    value: "random", label: "精选推荐", panel: "random",
    pathForPage: page => pagePath(base + "/random/", page),
  },
]
