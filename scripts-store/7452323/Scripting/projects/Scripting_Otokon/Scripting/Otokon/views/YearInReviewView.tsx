// ============================================================
// YearInReviewView — 年度回顾（年度阅读总结卡片与月度柱状图）
// ============================================================

import {
  HStack,
  Rectangle,
  ScrollView,
  Spacer,
  Text,
  VStack,
  ZStack,
  useMemo,
  useState,
} from "scripting"
import { computeYearReview } from "../utils/yearReview"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"

function StatTile({ title, value, unit }: { title: string; value: string; unit?: string }) {
  return (
    <VStack
      alignment="leading"
      spacing={3}
      padding={14}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background="rgba(238,92,98,0.10)"
      clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
    >
      <Text font="caption" foregroundStyle="secondaryLabel">{title}</Text>
      <HStack spacing={3} alignment="firstTextBaseline">
        <Text font="title2" fontWeight="bold" foregroundStyle="label">{value}</Text>
        {unit ? <Text font="caption" foregroundStyle="secondaryLabel">{unit}</Text> : undefined}
      </HStack>
    </VStack>
  )
}

export function YearInReviewView() {
  const [year] = useState(() => new Date().getFullYear())
  const data = useMemo(() => computeYearReview(year), [year])
  const maxMonth = Math.max(1, ...data.monthlyPages)
  const hours = Math.round((data.minutesRead / 60) * 10) / 10

  return (
    <ScrollView
      axes="vertical"
      navigationTitle="年度回顾"
      navigationBarTitleDisplayMode="inline"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <VStack alignment="leading" spacing={16} padding={16}>
        <VStack
          alignment="leading"
          spacing={8}
          padding={20}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          background={ACCENT}
          clipShape={{ type: "rect", cornerRadius: 22, style: "continuous" }}
        >
          <Text font="title" fontWeight="bold" foregroundStyle="white">{`${year} 年度回顾`}</Text>
          <Text font="subheadline" foregroundStyle="white">
            {data.sessionCount > 0
              ? `这一年你在 ${data.activeDays} 天里读了 ${data.chaptersRead} 话、${data.pagesRead} 页`
              : "今年还没有阅读记录，开始阅读后会在这里生成年度回顾"}
          </Text>
          <HStack spacing={10} padding={{ top: 6 }}>
            <VStack alignment="leading" spacing={2}>
              <Text font="title2" fontWeight="bold" foregroundStyle="white">{String(data.activeDays)}</Text>
              <Text font="caption" foregroundStyle="white">活跃天数</Text>
            </VStack>
            <Spacer />
            <VStack alignment="leading" spacing={2}>
              <Text font="title2" fontWeight="bold" foregroundStyle="white">{String(data.chaptersRead)}</Text>
              <Text font="caption" foregroundStyle="white">读完章节</Text>
            </VStack>
            <Spacer />
            <VStack alignment="leading" spacing={2}>
              <Text font="title2" fontWeight="bold" foregroundStyle="white">{String(data.pagesRead)}</Text>
              <Text font="caption" foregroundStyle="white">阅读页数</Text>
            </VStack>
            <Spacer />
            <VStack alignment="leading" spacing={2}>
              <Text font="title2" fontWeight="bold" foregroundStyle="white">{String(hours)}</Text>
              <Text font="caption" foregroundStyle="white">阅读小时</Text>
            </VStack>
          </HStack>
        </VStack>

        <HStack spacing={10}>
          <StatTile title="最长连续阅读" value={String(data.longestStreak)} unit="天" />
          <StatTile title="阅读会话" value={String(data.sessionCount)} unit="次" />
        </HStack>

        <VStack
          alignment="leading"
          spacing={10}
          padding={16}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          background="rgba(118,118,128,0.10)"
          clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
        >
          <Text font="headline">月度阅读</Text>
          <HStack spacing={4} alignment="bottom" frame={{ maxWidth: "infinity", height: 130, alignment: "leading" }}>
            {data.monthlyPages.map((v, i) => {
              const maxHeight = 96
              const h = v > 0 ? Math.max(4, Math.round((maxHeight * v) / maxMonth)) : 2
              return (
                <VStack key={`m-${i}`} spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
                  <ZStack alignment="bottom" frame={{ maxWidth: "infinity", height: maxHeight }}>
                    <Rectangle
                      fill={v > 0 ? ACCENT : "rgba(118,118,128,0.18)"}
                      frame={{ maxWidth: "infinity", height: h }}
                      clipShape={{ type: "rect", cornerRadius: 3, style: "continuous" }}
                    />
                  </ZStack>
                  <Text font="caption2" foregroundStyle="tertiaryLabel">{`${i + 1}月`}</Text>
                </VStack>
              )
            })}
          </HStack>
        </VStack>

        <VStack
          alignment="leading"
          spacing={10}
          padding={16}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          background="rgba(118,118,128,0.10)"
          clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
        >
          <Text font="headline">最爱系列</Text>
          {data.topSeries.length === 0 ? (
            <Text font="caption" foregroundStyle="secondaryLabel">暂无阅读记录</Text>
          ) : (
            data.topSeries.map((s, idx) => (
              <HStack key={`${s.sourceKey}-${s.mangaKey}`} spacing={10} alignment="center">
                <Text font="subheadline" fontWeight="bold" foregroundStyle={ACCENT}>{`#${idx + 1}`}</Text>
                <Text font="subheadline" lineLimit={1}>{s.title}</Text>
                <Spacer />
                <Text font="caption" foregroundStyle="secondaryLabel">{`${s.pages} 页 · ${s.chapters} 话`}</Text>
              </HStack>
            ))
          )}
        </VStack>

        <Text font="caption2" foregroundStyle="tertiaryLabel" padding={{ bottom: 20 }}>
          统计范围为本年度阅读会话与已读完章节。
        </Text>
      </VStack>
    </ScrollView>
  )
}
