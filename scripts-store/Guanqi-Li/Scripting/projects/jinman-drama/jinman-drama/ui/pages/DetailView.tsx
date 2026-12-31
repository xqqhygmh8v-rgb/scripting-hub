// UI only: drama detail + episode picker. Data and the current
// stream arrive as props; episode taps are reported via callback.

import {
  Button, HStack, LazyVStack, ScrollView, Text, VStack,
} from "scripting"
import { screenWidth } from "../../platform/runtime"
import type {
  DetailData, Episode, ImageLoader, Item, PlayerFactory,
} from "../../domain/types"
import { PlayerBlock } from "../components/PlayerBlock"
import { RemoteImage } from "../components/RemoteImage"
import { StateView } from "../components/StateView"
import { ACCENT, PINK_BG } from "../theme"

export type DetailViewProps = {
  initial: Item
  detail: DetailData | null
  loading: boolean
  error: string
  episodeNo: number
  stream: string
  loader: ImageLoader
  playerFactory: PlayerFactory
  onRetry: () => void
  onSelectEpisode: (episode: Episode) => void
}

export function DetailView(props: DetailViewProps) {
  const { initial, detail: data } = props
  return <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={PINK_BG} navigationContainerBackground={PINK_BG}
      tabBarVisibility="hidden"
      navigationTitle="短剧"
      navigationBarTitleDisplayMode="inline">
    <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <LazyVStack alignment="leading" spacing={14}
        padding={{ top: 12, leading: 12, trailing: 12, bottom: 40 }}>
        <StateView loading={props.loading} error={props.error} empty={!data}
          onRetry={props.onRetry} />
        {data ? <>
          <PlayerBlock key={props.stream} stream={props.stream}
            status={data.streamStatus} playerFactory={props.playerFactory} />
          <HStack alignment="top" spacing={14}>
            <VStack frame={{ width: 108 }}>
              <RemoteImage url={data.cover} height={144} fill
                loader={props.loader} />
            </VStack>
            <VStack alignment="leading" spacing={6}>
              <Text font="headline">{data.title}</Text>
              {initial.category
                ? <Text font="caption" foregroundStyle="secondaryLabel">
                    {initial.category}
                  </Text>
                : null}
              {initial.status
                ? <Text font="caption"
                    foregroundStyle={initial.statusPink ? ACCENT : "secondaryLabel"}>
                    {initial.status}
                  </Text>
                : null}
            </VStack>
          </HStack>
          {data.description
            ? <VStack alignment="leading" spacing={6} padding={12}
                background="rgba(255,255,255,0.8)"
                clipShape={{ type: "rect", cornerRadius: 10 }}>
                <Text font="subheadline" foregroundStyle={ACCENT}>作品简介</Text>
                <Text font="footnote" foregroundStyle="secondaryLabel">
                  {data.description}
                </Text>
              </VStack>
            : null}
          {data.episodes.length
            ? <VStack alignment="leading" spacing={10}>
                <Text font="headline">选集</Text>
                {Array.from({ length: Math.ceil(data.episodes.length / 5) }, (_, row) =>
                  <HStack key={row} spacing={8}>
                    {data.episodes.slice(row * 5, row * 5 + 5).map(episode =>
                      <Button key={episode.no} buttonStyle="plain"
                        action={() => props.onSelectEpisode(episode)}>
                        <Text font="footnote"
                          foregroundStyle={episode.no === props.episodeNo ? "white" : "primary"}
                          frame={{ width: (screenWidth() - 24 - 32) / 5, height: 36 }}
                          background={episode.no === props.episodeNo
                            ? ACCENT : "rgba(120,120,128,0.16)"}
                          clipShape={{ type: "rect", cornerRadius: 8 }}>
                          {`第${episode.no}集`}
                        </Text>
                      </Button>)}
                  </HStack>)}
              </VStack>
            : null}
        </> : null}
      </LazyVStack>
    </ScrollView>
  </VStack>
}
