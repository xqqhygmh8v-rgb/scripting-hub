// UI only: renders search state, reports intent via callbacks.
// It does not search, play, or download anything itself.

import {
  Button, HStack, Image, LazyVStack, NavigationLink, ProgressView,
  ScrollView, Text, TextField, VStack,
} from "scripting"
import type { Song } from "../../domain/types"
import { EqualizerBars } from "../components/EqualizerBars"
import { ACCENT } from "../theme"

declare const Keyboard: { hide(): void }

export type SearchPageProps = {
  status: string
  keyword: string
  loading: boolean
  songs: Song[]
  playingId: string | null
  paused: boolean
  downloadingId: string
  downloadsPage: JSX.Element
  onKeywordChange: (value: string) => void
  onSearch: () => void
  onPlay: (song: Song) => void
  onDownload: (song: Song) => void
  onClose: () => void
}

export function SearchPage(props: SearchPageProps) {
  const submit = () => { Keyboard.hide(); props.onSearch() }
  return <VStack spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack spacing={8} padding={{ horizontal: 16, top: 14, bottom: 10 }}>
        <Text font="title2" fontWeight="bold" foregroundStyle="black"
          onTapGesture={() => Keyboard.hide()}>
          放屁网音乐下载
        </Text>
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={2}
          frame={{ maxWidth: "infinity", alignment: "leading" }}>
          {props.status}
        </Text>
        <NavigationLink destination={props.downloadsPage}>
          <Image systemName="arrow.down.circle" font="title3"
            foregroundStyle="black" padding={8} glassEffect />
        </NavigationLink>
        <Button buttonStyle="plain" action={props.onClose}>
          <Image systemName="xmark" font="title3" foregroundStyle="black"
            padding={8} glassEffect />
        </Button>
      </HStack>
      <HStack spacing={10} padding={{ horizontal: 16, bottom: 12 }}>
        <HStack spacing={8} padding={{ horizontal: 14, vertical: 9 }}
          frame={{ maxWidth: "infinity" }} glassEffect>
          <Image systemName="magnifyingglass" font="subheadline"
            foregroundStyle="secondaryLabel" />
          <TextField title="搜索" value={props.keyword}
            onChanged={props.onKeywordChange}
            prompt="搜索歌曲或歌手" submitLabel="search"
            onSubmit={submit} />
        </HStack>
        <Button buttonStyle="plain" action={submit}>
          <Text font="subheadline" fontWeight="semibold" foregroundStyle="white"
            padding={{ horizontal: 18, vertical: 10 }} background={ACCENT}
            clipShape={{ type: "rect", cornerRadius: 999, style: "continuous" }}>
            搜索
          </Text>
        </Button>
      </HStack>
      <ScrollView scrollIndicator="hidden">
        <LazyVStack alignment="leading" spacing={0}
          padding={{ horizontal: 16, bottom: 120 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}>
          {props.loading
            ? <HStack spacing={8} padding={{ vertical: 20 }}>
                <ProgressView />
                <Text font="footnote" foregroundStyle="secondaryLabel">
                  正在搜索…
                </Text>
              </HStack>
            : props.songs.map((song, index) =>
              <VStack key={song.id} spacing={0}
                frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <HStack spacing={10}
                padding={{ vertical: 7 }}
                frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Button buttonStyle="plain" action={() => props.onPlay(song)}>
                  <HStack spacing={10}
                    frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    {props.playingId === song.id && !props.paused
                      ? <EqualizerBars />
                      : <Text font="subheadline" foregroundStyle="secondaryLabel"
                          frame={{ width: 26, alignment: "center" }}>
                          {String(index + 1)}
                        </Text>}
                    <VStack alignment="leading" spacing={1}
                      frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <Text font="body" foregroundStyle="black" lineLimit={1}>
                        {song.name}
                      </Text>
                      {song.artist
                        ? <Text font="caption"
                            foregroundStyle="secondaryLabel" lineLimit={1}>
                            {song.artist}
                          </Text>
                        : null}
                    </VStack>
                  </HStack>
                </Button>
                <Button buttonStyle="plain"
                  action={() => props.onDownload(song)}>
                  <HStack spacing={4}
                    padding={{ horizontal: 12, vertical: 6 }} glassEffect>
                    {props.downloadingId === song.id
                      ? <ProgressView />
                      : <Image systemName="arrow.down.circle"
                          font="subheadline" foregroundStyle="black" />}
                    <Text font="footnote" fontWeight="semibold"
                      foregroundStyle="black">
                      下载
                    </Text>
                  </HStack>
                </Button>
              </HStack>
              </VStack>)}
        </LazyVStack>
      </ScrollView>
    </VStack>
}
