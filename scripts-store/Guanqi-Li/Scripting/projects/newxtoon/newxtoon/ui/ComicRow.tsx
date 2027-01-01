// ui/ComicRow.tsx — UI 层：只负责展示一行作品。

import { HStack, Image, ProgressView, Text, VStack } from "scripting"
import { translateFixed } from "../domain/format"
import type { Comic } from "../domain/types"
import { Theme } from "./theme"

export function ComicRow({ comic }: { comic: Comic }) {
  return (
    <HStack spacing={12}>
      {comic.cover ? (
        <Image
          imageUrl={comic.cover}
          resizable
          scaleToFill
          frame={{ width: 52, height: 70 }}
          clipShape={{ type: "rect", cornerRadius: Theme.coverCornerRadius }}
          placeholder={<ProgressView progressViewStyle="circular" />}
        />
      ) : (
        <Image
          systemName="book.closed"
          foregroundStyle="tertiaryLabel"
          frame={{ width: 52, height: 70 }}
          background={{
            style: "secondarySystemBackground",
            shape: { type: "rect", cornerRadius: Theme.coverCornerRadius },
          }}
        />
      )}
      <VStack alignment="leading" spacing={4}>
        <Text font="headline" foregroundStyle="label" lineLimit={2}>{comic.title}</Text>
        {comic.latest ? <Text font="caption" foregroundStyle="secondaryLabel">{translateFixed(comic.latest)}</Text> : null}
      </VStack>
    </HStack>
  )
}
