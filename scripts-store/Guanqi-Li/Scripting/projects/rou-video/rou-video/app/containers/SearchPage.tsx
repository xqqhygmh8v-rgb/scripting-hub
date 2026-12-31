// App container （调度）: search page state — keyword/submit, type
// tab, filter, sort, result counts and the hot/weekly home data.

import {
  HStack, Picker, Spacer, Text, VStack, useEffect, useObservable, useRef,
} from "scripting"
import { SEARCH_FILTERS, SEARCH_SORTS } from "../../domain/catalog"
import { errorText } from "../../domain/format"
import { pushForItem } from "../../domain/navigation"
import type { Item } from "../../domain/types"
import { hideKeyboard } from "../../platform/runtime"
import { siteApi } from "../../services/site-api"
import { ChipsRow } from "../../ui/components/ChipsRow"
import { MenuPicker } from "../../ui/components/MenuPicker"
import { SearchView } from "../../ui/pages/SearchView"
import { usePushState } from "../navigation"
import { PagedList } from "./PagedList"
import { PushContent } from "./PushContent"

export function SearchPage({ active }: { active: boolean }) {
  const pushState = usePushState()
  const keyword = useObservable("")
  const submitted = useObservable("")
  const tab = useObservable("video")
  const filter = useObservable("")
  const sort = useObservable("")
  const counts = useObservable({ videos: 0, series: 0 })
  const hot = useObservable<string[]>([])
  const weekly = useObservable<Item[]>([])
  const homeLoading = useObservable(false)
  const homeError = useObservable("")
  const started = useRef(false)

  async function loadHome() {
    if (homeLoading.value) return
    homeLoading.setValue(true)
    homeError.setValue("")
    try {
      const data = await siteApi.searchHome()
      hot.setValue(data.hot)
      weekly.setValue(data.weekly)
    } catch (caught) {
      homeError.setValue(errorText(caught))
    } finally {
      homeLoading.setValue(false)
    }
  }
  useEffect(() => {
    if (active && !started.current) {
      started.current = true
      void loadHome()
    }
  }, [active])

  function submit(word: string) {
    const clean = word.trim()
    if (!clean) return
    hideKeyboard()
    keyword.setValue(clean)
    submitted.setValue(clean)
  }

  const searching = submitted.value.length > 0
  const results = searching
    ? <PagedList
        active
        resetKey={`search-${submitted.value}-${tab.value}-${filter.value}-${sort.value}`}
        cols={tab.value === "series" ? 3 : 2}
        header={<VStack alignment="leading" spacing={7}>
          <VStack padding={{ horizontal: 12 }}>
            <Picker value={tab.value} onChanged={(value: string) => tab.setValue(value)}
                pickerStyle="segmented" title="类型">
              <Text tag="video">{`影片 ${counts.value.videos.toLocaleString()}`}</Text>
              <Text tag="series">{`剧集 ${counts.value.series.toLocaleString()}`}</Text>
            </Picker>
          </VStack>
          <ChipsRow options={SEARCH_FILTERS} value={filter.value}
            onPick={value => filter.setValue(value)} />
          <HStack padding={{ horizontal: 12 }}>
            <Spacer />
            <MenuPicker title="排序" value={sort.value} options={SEARCH_SORTS}
              onPick={value => sort.setValue(value)} />
          </HStack>
        </VStack>}
        fetchPage={async page => {
          const result = await siteApi.searchPage(
            submitted.value, tab.value, filter.value, sort.value, page)
          if (result.counts) counts.setValue(result.counts)
          return result
        }}
        onOpen={item => pushState.onPush(pushForItem(item))} />
    : null

  return <SearchView
    keyword={keyword.value}
    searching={searching}
    hot={hot.value}
    weekly={weekly.value}
    homeLoading={homeLoading.value}
    homeError={homeError.value}
    results={results}
    onKeywordChange={value => keyword.setValue(value)}
    onSubmit={() => submit(keyword.value)}
    onSubmitWord={submit}
    onClear={() => {
      keyword.setValue("")
      submitted.setValue("")
    }}
    onRetryHome={() => void loadHome()}
    onOpen={item => pushState.onPush(pushForItem(item))}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} />} />
}
