// UI only: home sections rendering (tags, sections, topics).

import {
  Button, HStack, Image, LazyHStack, LazyVStack, ScrollView,
  Spacer, Text, VStack,
} from "scripting"
import { PAGE_PADDING, Pill } from "../../design"
import type { Push } from "../../domain/navigation"
import type { HomeData, ImageLoader, VideoItem } from "../../domain/types"
import { HomeSection, TopicGrid } from "../components/Cards"
import { StateView } from "../components/StateView"

export type HomeSectionsViewProps = {
  data: HomeData | null
  loading: boolean
  error: string
  loader: ImageLoader
  onSelectTop: (index: number) => void
  onOpen: (item: VideoItem) => void
  onPush: (push: Push) => void
  onRefresh: () => Promise<void>
  onRetry: () => void
}

export function HomeSectionsView(props: HomeSectionsViewProps) {
  const { loader, onSelectTop, onOpen, onPush } = props
  return <ScrollView refreshable={props.onRefresh}>
    <LazyVStack alignment="leading" spacing={24}
      padding={{ top: 12, bottom: 36 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}>
      {props.loading && !props.data
        ? <StateView loading />
        : props.error && !props.data
          ? <StateView error={props.error} onRetry={props.onRetry} />
          : props.data
            ? <>
                {props.data.tags.length
                  ? <VStack alignment="leading" spacing={10}
                      frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <Text font="title3" fontWeight="bold"
                        padding={{ horizontal: PAGE_PADDING }}>热门标签</Text>
                      <ScrollView axes="horizontal" scrollIndicator="hidden"
                        frame={{ height: 38 }}>
                        <LazyHStack spacing={8}
                          padding={{ horizontal: PAGE_PADDING }}>
                          {props.data.tags.map(tag =>
                            <Button key={tag.path} buttonStyle="plain"
                              action={() => onPush({
                                type: "list",
                                title: tag.name,
                                path: tag.path,
                                tagPath: true,
                              })}>
                              <Pill title={tag.name} />
                            </Button>)}
                        </LazyHStack>
                      </ScrollView>
                    </VStack>
                  : null}
                <HomeSection title="黄果原创" items={props.data.original}
                  onMore={() => onSelectTop(1)} onOpen={onOpen} loader={loader} />
                <HomeSection title="精选推荐" items={props.data.recommend}
                  onMore={() => onSelectTop(2)} onOpen={onOpen} loader={loader} />
                <HomeSection title="最近上新" items={props.data.newest}
                  onMore={() => onSelectTop(3)} onOpen={onOpen} loader={loader} />
                <HomeSection title="热播短剧" items={props.data.hot}
                  onMore={() => onSelectTop(4)} onOpen={onOpen} loader={loader} />
                {props.data.topics.length
                  ? <VStack alignment="leading" spacing={12}
                      frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <HStack spacing={8}
                        padding={{ horizontal: PAGE_PADDING }}
                        frame={{ maxWidth: "infinity", alignment: "leading" }}>
                        <Text font="title3" fontWeight="bold">专题推荐</Text>
                        <Spacer />
                        <Button buttonStyle="plain"
                          action={() => onSelectTop(5)}>
                          <HStack spacing={2}
                            padding={{ horizontal: 10, vertical: 5 }}
                            background="tertiarySystemFill" clipShape="capsule">
                            <Text font="caption"
                              foregroundStyle="secondaryLabel">更多</Text>
                            <Image systemName="chevron.right" font="caption2"
                              foregroundStyle="secondaryLabel" />
                          </HStack>
                        </Button>
                      </HStack>
                      <TopicGrid items={props.data.topics} loader={loader}
                        onOpen={item => onPush({
                          type: "topic", title: item.title, path: item.path,
                        })} />
                    </VStack>
                  : null}
              </>
            : <StateView empty="暂时没有内容" />}
    </LazyVStack>
  </ScrollView>
}
