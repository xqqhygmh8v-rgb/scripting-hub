// NetECG · 锁屏 / 灵动岛实时活动 UI（live_activity.tsx）
//
// 由 NetECG 主页面启动，每秒更新一次（activity.update）——
// 锁屏上看到「↓/↑ 速度 + 最近 10 秒的方块心电图」，灵动岛显示紧凑读数。
// 不依赖 Canvas / 图片，纯 Text 组件（实时活动快照渲染最稳）。

import {
  HStack, Image, LiveActivity, LiveActivityUI, LiveActivityUIExpandedCenter,
  Spacer, Text, VStack, type LiveActivityUIBuilder,
} from "scripting"
import type { LiveState } from "./lib/live"

const GREEN = "#3DFFB0"
const AMBER = "#FFB84D"
const TEXT = "#E6FFF0"
const FAINT = "rgba(200,255,225,0.55)"
const BG_TINT = { light: "#03100C", dark: "#03100C" }

function Content({ state }: { state: LiveState }) {
  return (
    <HStack alignment="center" spacing={10} activityBackgroundTint={BG_TINT} padding={{ horizontal: 4, vertical: 2 }}>
      <VStack alignment="leading" spacing={0}>
        <HStack alignment="center" spacing={4}>
          <Image systemName="waveform.path.ecg" foregroundStyle={GREEN} frame={{ width: 12, height: 12 }} />
          <Text font={8} fontWeight="bold" fontDesign="monospaced" foregroundStyle={GREEN} lineLimit={1}>
            {state.running ? "NET ECG · LIVE" : "NET ECG · PAUSED"}
          </Text>
        </HStack>
        <HStack alignment="firstTextBaseline" spacing={8}>
          <Text font={19} fontWeight="heavy" fontDesign="monospaced" foregroundStyle={GREEN} lineLimit={1}>
            {`↓${state.downTiny}`}
          </Text>
          <Text font={15} fontWeight="bold" fontDesign="monospaced" foregroundStyle={AMBER} lineLimit={1}>
            {`↑${state.upTiny}`}
          </Text>
        </HStack>
        <Text font={8} fontDesign="monospaced" foregroundStyle={FAINT} lineLimit={1}>
          {state.sub}
        </Text>
      </VStack>
      <Spacer minLength={4} />
      <VStack alignment="trailing" spacing={2}>
        <Text font={12} fontDesign="monospaced" foregroundStyle={GREEN} lineLimit={1}>{state.dSpark}</Text>
        <Text font={12} fontDesign="monospaced" foregroundStyle={AMBER} lineLimit={1}>{state.uSpark}</Text>
        <Text font={7} fontDesign="monospaced" foregroundStyle={FAINT} lineLimit={1}>{"↓ / ↑ 10s"}</Text>
      </VStack>
    </HStack>
  )
}

function CompactLeading({ state }: { state: LiveState }) {
  return (
    <HStack alignment="center" spacing={2}>
      <Image systemName="arrow.down" foregroundStyle={GREEN} frame={{ width: 10, height: 10 }} />
      <Text font={11} fontWeight="bold" fontDesign="monospaced" foregroundStyle={GREEN} lineLimit={1}>{state.downTiny}</Text>
    </HStack>
  )
}

function CompactTrailing({ state }: { state: LiveState }) {
  return (
    <HStack alignment="center" spacing={2}>
      <Image systemName="arrow.up" foregroundStyle={AMBER} frame={{ width: 10, height: 10 }} />
      <Text font={11} fontWeight="bold" fontDesign="monospaced" foregroundStyle={AMBER} lineLimit={1}>{state.upTiny}</Text>
    </HStack>
  )
}

function MinimalView({ state }: { state: LiveState }) {
  return (
    <HStack alignment="center" spacing={2}>
      <Image systemName="waveform.path.ecg" foregroundStyle={GREEN} frame={{ width: 12, height: 12 }} />
      <Text font={10} fontWeight="bold" fontDesign="monospaced" foregroundStyle={TEXT} lineLimit={1}>{state.downTiny}</Text>
    </HStack>
  )
}

const builder: LiveActivityUIBuilder<LiveState> = (state: LiveState) => {
  return (
    <LiveActivityUI
      content={<Content state={state} />}
      compactLeading={<CompactLeading state={state} />}
      compactTrailing={<CompactTrailing state={state} />}
      minimal={<MinimalView state={state} />}
    >
      <LiveActivityUIExpandedCenter>
        <Content state={state} />
      </LiveActivityUIExpandedCenter>
    </LiveActivityUI>
  )
}

// Mac / 旧系统可能没有 LiveActivity 或注册会抛错：失败时返回 null，主页面会跳过实时活动
export const NetEcgLiveActivity: any = (() => {
  try {
    return (LiveActivity as any).register("NetECG", builder)
  } catch (e) {
    return null
  }
})()
