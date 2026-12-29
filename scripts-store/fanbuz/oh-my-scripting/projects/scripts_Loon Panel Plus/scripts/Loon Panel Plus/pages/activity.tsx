import { ContentUnavailableView, HStack, List, ProgressView, Section, Spacer, Text, useEffect, useState, VStack } from "scripting"
import { Activity, cachedActivity, countRules, Hit, loadActivity } from "../activity"
import { fmtTime } from "../settings"
import { APP_PALETTE, WARNING } from "../theme"
import { Meter } from "../kit"
import { nodeName } from "../widgets/frame"

const TOP = 5

export function ActivityPage() {
  const [activity, setActivity] = useState<Activity | null>(cachedActivity)
  const [isLoading, setIsLoading] = useState(true)

  async function load() {
    setActivity(await loadActivity())
    setIsLoading(false)
  }

  useEffect(() => {
    void load()
  }, [])

  const hits = activity?.hits ?? []
  const top = countRules(hits).slice(0, TOP)
  const overlay = hits.length ? undefined : isLoading ? (
    <ProgressView />
  ) : (
    <ContentUnavailableView
      title={activity?.error || "还没有请求"}
      systemImage="list.bullet.rectangle"
      description={activity?.error ? "在 Loon 的 MCP 设置中允许「请求记录」，并在 Loon 中开始记录，再下拉刷新。" : "有新请求后，下拉以刷新。"}
    />
  )

  return (
    <List navigationTitle="规则动态" navigationBarTitleDisplayMode="inline" refreshable={load} overlay={overlay}>
      {top.length ? (
        <Section header={<Text>命中最多</Text>} footer={<Text>{`统计最近 ${hits.length} 个请求。`}</Text>}>
          {top.map(({ rule, count }) => (
            <VStack key={rule} spacing={8} padding={{ vertical: 4 }} accessibilityElement="combine">
              <HStack>
                <Text lineLimit={1}>{rule}</Text>
                <Spacer />
                <Text foregroundStyle="secondaryLabel" monospacedDigit>{`${count} 次`}</Text>
              </HStack>
              <Meter ratio={count / top[0].count} color={APP_PALETTE.accent} track={APP_PALETTE.track} count={44} />
            </VStack>
          ))}
        </Section>
      ) : null}
      {hits.length ? (
        <Section header={<Text>最近</Text>} footer={<Text>{activity?.error ? `${activity.error}，显示的是上次读到的记录。` : "记录只保存在这台设备上。"}</Text>}>
          {hits.map((hit, index) => (
            <HitRow key={hit.id || String(index)} hit={hit} />
          ))}
        </Section>
      ) : null}
    </List>
  )
}

function HitRow({ hit }: { hit: Hit }) {
  return (
    <VStack alignment="leading" spacing={2} accessibilityElement="combine">
      <HStack spacing={8}>
        <Text lineLimit={1}>{hit.rule || hit.host}</Text>
        <Spacer />
        <Text foregroundStyle={hit.result === "failed" ? WARNING : "secondaryLabel"} lineLimit={1} layoutPriority={1}>
          {hit.result === "blocked" ? "已拦截" : hit.result === "failed" ? "失败" : nodeName(hit.exit)}
        </Text>
      </HStack>
      <HStack spacing={8} font="footnote" foregroundStyle="secondaryLabel">
        <Text fontDesign="monospaced" lineLimit={1}>
          {[hit.kind, hit.rule ? hit.host : ""].filter(Boolean).join("  ") || "未知规则"}
        </Text>
        <Spacer />
        <Text monospacedDigit layoutPriority={1}>
          {hit.t ? fmtTime(hit.t) : ""}
        </Text>
      </HStack>
    </VStack>
  )
}
