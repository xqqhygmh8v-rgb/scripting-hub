// ui/ComicsView.tsx — UI 层：漫画页，按网站 /comics 来。
// 普通/BL·GL/成人大页签（系统原生分段）+「详细筛选」折叠区（星期/类型/状态/平台四组胶囊）
// + 总数与最新/热门切换 + 三列封面网格无限滚动。

import {
  Button,
  HStack,
  Image,
  Picker,
  ProgressView,
  ScrollView,
  Spacer,
  Text,
  VStack,
  useState,
} from "scripting"
import { DEFAULT_PARAMS, useComicFeed } from "../app/use-comic-feed"
import { ROOT_TOP_INSET, RootShell } from "./chrome"
import { ComicGrid } from "./ComicGrid"
import { FilterChips } from "./FilterChips"

const CATEGORIES = [
  { value: "", label: "普通" },
  { value: "BL·GL", label: "⑲ BL·GL" },
  { value: "성인", label: "⑲ 成人" },
]

const WEEKDAYS = [
  { value: "", label: "全部" },
  { value: "월", label: "周一" },
  { value: "화", label: "周二" },
  { value: "수", label: "周三" },
  { value: "목", label: "周四" },
  { value: "금", label: "周五" },
  { value: "토", label: "周六" },
  { value: "일", label: "周日" },
]

const STATUSES = [
  { value: "", label: "全部" },
  { value: "연재중", label: "连载中" },
  { value: "완결", label: "完结" },
]

export function ComicsView() {
  const feed = useComicFeed(DEFAULT_PARAMS)
  const { params } = feed
  const [filterOpen, setFilterOpen] = useState(false)
  const activeFilters = [params.weekday, params.genre, params.status, params.platform].filter(
    Boolean
  ).length

  return (
    <RootShell title="漫画">
    <ScrollView>
      <VStack alignment="leading" spacing={14} padding={{ horizontal: 16, top: ROOT_TOP_INSET, bottom: 78 }}>
        <Picker
          title="分类"
          pickerStyle="segmented"
          value={params.category}
          onChanged={(category: string) =>
            feed.reload({ ...DEFAULT_PARAMS, category, sort: params.sort })
          }
        >
          {CATEGORIES.map((category) => (
            <Text key={category.label} tag={category.value}>
              {category.label}
            </Text>
          ))}
        </Picker>

        <Button buttonStyle="plain" action={() => setFilterOpen(!filterOpen)}>
          <HStack spacing={6} contentShape="rect">
            <Image systemName="line.3.horizontal.decrease.circle" />
            <Text font="subheadline" fontWeight="semibold">
              {activeFilters > 0 ? `详细筛选（已选 ${activeFilters}）` : "详细筛选"}
            </Text>
            <Spacer />
            <Image
              systemName={filterOpen ? "chevron.up" : "chevron.down"}
              font="caption"
              foregroundStyle="secondaryLabel"
            />
          </HStack>
        </Button>

        {filterOpen ? (
          <VStack alignment="leading" spacing={16}>
            <FilterChips
              label="星期"
              options={WEEKDAYS}
              value={params.weekday}
              onChange={(weekday) => feed.reload({ ...params, weekday })}
            />
            <FilterChips
              label="类型"
              options={[{ value: "", label: "全部" }, ...feed.filters.genres]}
              value={params.genre}
              onChange={(genre) => feed.reload({ ...params, genre })}
            />
            <FilterChips
              label="连载状态"
              options={STATUSES}
              value={params.status}
              onChange={(status) => feed.reload({ ...params, status })}
            />
            <FilterChips
              label="平台"
              options={[{ value: "", label: "全部" }, ...feed.filters.platforms]}
              value={params.platform}
              onChange={(platform) => feed.reload({ ...params, platform })}
            />
          </VStack>
        ) : null}

        <HStack spacing={16}>
          <Text font="caption" foregroundStyle="secondaryLabel">
            {feed.total > 0 ? `共 ${feed.total.toLocaleString()} 部作品` : " "}
          </Text>
          <Spacer />
          <Button
            buttonStyle="plain"
            action={() => { if (params.sort !== "") feed.reload({ ...params, sort: "" }) }}
          >
            <Text
              font="subheadline"
              fontWeight={params.sort === "" ? "bold" : "regular"}
              foregroundStyle={params.sort === "" ? "label" : "secondaryLabel"}
            >
              最新
            </Text>
          </Button>
          <Button
            buttonStyle="plain"
            action={() => { if (params.sort !== "popular") feed.reload({ ...params, sort: "popular" }) }}
          >
            <Text
              font="subheadline"
              fontWeight={params.sort === "popular" ? "bold" : "regular"}
              foregroundStyle={params.sort === "popular" ? "label" : "secondaryLabel"}
            >
              热门
            </Text>
          </Button>
        </HStack>

        <ComicGrid comics={feed.comics} onReachEnd={feed.loadMore} />

        {feed.loading ? (
          <HStack spacing={12}>
            <ProgressView progressViewStyle="circular" />
            <Text>加载中…</Text>
          </HStack>
        ) : null}
        {feed.error ? (
          <VStack alignment="leading" spacing={8}>
            <Text>{feed.error}</Text>
            <Button title="重试" action={feed.retry} />
          </VStack>
        ) : null}
        {!feed.loading && !feed.hasMore && feed.comics.length > 0 ? (
          <Text font="caption" foregroundStyle="secondaryLabel">
            已经到底了
          </Text>
        ) : null}
      </VStack>
    </ScrollView>
    </RootShell>
  )
}
