import { Divider, HStack, Rectangle, Spacer, Text, VStack, Widget } from "scripting"
import { refreshInterval, validateUsage, type Bucket, type Group, type Snapshot, type Usage } from "./usage"

function readUsage(): Usage {
  const remote = Widget.remoteUpdates.getState<unknown>()
  if (!remote) return { status: "setup" }
  if (!remote.hasState) return { status: "waiting" }
  const snapshot: Snapshot | null = validateUsage(remote.state)
  return snapshot ? { status: "ready", snapshot, stale: remote.isStale === true } : { status: "unavailable" }
}

const labels: Record<string, string> = { "5h": "5 小时", weekly: "每周" }
const groupLabels: Record<string, string> = { "Gemini Models": "Gemini", "Claude and GPT models": "Claude / GPT" }

function Meter({ bucket }: { bucket: Bucket }) {
  const percent: number = Math.round(bucket.remaining_fraction * 100)
  const low: boolean = bucket.remaining_fraction < 0.15
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity" }}>
      <HStack spacing={2}>
        <Text font="caption2" foregroundStyle="secondaryLabel">{labels[bucket.window] ?? bucket.window}</Text>
        <Spacer minLength={0} />
        <Text font="caption2" fontWeight="semibold" monospacedDigit={true} foregroundStyle={low ? "systemRed" : "label"}>
          {`${percent}%`}
        </Text>
      </HStack>
      <Rectangle frame={{ height: 4 }} fill="tertiarySystemFill" clipShape={{ type: "rect", cornerRadius: 3 }}
        overlay={<Rectangle fill={low ? "systemRed" : "systemIndigo"} scaleEffect={{ x: bucket.remaining_fraction, y: 1, anchor: "leading" }} />} />
    </VStack>
  )
}

function QuotaGroup({ group }: { group: Group }) {
  const buckets: Bucket[] = [...group.buckets].sort((a: Bucket, b: Bucket): number => Number(b.window === "5h") - Number(a.window === "5h"))
  const weeklyReset: string | null = formatResetTime(group.buckets.find((bucket: Bucket) => bucket.window === "weekly")?.reset_time)
  return (
    <VStack alignment="leading" spacing={2}>
      <Text font="caption2" fontWeight="semibold" lineLimit={1}>{groupLabels[group.name] ?? group.name}</Text>
      <HStack spacing={8}>{buckets.map((bucket: Bucket) => <Meter key={bucket.id} bucket={bucket} />)}</HStack>
      {weeklyReset ? <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>{`重置时间：${weeklyReset}`}</Text> : null}
    </VStack>
  )
}

function formatResetTime(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null
  const date: Date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

function Panel({ usage }: { usage: Usage }) {
  const updatedAt: Date | null = usage.status === "ready" ? new Date(usage.snapshot.updatedAt) : null
  const stale: boolean = usage.status === "ready" && (usage.stale || Date.now() - Date.parse(usage.snapshot.updatedAt) > 2 * refreshInterval)
  return (
    <VStack alignment="leading" spacing={5} padding={true}>
      <HStack spacing={3}>
        <Text font="caption" fontWeight="bold">AGY 额度</Text>
        <Spacer minLength={0} />
        {stale ? <Text font="caption2" foregroundStyle="secondaryLabel">数据过期</Text> : null}
      </HStack>
      <Divider />
      {usage.status === "ready" ? usage.snapshot.groups.map((group: Group) => <QuotaGroup key={group.name} group={group} />) :
        <Text font="caption" foregroundStyle="secondaryLabel">
          {usage.status === "setup" ? "在小组件设置中启用远程更新。" : usage.status === "waiting" ? "等待 Mac 发送额度。" : "暂时无法读取额度。"}
        </Text>}
      <Spacer minLength={0} />
      {updatedAt ? <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>
        {`剩余额度 · ${updatedAt.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })} 更新`}
      </Text> : null}
    </VStack>
  )
}

Widget.present(<Panel usage={readUsage()} />, { policy: "after", date: new Date(Date.now() + refreshInterval) })
