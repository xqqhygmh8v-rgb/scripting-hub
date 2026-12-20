// ============================================================
// DailyQuoteCard — 书架顶部每日一言（无玻璃边框）
// ============================================================

import { HStack, Image, Text, VStack } from "scripting"
import { ACCENT } from "../utils/theme"
import { useDailyQuote } from "../utils/dailyQuote"

export function DailyQuoteCard() {
  const { quote, loading, error } = useDailyQuote()
  const content = quote?.desc || (loading ? "…" : error ? "暂无内容" : "…")

  return (
    <VStack
      alignment="leading"
      spacing={8}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
    >
      <HStack spacing={6} alignment="center">
        <Image systemName="quote.opening" font={13} foregroundStyle={ACCENT} />
        <Text font="caption" foregroundStyle="secondaryLabel">致敬韩寒</Text>
      </HStack>
      <Text
        font="subheadline"
        lineSpacing={3}
        lineLimit={4}
        multilineTextAlignment="leading"
        foregroundStyle={quote ? "label" : "secondaryLabel"}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
      >
        {content}
      </Text>
      {quote?.author ? (
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
          — {quote.author}
        </Text>
      ) : undefined}
    </VStack>
  )
}
