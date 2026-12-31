import { Color, HStack, Image, Text, VStack, ZStack } from "scripting"

export const ACCENT: Color = "#FF2E4D"
export const PAGE_BACKGROUND: Color = "#000000"
export const CARD_FILL: Color = "#1E1E26"
export const GOLD: Color = "#FFC24D"

export const PAGE_PADDING = 12
export const PAGE_TOP_PADDING = 8
export const PAGE_BOTTOM_PADDING = 40
export const SECTION_SPACING = 22
export const SECTION_CONTENT_SPACING = 12

/** 竖版海报：宽 / 高 */
export const POSTER_RATIO = 2 / 3
export const POSTER_RADIUS = 12
export const GRID_COLUMNS = 3
export const GRID_POSTER_HEIGHT = 156
export const GRID_SPACING = 10

export const HERO_POSTER_WIDTH = 116
export const HERO_POSTER_HEIGHT = 162

export function PageBackground() {
  return <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background={PAGE_BACKGROUND} />
}

export function Pill(props: { title: string; active?: boolean }) {
  const foreground: Color = props.active ? "white" : "#D8D8E0"
  return (
    <HStack
      padding={{ horizontal: 14, vertical: 7 }}
      background={props.active ? ACCENT : CARD_FILL}
      clipShape={{ type: "rect", cornerRadius: 9, style: "continuous" }}
    >
      <Text font="subheadline" fontWeight="semibold" foregroundStyle={foreground} lineLimit={1}>
        {props.title}
      </Text>
    </HStack>
  )
}

export function SectionHeading(props: { title: string; subtitle?: string; trailing?: any }) {
  return (
    <HStack spacing={12} alignment="bottom" frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <VStack spacing={2} alignment="leading" frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font="title3" fontWeight="bold" foregroundStyle="white" frame={{ maxWidth: "infinity", alignment: "leading" }} multilineTextAlignment="leading">
          {props.title}
        </Text>
        {props.subtitle ? (
          <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={2} frame={{ maxWidth: "infinity", alignment: "leading" }} multilineTextAlignment="leading">
            {props.subtitle}
          </Text>
        ) : undefined}
      </VStack>
      {props.trailing}
    </HStack>
  )
}

export function MetaLine(props: { systemImage: string; text: string }) {
  return (
    <HStack spacing={5} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Image systemName={props.systemImage} font="caption2" foregroundStyle={ACCENT} />
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        {props.text}
      </Text>
    </HStack>
  )
}
