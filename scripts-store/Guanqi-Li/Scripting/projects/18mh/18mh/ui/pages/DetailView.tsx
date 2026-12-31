// UI only: detail layout. Loading, episode switching, progress,
// and reader presentation are scheduled by the app layer; the
// video block and reader arrive as elements from the container.

import {
  Button, HStack, Image, Rectangle, ScrollView, Spacer, Text, VStack,
} from "scripting"
import {
  KIND_LABEL, type Chapter, type Detail, type Episode,
  type ImageLoader, type Item,
} from "../../domain/types"
import { ACCENT } from "../theme"
import { ChapterList } from "../components/ChapterList"
import { Cover } from "../components/ContentGrid"
import { EpisodeGrid } from "../components/EpisodeGrid"
import { StateView } from "../components/StateView"

export type DetailViewProps = {
  current: Item
  data: Detail | null
  loading: boolean
  error: string
  range: number
  pressedChapterPath: string | null
  activeEpisodeId: string | undefined
  continueLabel: string | null
  loader: ImageLoader
  video: JSX.Element
  readerPresented: boolean
  readerContent: JSX.Element
  onReaderPresentedChange: (presented: boolean) => void
  onRetry: () => void
  onSwitchEpisode: (episode: Episode) => void
  onTag: (tag: string) => void
  onStartReading: () => void
  onRange: (range: number) => void
  onOpenChapter: (chapter: Chapter) => void
}

export function DetailView(props: DetailViewProps) {
  const { current, data } = props
  const chapters = data?.chapters ?? []
  return <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background="systemBackground" navigationContainerBackground="systemBackground"
      navigationTitle={KIND_LABEL[current.kind]}
      navigationBarTitleDisplayMode="inline"
      navigationDestination={{
        isPresented: props.readerPresented,
        onChanged: props.onReaderPresentedChange,
        content: props.readerContent,
      }}>
      <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
            <VStack alignment="leading" spacing={14} padding={14}>
              <StateView loading={props.loading} error={props.error} empty={!data}
                onRetry={props.onRetry} />
              {data ? <>
                {current.kind === "comic" || current.kind === "novel"
                  ? <HStack alignment="top" spacing={14}>
                      <VStack frame={{ width: 118 }}>
                        <Cover item={{ ...current, cover: data.cover }} height={158}
                          loader={props.loader} />
                      </VStack>
                      <VStack alignment="leading" spacing={6}>
                        <Text font="headline">{data.title}</Text>
                        {data.author
                          ? <Text font="subheadline" foregroundStyle={ACCENT}>{data.author}</Text>
                          : null}
                        {data.status
                          ? <Text font="caption" foregroundStyle="secondaryLabel">{data.status}</Text>
                          : null}
                        {data.updated
                          ? <Text font="caption" foregroundStyle="secondaryLabel">
                              {`${data.updated} 更新`}
                            </Text>
                          : null}
                        {chapters.length
                          ? <Text font="caption" foregroundStyle={ACCENT} lineLimit={2}>
                              {chapters[chapters.length - 1].label}
                            </Text>
                          : null}
                      </VStack>
                      <Spacer />
                    </HStack>
                  : <VStack alignment="leading" spacing={10}>
                      {props.video}
                      {data.episodes.length > 1
                        ? <EpisodeGrid episodes={data.episodes}
                            activeId={props.activeEpisodeId}
                            onSwitch={props.onSwitchEpisode} />
                        : null}
                      <Text font="headline">{data.title}</Text>
                      {data.updated
                        ? <Text font="caption" foregroundStyle="secondaryLabel">
                            {`更新 ${data.updated}`}
                          </Text>
                        : null}
                    </VStack>}

                {data.tags.length ? <ScrollView axes="horizontal">
                  <HStack spacing={8}>
                    {data.tags.map(tag =>
                      <Button key={tag} buttonStyle="plain"
                        action={() => props.onTag(tag)}>
                        <HStack spacing={4} padding={{ horizontal: 14, vertical: 7 }}
                          background="secondarySystemBackground" clipShape="capsule">
                          <Image systemName="tag" font="caption" foregroundStyle="secondaryLabel" />
                          <Text font="footnote">{tag}</Text>
                        </HStack>
                      </Button>)}
                  </HStack>
                </ScrollView> : null}

                {data.intro ? <VStack alignment="leading" spacing={8}
                  padding={14} frame={{ maxWidth: "infinity" }}
                  background="systemBackground"
                  clipShape={{ type: "rect", cornerRadius: 14 }}>
                  <HStack spacing={8}><Rectangle fill="#F43F5E" frame={{ width: 4, height: 18 }} clipShape="capsule" /><Text font="headline">作品简介</Text></HStack>
                  <Text font="subheadline" foregroundStyle="secondaryLabel">{data.intro}</Text>
                </VStack> : null}

                {chapters.length ? <Button buttonStyle="plain"
                  action={props.onStartReading}>
                  <HStack spacing={8} frame={{ maxWidth: "infinity", height: 50 }}
                    background="#F43F5E" clipShape={{ type: "rect", cornerRadius: 14 }}>
                    <Spacer />
                    <Image systemName="play.fill" foregroundStyle="white" />
                    <Text font="headline" foregroundStyle="white">
                      {props.continueLabel ?? "开始阅读"}
                    </Text>
                    <Spacer />
                  </HStack>
                </Button> : null}

                {chapters.length
                  ? <ChapterList kind={current.kind} chapters={chapters}
                      range={props.range}
                      pressedPath={props.pressedChapterPath}
                      onRange={props.onRange}
                      onOpenChapter={props.onOpenChapter} />
                  : null}

              </> : null}
            </VStack>
          </ScrollView>
    </VStack>
}
