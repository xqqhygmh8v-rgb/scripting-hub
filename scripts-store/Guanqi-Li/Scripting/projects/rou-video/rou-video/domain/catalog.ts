// Domain layer: fixed catalog constants （分类 / 排序 / 状态选项）.

export const TAXONOMY = ["自拍流出", "國產AV", "探花", "日本", "麻豆傳媒", "OnlyFans"]
export const VIDEO_SORTS = [
  { value: "createdAt", label: "最新发布" },
  { value: "viewCount", label: "最多观看" },
  { value: "likeCount", label: "最多喜欢" },
]
export const SERIES_SORTS = [
  { value: "updated", label: "最新更新" },
  { value: "hot", label: "最多观看" },
  { value: "likes", label: "最多喜欢" },
  { value: "most", label: "集数最多" },
]
export const SERIES_STATUS = [
  { value: "all", label: "全部状态" },
  { value: "ongoing", label: "连载中" },
  { value: "completed", label: "已完结" },
  { value: "fresh", label: "本周更新" },
]

export const SEARCH_FILTERS = [
  { value: "", label: "全部" },
  { value: "國產AV", label: "国产AV" },
  { value: "探花", label: "探花" },
  { value: "自拍流出", label: "自拍流出" },
  { value: "OnlyFans", label: "OnlyFans" },
  { value: "日本", label: "日本" },
  { value: "麻豆傳媒", label: "麻豆传媒" },
]
export const SEARCH_SORTS = [
  { value: "", label: "相关度" },
  { value: "createdAt:desc", label: "最新发布" },
  { value: "viewCount:desc", label: "最多播放" },
  { value: "likeCount:desc", label: "最多喜欢" },
]
