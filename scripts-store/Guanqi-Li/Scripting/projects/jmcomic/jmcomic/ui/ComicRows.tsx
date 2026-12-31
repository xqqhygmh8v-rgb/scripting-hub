import { Button, HStack, Image, Text, VStack } from "scripting"
import { V3ComicCover } from "../design-v3/components"
import type { OnlineComic } from "../types"

// Pure list rendering: comics in, open intent out. No requests or storage.
export function JMComicRows(props: { comics: OnlineComic[]; onOpen: (comic: OnlineComic) => void }) {
  return <VStack spacing={0}>
    {props.comics.map(comic => <Button key={comic.id} action={() => props.onOpen(comic)} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
      <HStack spacing={14} padding={{ vertical: 8 }} frame={{ minHeight: 98, maxWidth: "infinity", alignment: "leading" }}>
        <V3ComicCover imageUrl={comic.thumb.path} width={62} height={88} />
        <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font="body" foregroundStyle="label" lineLimit={3}>{comic.title}</Text>
          {comic.author ? <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{comic.author}</Text> : null}
        </VStack>
        <Image systemName="chevron.right" font="caption" foregroundStyle="tertiaryLabel" />
      </HStack>
    </Button>)}
  </VStack>
}
