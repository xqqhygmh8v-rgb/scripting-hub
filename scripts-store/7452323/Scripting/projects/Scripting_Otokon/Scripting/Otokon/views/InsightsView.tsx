// ============================================================
// InsightsView — 阅读统计（连续阅读 / 热力图 / 页数 / 系列 / 时长 / 月度章节）
// 口径对齐官方 InsightsView + CoreDataManager+ReadingSession
// ============================================================

import {
  HStack,
  Rectangle,
  ScrollView,
  Spacer,
  Text,
  VStack,
  ZStack,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import type { Color } from "scripting"
import { StorageManager } from "../storage/StorageManager"
import { getInsightsData, InsightsData } from "../utils/insights"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { GlassCard } from "../components/UI"

const HEATMAP_COLORS: Color[] = [
  "rgba(118,118,128,0.16)",
  "rgba(238,92,98,0.28)",
  "rgba(238,92,98,0.5)",
  "rgba(238,92,98,0.74)",
  "#EE5C62",
]

function heatColor(value: number, max: number): Color {
  if (value <= 0) return HEATMAP_COLORS[0]
  const ratio = max > 0 ? value / max : 1
  if (ratio <= 0.25) return HEATMAP_COLORS[1]
  if (ratio <= 0.5) return HEATMAP_COLORS[2]
  if (ratio <= 0.75) return HEATMAP_COLORS[3]
  return HEATMAP_COLORS[4]
}

function StreakCard({ title, days }: { title: string; days: number }) {
  return (
    <VStack
      alignment="leading"
      spacing={2}
      padding={14}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background="rgba(118,118,128,0.10)"
      clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
    >
      <Text font="caption" foregroundStyle="secondaryLabel">{title}</Text>
      <HStack spacing={4} alignment="firstTextBaseline">
        <Text font="title" fontWeight="bold" foregroundStyle="label">{String(days)}</Text>
        <Text font="subheadline" foregroundStyle="secondaryLabel">天</Text>
      </HStack>
    </VStack>
  )
}

function StatRow({ title, value, yearValue, monthValue, unit }: {
  title: string
  value: number
  yearValue: number
  monthValue: number
  unit: string
}) {
  return (
    <VStack alignment="leading" spacing={4} padding={{ vertical: 6 }}>
      <HStack alignment="firstTextBaseline" spacing={6}>
        <Text font="subheadline" foregroundStyle="label">{title}</Text>
        <Spacer />
        <Text font="title2" fontWeight="bold" foregroundStyle="label">{String(value)}</Text>
        <Text font="caption" foregroundStyle="secondaryLabel">{unit}</Text>
      </HStack>
      <Text font="caption2" foregroundStyle="tertiaryLabel">
        {`今年 ${yearValue} ${unit} · 本月 ${monthValue} ${unit}`}
      </Text>
    </VStack>
  )
}

function YearChart({ data }: { data: InsightsData }) {
  const years = useMemo(() => data.yearlyMonths.slice().reverse(), [data.yearlyMonths])
  if (years.length === 0) {
    return (
      <Text font="caption" foregroundStyle="secondaryLabel">
        还没有读完的章节；读完章节后会自动统计每月章节数。
      </Text>
    )
  }
  const CHART_HEIGHT = 96
  return (
    <VStack alignment="leading" spacing={14}>
      {years.slice(0, 3).map((ym) => {
        const max = Math.max(1, ...ym.months)
        return (
          <VStack key={`year-${ym.year}`} alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <HStack spacing={6} alignment="firstTextBaseline">
              <Text font="subheadline" fontWeight="semibold" foregroundStyle="label">{`${ym.year} 年`}</Text>
              <Spacer />
              <Text font="caption" foregroundStyle="secondaryLabel">
                {`共 ${ym.months.reduce((a, b) => a + b, 0)} 话`}
              </Text>
            </HStack>
            <HStack spacing={4} alignment="bottom" frame={{ maxWidth: "infinity", height: CHART_HEIGHT + 34, alignment: "leading" }}>
              {ym.months.map((v, i) => {
                const h = v > 0 ? Math.max(3, Math.round((CHART_HEIGHT * v) / max)) : 2
                return (
                  <VStack key={`m-${ym.year}-${i}`} spacing={3} alignment="center" frame={{ maxWidth: "infinity" }}>
                    <ZStack
                      alignment="bottom"
                      frame={{ maxWidth: "infinity", height: CHART_HEIGHT }}
                    >
                      <Rectangle
                        fill="rgba(118,118,128,0.12)"
                        frame={{ maxWidth: "infinity", height: CHART_HEIGHT }}
                        clipShape={{ type: "rect", cornerRadius: 3, style: "continuous" }}
                      />
                      <Rectangle
                        fill={v > 0 ? ACCENT : "rgba(118,118,128,0.12)"}
                        frame={{ maxWidth: "infinity", height: h }}
                        clipShape={{ type: "rect", cornerRadius: 3, style: "continuous" }}
                      />
                    </ZStack>
                    <Text font="caption2" foregroundStyle="tertiaryLabel">{String(i + 1)}</Text>
                  </VStack>
                )
              })}
            </HStack>
          </VStack>
        )
      })}
    </VStack>
  )
}

export function InsightsView() {
  const [data, setData] = useState<InsightsData>(() => getInsightsData())

  useEffect(() => {
    const update = () => setData(getInsightsData())
    update()
    return StorageManager.subscribe(update)
  }, [])

  const heatmapMax = useMemo(
    () => Math.max(1, ...data.heatmapValues),
    [data.heatmapValues],
  )

  const weeks = useMemo(() => {
    const list: { key: number; values: number[] }[] = []
    const values = data.heatmapValues
    for (let w = 0; w * 7 < values.length; w++) {
      const cells: number[] = []
      for (let k = 0; k < 7; k++) {
        const idx = w * 7 + k
        cells.push(idx < values.length ? values[idx] : 0)
      }
      list.push({ key: w, values: cells })
    }
    return list
  }, [data.heatmapValues])

  const CELL = 11
  const GAP = 3

  return (
    <ScrollView
      navigationTitle="阅读统计"
      navigationBarTitleDisplayMode="inline"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <VStack
        alignment="leading"
        spacing={16}
        padding={{ horizontal: 16, top: 12, bottom: 28 }}
        frame={{ maxWidth: "infinity" }}
      >
        {data.activeDays === 0 ? (
          <Text font="caption" foregroundStyle="secondaryLabel">
            暂无阅读会话记录；阅读章节并翻页后会自动累计统计。
          </Text>
        ) : undefined}

        <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font="footnote" fontWeight="semibold" foregroundStyle="secondaryLabel" padding={{ leading: 4 }}>
            连续阅读
          </Text>
          <GlassCard padding={14} spacing={10} fullWidth>
            <HStack spacing={8} alignment="top" frame={{ maxWidth: "infinity" }}>
              {data.currentStreak >= 2 ? (
                <StreakCard title="当前连续" days={data.currentStreak} />
              ) : (
                <VStack
                  alignment="leading"
                  spacing={2}
                  padding={14}
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                  background="rgba(118,118,128,0.10)"
                  clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
                >
                  <Text font="caption" foregroundStyle="secondaryLabel">当前连续</Text>
                  <Text font="subheadline" fontWeight="semibold" foregroundStyle="label">还没有连续阅读</Text>
                  <Text font="caption2" foregroundStyle="tertiaryLabel">连续两天阅读即可开始连续记录</Text>
                </VStack>
              )}
              {data.longestStreak >= 2 && data.longestStreak > data.currentStreak ? (
                <StreakCard title="最长连续" days={data.longestStreak} />
              ) : undefined}
            </HStack>

            <ScrollView axes="horizontal">
              <HStack spacing={GAP} alignment="top">
                {weeks.map((week) => (
                  <VStack key={`week-${week.key}`} spacing={GAP}>
                    {week.values.map((v, i) => (
                      <Rectangle
                        key={`cell-${week.key}-${i}`}
                        fill={heatColor(v, heatmapMax)}
                        frame={{ width: CELL, height: CELL }}
                        clipShape={{ type: "rect", cornerRadius: 2.5, style: "continuous" }}
                      />
                    ))}
                  </VStack>
                ))}
              </HStack>
            </ScrollView>
            <HStack spacing={4} alignment="center">
              <Text font="caption2" foregroundStyle="tertiaryLabel">少</Text>
              {HEATMAP_COLORS.map((c, i) => (
                <Rectangle
                  key={`legend-${i}`}
                  fill={c}
                  frame={{ width: 9, height: 9 }}
                  clipShape={{ type: "rect", cornerRadius: 2, style: "continuous" }}
                />
              ))}
              <Text font="caption2" foregroundStyle="tertiaryLabel">多</Text>
              <Spacer />
              <Text font="caption2" foregroundStyle="tertiaryLabel">{`活跃 ${data.activeDays} 天`}</Text>
            </HStack>
          </GlassCard>
        </VStack>

        <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font="footnote" fontWeight="semibold" foregroundStyle="secondaryLabel" padding={{ leading: 4 }}>
            统计
          </Text>
          <GlassCard padding={14} spacing={4} fullWidth>
            <StatRow
              title="阅读页数"
              value={data.pagesTotal}
              yearValue={data.pagesYear}
              monthValue={data.pagesMonth}
              unit="页"
            />
            <HStack frame={{ height: 0.5 }} background="rgba(120,120,128,0.18)" />
            <StatRow
              title="追读系列"
              value={data.seriesTotal}
              yearValue={data.seriesYear}
              monthValue={data.seriesMonth}
              unit="部"
            />
            <HStack frame={{ height: 0.5 }} background="rgba(120,120,128,0.18)" />
            <StatRow
              title="阅读时长"
              value={data.hoursTotal}
              yearValue={data.hoursYear}
              monthValue={data.hoursMonth}
              unit="小时"
            />
          </GlassCard>
        </VStack>

        <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font="footnote" fontWeight="semibold" foregroundStyle="secondaryLabel" padding={{ leading: 4 }}>
            每月读完章节
          </Text>
          <GlassCard padding={14} spacing={10} fullWidth>
            <YearChart data={data} />
          </GlassCard>
        </VStack>
      </VStack>
    </ScrollView>
  )
}
