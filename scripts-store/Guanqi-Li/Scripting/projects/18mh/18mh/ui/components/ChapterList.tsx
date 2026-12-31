import {
  Button, HStack, Image, ScrollView, Spacer, Text, VStack,
} from "scripting"
import type { Chapter, Kind } from "../../domain/types"
import { ACCENT } from "../theme"

export function ChapterList({ kind, chapters, range, pressedPath, onRange, onOpenChapter }: {
  kind: Kind
  chapters: Chapter[]
  range: number
  pressedPath: string | null
  onRange: (range: number) => void
  onOpenChapter: (chapter: Chapter) => void
}) {
  const ranges = Math.ceil(chapters.length / 100)
  const visibleChapters = chapters.slice(range * 100, range * 100 + 100)
  return <VStack alignment="leading" spacing={10}>
    <HStack>
      <Text font="subheadline">
        {`章节目录（共 ${chapters.length} ${kind === "novel" ? "章" : "话"}）`}
      </Text>
    </HStack>
    {ranges > 1 ? <ScrollView axes="horizontal">
      <HStack spacing={8}>
        {Array.from({ length: ranges }, (_, index) =>
          <Button key={index} buttonStyle="plain" action={() => onRange(index)}>
            <Text font="caption" padding={{ horizontal: 10, vertical: 6 }}
              foregroundStyle={range === index ? "white" : "primary"}
              background={range === index ? ACCENT : "secondarySystemBackground"}
              clipShape={{ type: "rect", cornerRadius: 12 }}>
              {`${index * 100 + 1}–${Math.min(chapters.length, index * 100 + 100)}`}
            </Text>
          </Button>)}
      </HStack>
    </ScrollView> : null}
    <VStack alignment="leading" spacing={8}>
      {visibleChapters.map(entry =>
        <Button key={entry.n} buttonStyle="plain"
          frame={{ maxWidth: "infinity" }}
          action={() => onOpenChapter(entry)}>
          <HStack spacing={8} padding={{ horizontal: 12, vertical: 11 }}
            frame={{ maxWidth: "infinity" }}
            background={pressedPath === entry.path
              ? "rgba(120,120,128,0.3)" : "secondarySystemBackground"}
            clipShape={{ type: "rect", cornerRadius: 10 }}>
            <Text font="subheadline" lineLimit={1}>{entry.label}</Text>
            <Spacer />
            <Image systemName="chevron.right" font="caption"
              foregroundStyle="secondaryLabel" />
          </HStack>
        </Button>)}
    </VStack>
  </VStack>
}
