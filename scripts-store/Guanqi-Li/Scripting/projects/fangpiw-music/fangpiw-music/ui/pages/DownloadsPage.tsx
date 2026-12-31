// UI only: renders the downloaded list and selection state it is given.
// Filtering, selection rules, and file operations live in app/services.

import {
  Button, HStack, Image, Label, List, Spacer, Text, TextField, VStack,
} from "scripting"
import { parseDownloadedFileName } from "../../domain/format"
import type { DownloadedSong } from "../../domain/types"
import { EqualizerBars } from "../components/EqualizerBars"
import { ACCENT, PAGE_BACKGROUND } from "../theme"

declare const Keyboard: { hide(): void }

export type DownloadsPageProps = {
  /** Already filtered by the app layer. */
  items: DownloadedSong[]
  keyword: string
  selecting: boolean
  selected: Set<string>
  allSelected: boolean
  playingId: string | null
  paused: boolean
  onKeywordChange: (value: string) => void
  onAppear: () => void
  onClose: () => void
  onStartSelecting: () => void
  onFinishSelecting: () => void
  onToggleSelectAll: () => void
  onToggleSelected: (path: string) => void
  onItemPress: (item: DownloadedSong) => void
  onExport: (paths: string[]) => void
  onShare: (paths: string[]) => void
  onDelete: (paths: string[]) => void
}

export function DownloadsPage(props: DownloadsPageProps) {
  const { items, keyword, selecting, selected } = props
  return <VStack spacing={0} background={PAGE_BACKGROUND}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        navigationTitle="已下载歌曲"
        navigationBarTitleDisplayMode="inline"
        onAppear={props.onAppear}
        toolbar={{
          primaryAction: <Button buttonStyle="plain" action={props.onClose}>
            <Image systemName="xmark" font="body" foregroundStyle="black" />
          </Button>,
        }}>
        <HStack spacing={8} padding={{ horizontal: 16, bottom: 10 }}>
          <HStack spacing={8} padding={{ horizontal: 14, vertical: 9 }}
            frame={{ maxWidth: "infinity" }} glassEffect>
          <Image systemName="magnifyingglass" font="subheadline"
            foregroundStyle="secondaryLabel" />
          <TextField title="搜索" value={keyword}
            onChanged={props.onKeywordChange}
            prompt="搜索已下载歌曲" submitLabel="search"
            onSubmit={() => Keyboard.hide()} />
          </HStack>
        </HStack>
        <HStack spacing={10} padding={{ horizontal: 16, bottom: 8 }}>
          {selecting
            ? <>
                <Button buttonStyle="plain" action={props.onToggleSelectAll}>
                  <HStack spacing={8}>
                    <Image systemName={props.allSelected
                        ? "checkmark.circle.fill" : "circle"}
                      font="title3"
                      foregroundStyle={selected.size
                        ? ACCENT : "secondaryLabel"} />
                    <Text font="body" foregroundStyle="black">全选</Text>
                  </HStack>
                </Button>
                <Spacer />
                <Button buttonStyle="plain" action={props.onFinishSelecting}>
                  <Text font="body" fontWeight="semibold"
                    foregroundStyle={ACCENT}>完成</Text>
                </Button>
              </>
            : <>
                <Button buttonStyle="plain" action={props.onStartSelecting}>
                  <Image systemName="checklist" font="title3"
                    foregroundStyle="black" />
                </Button>
                <Spacer />
              </>}
        </HStack>
        <List listStyle="plain">
          {items.map((item, index) => {
              const { name, artist } = parseDownloadedFileName(item.name)
              return <HStack key={item.path} spacing={10}
                listRowSeparator="hidden"
                padding={{ vertical: 2 }}
                trailingSwipeActions={{
                  actions: [
                    <Button action={() => props.onExport([item.path])}>
                      <Label title="保存"
                        systemImage="square.and.arrow.down" />
                    </Button>,
                    <Button action={() => props.onShare([item.path])}>
                      <Label title="分享"
                        systemImage="square.and.arrow.up" />
                    </Button>,
                    <Button role="destructive"
                      action={() => props.onDelete([item.path])}>
                      <Label title="删除" systemImage="trash" />
                    </Button>,
                  ],
                }}>
                {selecting
                  ? <Button buttonStyle="plain"
                      action={() => props.onToggleSelected(item.path)}>
                      <Image systemName={selected.has(item.path)
                          ? "checkmark.circle.fill" : "circle"}
                        font="title3"
                        foregroundStyle={selected.has(item.path)
                          ? ACCENT : "secondaryLabel"} />
                    </Button>
                  : props.playingId === "local:" + item.path && !props.paused
                    ? <EqualizerBars />
                    : <Text font="subheadline"
                        foregroundStyle="secondaryLabel"
                        frame={{ width: 26, alignment: "center" }}>
                        {String(index + 1)}
                      </Text>}
                <Button buttonStyle="plain"
                  action={() => props.onItemPress(item)}>
                  <VStack alignment="leading" spacing={1}
                    frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <Text font="body" foregroundStyle="black" lineLimit={1}>
                      {name}
                    </Text>
                    {artist
                      ? <Text font="caption"
                          foregroundStyle="secondaryLabel" lineLimit={1}>
                          {artist}
                        </Text>
                      : null}
                  </VStack>
                </Button>
              </HStack>
            })}
        </List>
        {selected.size
          ? <HStack spacing={12}
              padding={{ horizontal: 16, vertical: 12 }}>
              <Text font="footnote" foregroundStyle="secondaryLabel">
                {"已选 " + selected.size + " 首"}
              </Text>
              <Spacer />
              <Button buttonStyle="plain"
                action={() => props.onExport([...selected])}>
                <Text font="subheadline" fontWeight="semibold"
                  foregroundStyle="black"
                  padding={{ horizontal: 16, vertical: 8 }} glassEffect>
                  保存到文件
                </Text>
              </Button>
              <Button buttonStyle="plain"
                action={() => props.onShare([...selected])}>
                <Text font="subheadline" fontWeight="semibold"
                  foregroundStyle="black"
                  padding={{ horizontal: 16, vertical: 8 }} glassEffect>
                  分享
                </Text>
              </Button>
              <Button buttonStyle="plain"
                action={() => props.onDelete([...selected])}>
                <Text font="subheadline" fontWeight="semibold"
                  foregroundStyle="white"
                  padding={{ horizontal: 16, vertical: 8 }}
                  background={ACCENT}
                  clipShape={{ type: "rect", cornerRadius: 999,
                    style: "continuous" }}>
                  删除
                </Text>
              </Button>
            </HStack>
          : null}
      </VStack>
}
