// ============================================================
// MangaListRow — 书架/搜索/源浏览共用行
// ============================================================

import { HStack, Image, NavigationLink, Spacer, Text, VStack } from "scripting"
import { Manga } from "../types/index"
import { RemoteImage } from "../utils/RemoteImage"
import { ACCENT } from "../utils/theme"
import { MangaDetailView } from "../views/MangaDetailView"

export function MangaListRow({
  sourceKey,
  mangaKey,
  title,
  coverUrl,
  meta,
  badge,
  downloads,
  manga,
}: {
  sourceKey: string
  mangaKey: string
  title: string
  coverUrl?: string
  meta?: string
  badge?: string
  downloads?: number
  manga?: Manga
}) {
  return (
    <NavigationLink
      destination={
        <MangaDetailView
          sourceKey={sourceKey}
          mangaKey={mangaKey}
          preloadedTitle={title}
          preloadedCover={coverUrl}
          manga={manga}
        />
      }
    >
      <HStack spacing={12} padding={{ vertical: 4 }}>
        <RemoteImage url={coverUrl} sourceKey={sourceKey} width={60} height={90} cornerRadius={8} fallbackText={title} />
        <VStack alignment="leading" spacing={4}>
          <Text font="headline" lineLimit={2}>{title || "未知"}</Text>
          {meta ? (
            <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{meta}</Text>
          ) : undefined}
        </VStack>
        <Spacer />
        {downloads && downloads > 0 ? (
          <HStack spacing={2} alignment="center">
            <Image systemName="arrow.down.circle.fill" font={12} foregroundStyle="secondaryLabel" />
            <Text font="caption2" foregroundStyle="secondaryLabel">{String(downloads)}</Text>
          </HStack>
        ) : undefined}
        {badge ? (
          <Text
            font="caption"
            fontWeight="semibold"
            foregroundStyle={ACCENT}
            padding={{ horizontal: 8, vertical: 3 }}
            background="rgba(238,92,98,0.14)"
            clipShape={{ type: "capsule", style: "continuous" }}
          >
            {badge}
          </Text>
        ) : undefined}
      </HStack>
    </NavigationLink>
  )
}
